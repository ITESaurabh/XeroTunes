import { app, ipcMain, net } from 'electron';
import db from '../db';
import { TRACK_ARTIST_NAMES } from '../db/fragments';
import { isPrivate } from '../modules/privateMode';
import { APP_NAME, LRCLIB_APP_ID, REPO_URL } from '../../config/constants';
import type { LrclibLookup } from '../../config/app_settings';
import {
  artistFromRawTag,
  lrclibGetUrl,
  readLrclibRecord,
  type LrclibQuery,
  type LrclibResult,
} from '../utils/lrclib';
import { createRequestQueue, retryAfterMs, userAgent } from '../utils/onlineRequests';

const DAY = 24 * 60 * 60 * 1000;
// LRCLIB fetches songs it was asked about in the background, so a miss is worth asking again later.
const MISS_RETRY_MS = 30 * DAY;
const TIMEOUT_MS = 10_000;
// Past this, the panel says LRCLIB is busy rather than spinning through the wait.
const MAX_RETRY_WAIT_MS = 5_000;
// LRCLIB asks for 200-500 ms between requests.
const queue = createRequestQueue(300);

/** 'cache' never touches the network; 'auto' respects a cached miss; 'force' asks again. */
export type LrclibMode = 'cache' | 'auto' | 'force';

interface CacheRow {
  Lyrics: string | null;
  Instrumental: number;
  FetchedAt: number;
}

// A revoked app id fails every request with 401; after the first, go on without it.
let appIdRejected = false;

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    'User-Agent': userAgent(APP_NAME, app.getVersion(), REPO_URL),
  };
  if (LRCLIB_APP_ID && !appIdRejected) h['Lrclib-App-Id'] = LRCLIB_APP_ID;
  return h;
}

function fromCache(row: CacheRow): LrclibResult {
  if (row.Lyrics) return { status: 'found', lyrics: row.Lyrics, fetchedAt: row.FetchedAt };
  return { status: row.Instrumental ? 'instrumental' : 'not-found', fetchedAt: row.FetchedAt };
}

function trackQuery(trackId: number): LrclibQuery | null {
  const row = db
    .prepare(
      `SELECT Track.Title, Track.RawArtist, Track.Duration, Album.Title AS AlbumTitle,
        ${TRACK_ARTIST_NAMES}
      FROM Track
      LEFT JOIN Album ON Album.Id = Track.AlbumId
      WHERE Track.Id = ?`
    )
    .get(trackId) as
    | {
        Title: string | null;
        RawArtist: string | null;
        Duration: number | null;
        AlbumTitle: string | null;
        ArtistName: string | null;
      }
    | undefined;
  if (!row) return null;
  // The tag as written, not the split names: LRCLIB's records come from file tags too.
  // RawArtist is NULL only on rows scanned before it existed.
  const artist = row.RawArtist == null ? (row.ArtistName ?? '') : artistFromRawTag(row.RawArtist);
  const title = row.Title?.trim() ?? '';
  if (!title || !artist.trim()) return null;
  return { title, artist, album: row.AlbumTitle, duration: row.Duration };
}

async function request(query: LrclibQuery): Promise<LrclibResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    let waitMs = 0;
    try {
      res = await queue.run(async () => {
        const r = await fetch(lrclibGetUrl(query), {
          headers: headers(),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        // Held inside the job, so no other request starts before the hold is in place.
        if (r.status === 429 || r.status === 503) {
          waitMs = retryAfterMs(r.headers.get('retry-after'));
          queue.holdFor(waitMs);
        }
        return r;
      });
    } catch {
      return { status: net.isOnline() ? 'error' : 'offline' };
    }

    if (res.status === 404) return { status: 'not-found' };
    if (res.status === 401 && LRCLIB_APP_ID && !appIdRejected) {
      console.warn('[lrclib] App id rejected; continuing without it');
      appIdRejected = true;
      continue;
    }
    if (res.status === 429 || res.status === 503) {
      // The queue already waits out Retry-After before this second try.
      if (attempt === 0 && waitMs <= MAX_RETRY_WAIT_MS) continue;
      return { status: 'busy' };
    }
    // An overloaded edge can answer in plain text, so the status and type come first.
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) {
      console.warn('[lrclib] Unexpected response', res.status);
      return { status: 'error' };
    }
    try {
      return readLrclibRecord(await res.json());
    } catch {
      return { status: 'error' };
    }
  }
  return { status: 'busy' };
}

async function fetchAndStore(trackId: number): Promise<LrclibResult> {
  const query = trackQuery(trackId);
  if (!query) return { status: 'no-tags' };
  const result = await request(query);
  if (
    result.status !== 'found' &&
    result.status !== 'instrumental' &&
    result.status !== 'not-found'
  )
    return result;
  const fetchedAt = Date.now();
  db.prepare(
    'INSERT OR REPLACE INTO LrclibLyrics (TrackId, Lyrics, Instrumental, FetchedAt) VALUES (?, ?, ?, ?)'
  ).run(trackId, result.lyrics ?? null, result.status === 'instrumental' ? 1 : 0, fetchedAt);
  return { ...result, fetchedAt };
}

export function registerLyricsIpc(setting: () => LrclibLookup): void {
  // Opening the panel and the studio for one song shouldn't send two requests.
  const inFlight = new Map<number, Promise<LrclibResult>>();

  ipcMain.handle(
    'lrclib-lyrics',
    (
      _e,
      payload: { trackId?: unknown; mode?: LrclibMode }
    ): LrclibResult | Promise<LrclibResult> => {
      const trackId = Number(payload?.trackId);
      const mode = payload?.mode ?? 'cache';
      if (!Number.isInteger(trackId)) return { status: 'error' };

      const row = db
        .prepare('SELECT Lyrics, Instrumental, FetchedAt FROM LrclibLyrics WHERE TrackId = ?')
        .get(trackId) as CacheRow | undefined;
      // Lyrics already fetched are served offline and in private mode alike.
      if (row?.Lyrics) return fromCache(row);
      if (mode === 'cache') return row ? fromCache(row) : { status: 'not-cached' };
      if (row && mode === 'auto' && Date.now() - row.FetchedAt < MISS_RETRY_MS)
        return fromCache(row);

      if (setting() !== 'on') return { status: 'off' };
      if (isPrivate()) return { status: 'private' };
      if (!net.isOnline()) return { status: 'offline' };

      let pending = inFlight.get(trackId);
      if (!pending) {
        pending = fetchAndStore(trackId).finally(() => inFlight.delete(trackId));
        inFlight.set(trackId, pending);
      }
      return pending;
    }
  );

  ipcMain.handle(
    'lrclib-cache-count',
    () =>
      (
        db.prepare('SELECT COUNT(*) AS n FROM LrclibLyrics WHERE Lyrics IS NOT NULL').get() as {
          n: number;
        }
      ).n
  );

  // Misses go too, so those songs are asked about again.
  ipcMain.handle('lrclib-cache-clear', () => db.prepare('DELETE FROM LrclibLyrics').run().changes);
}
