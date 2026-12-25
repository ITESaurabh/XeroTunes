import { app, ipcMain, net, shell } from 'electron';
import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import db from '../db';
import { APP_CONF_FOLDER } from '../../config/core_config';
import { ACOUSTID_APP_KEY, APP_NAME, REPO_URL } from '../../config/constants';
import { isSealed, openSecret, protectionEnabled, sealSecret } from '../utils/secrets';
import { createRequestQueue, retryAfterMs, userAgent } from '../utils/onlineRequests';
import {
  ACOUSTID_LOOKUP,
  ACOUSTID_META,
  coverUrls,
  decodedSeconds,
  fpcalcBuild,
  isMbid,
  readAcoustidLookup,
  readFpcalc,
  readLinkRequest,
  readLinkState,
  readRecordingSearch,
  readRelease,
  readReleaseSearch,
  recordingSearchUrl,
  releaseQueryUrl,
  releaseSearchUrl,
  releaseUrl,
  versionsUrl,
  type HeardFile,
  type LinkState,
  type LookupStatus,
  type Release,
  type ReleaseSummary,
  type TrackHit,
} from '../utils/tagLookup';

const run = promisify(execFile);
const TIMEOUT_MS = 15_000;
// A refused request is tried again after 1, 2, 4, then 8 s, as AcoustID asks; MusicBrainz's
// busy spells pass in seconds. After that, or a longer Retry-After, it's reported busy.
const RETRIES = 4;
const MAX_RETRY_WAIT_MS = 10_000;
// MusicBrainz allows one request a second per client, AcoustID three.
const mbQueue = createRequestQueue(1000);
const acoustidQueue = createRequestQueue(334);

type Queue = ReturnType<typeof createRequestQueue>;

const ua = () => userAgent(APP_NAME, app.getVersion(), REPO_URL);

async function getJson(
  queue: Queue,
  url: string,
  init: RequestInit = {}
): Promise<{ status: LookupStatus; body?: unknown }> {
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    let res: Response;
    let waitMs = 0;
    try {
      res = await queue.run(async () => {
        const r = await fetch(url, {
          ...init,
          headers: { 'User-Agent': ua(), ...(init.headers as Record<string, string>) },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        // MusicBrainz throttles with 503, AcoustID with 429.
        if (r.status === 429 || r.status === 503) {
          waitMs = Math.max(
            retryAfterMs(r.headers.get('retry-after')),
            retryAfterMs(String(2 ** attempt))
          );
          // The whole queue waits, not only this request: the next one would be refused too.
          queue.holdFor(waitMs);
        }
        return r;
      });
    } catch {
      return { status: net.isOnline() ? 'error' : 'offline' };
    }
    if (res.status === 404) return { status: 'not-found' };
    if (res.status === 429 || res.status === 503) {
      if (attempt < RETRIES && waitMs <= MAX_RETRY_WAIT_MS) continue;
      return { status: 'busy' };
    }
    try {
      // AcoustID explains a refusal in the JSON body, so it's read on errors too.
      const body = await res.json();
      return { status: res.ok ? 'ok' : 'error', body };
    } catch {
      return { status: 'error' };
    }
  }
  return { status: 'busy' };
}

// AcoustID: the user's own key, sealed like every saved sign-in.

const ACCOUNT_FILE = path.join(APP_CONF_FOLDER, 'acoustid.json');

interface Account {
  key: string | null;
  /** False until the user approves the link on acoustid.org. */
  approved: boolean;
}

function loadAccount(): Account {
  try {
    const raw = JSON.parse(fs.readFileSync(ACCOUNT_FILE, 'utf8'));
    return {
      key: typeof raw.key === 'string' ? raw.key : null,
      approved: raw.approved === true,
    };
  } catch {
    return { key: null, approved: false };
  }
}

function saveAccount(account: Account | null): void {
  if (!account?.key) {
    fs.rmSync(ACCOUNT_FILE, { force: true });
    return;
  }
  fs.mkdirSync(APP_CONF_FOLDER, { recursive: true });
  fs.writeFileSync(ACCOUNT_FILE, JSON.stringify(account));
}

export const hasSealedAcoustidKey = (): boolean => isSealed(loadAccount().key);

/** Returns 1 when the keyring wouldn't open the key, as the other reseals count. */
export function resealAcoustidKey(): number {
  const account = loadAccount();
  if (!account.key || isSealed(account.key) === protectionEnabled()) return 0;
  const next = protectionEnabled() ? sealSecret(account.key) : openSecret(account.key);
  if (next === null) return 1;
  saveAccount({ ...account, key: next });
  return 0;
}

const acoustidHeaders = (userKey: string) => ({
  'Acoustid-App-Key': ACOUSTID_APP_KEY,
  'Acoustid-User-Key': userKey,
});

async function linkState(userKey: string): Promise<LinkState | null> {
  const res = await getJson(acoustidQueue, 'https://api.acoustid.org/v2/user/link_status', {
    headers: acoustidHeaders(userKey),
  });
  return res.status === 'ok' ? readLinkState(res.body) : null;
}

// fpcalc lives beside the settings and is fetched once, when the user links AcoustID.

const FPCALC_DIR = path.join(APP_CONF_FOLDER, 'fpcalc');
const FPCALC = path.join(FPCALC_DIR, process.platform === 'win32' ? 'fpcalc.exe' : 'fpcalc');
// The system's bsdtar, which reads zip too; Git for Windows puts a GNU tar earlier on PATH.
const TAR =
  process.platform === 'win32'
    ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
    : 'tar';

async function downloadFpcalc(): Promise<void> {
  const build = fpcalcBuild(process.platform, process.arch);
  if (!build) throw new Error('Chromaprint publishes no fpcalc for this system.');
  // Shown in Settings as is, so no raw fetch errors.
  const res = await fetch(build.url, { headers: { 'User-Agent': ua() } }).catch(() => null);
  if (!res?.ok) {
    throw new Error(
      res
        ? `Could not download fpcalc from GitHub (HTTP ${res.status}).`
        : 'Could not reach GitHub to download fpcalc. Check your internet connection.'
    );
  }
  const data = Buffer.from(await res.arrayBuffer());
  if (crypto.createHash('sha256').update(data).digest('hex') !== build.sha256) {
    throw new Error("The fpcalc download didn't match its checksum, so it wasn't used.");
  }
  const work = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'xerotunes-fpcalc-'));
  try {
    const archive = path.join(work, path.basename(new URL(build.url).pathname));
    await fs.promises.writeFile(archive, data);
    await run(TAR, ['-xf', archive, '-C', work]);
    await fs.promises.mkdir(FPCALC_DIR, { recursive: true });
    // Copied beside the target and renamed, so a cut-off copy never looks complete.
    const part = `${FPCALC}.part`;
    await fs.promises.copyFile(path.join(work, build.folder, path.basename(FPCALC)), part);
    await fs.promises.chmod(part, 0o755);
    await fs.promises.rename(part, FPCALC);
  } finally {
    await fs.promises.rm(work, { recursive: true, force: true });
  }
}

let downloading: Promise<void> | null = null;
function ensureFpcalc(): Promise<void> {
  if (fs.existsSync(FPCALC)) return Promise.resolve();
  downloading ??= downloadFpcalc().finally(() => {
    downloading = null;
  });
  return downloading;
}

export interface HeardResult {
  status: LookupStatus | 'unreadable';
  heard?: HeardFile;
  /** Seconds of audio the file really holds. */
  decoded?: number;
}

/** fpcalc fails on a FLAC or M4A that stops early, after printing what it read. */
async function fingerprint(filePath: string, ...args: string[]) {
  const { stdout } = await run(FPCALC, ['-json', ...args, filePath], { timeout: 60_000 }).catch(
    (err: { stdout?: string }) => ({ stdout: err.stdout ?? '' })
  );
  return readFpcalc(stdout);
}

async function hear(filePath: string): Promise<HeardResult> {
  if (/^https?:\/\//i.test(filePath) || !fs.existsSync(filePath)) return { status: 'unreadable' };

  const account = loadAccount();
  const userKey = openSecret(account.key);
  if (!userKey || !account.approved || !ACOUSTID_APP_KEY) return { status: 'no-key' };

  try {
    await ensureFpcalc();
  } catch (err) {
    console.warn('[acoustid] fpcalc unavailable:', (err as Error).message);
    return { status: net.isOnline() ? 'error' : 'offline' };
  }
  // fpcalc listens to the first two minutes by default, which is what AcoustID indexes.
  const print = await fingerprint(filePath);
  if (!print) return { status: 'unreadable' };
  // Read in full while AcoustID answers, only to see where the audio ends.
  const whole = fingerprint(filePath, '-length', '0');

  const res = await getJson(acoustidQueue, ACOUSTID_LOOKUP, {
    method: 'POST',
    headers: acoustidHeaders(userKey),
    body: new URLSearchParams({
      format: 'json',
      meta: ACOUSTID_META,
      duration: String(Math.round(print.duration)),
      fingerprint: print.fingerprint,
    }),
  });
  if (res.status !== 'ok') {
    const code = (res.body as { error?: { code?: number } } | undefined)?.error?.code;
    // 6 is a wrong user key, 21 a missing one; a declined or revoked link looks the same.
    if (code === 6 || code === 21) {
      const state = await linkState(userKey);
      if (state && state !== 'pending' && state !== 'approved') saveAccount(null);
      return { status: 'no-key' };
    }
    if (res.body) console.warn('[acoustid] lookup refused:', JSON.stringify(res.body));
    return { status: res.status === 'not-found' ? 'error' : res.status };
  }
  const full = await whole;
  return {
    status: 'ok',
    heard: readAcoustidLookup(res.body),
    decoded: full ? decodedSeconds(full.fingerprint) : undefined,
  };
}

export interface UntaggedTrack {
  Id: number;
  Uri: string;
  Title: string;
  Duration: number | null;
  FolderPath: string | null;
  NoArtist: number;
  NoAlbum: number;
}

export function registerTagLookupIpc(
  settings: () => { musicBrainzLookup: boolean; coverArtLookup: boolean }
): void {
  const offlineOr = (off: boolean): LookupStatus | null =>
    off ? 'off' : net.isOnline() ? null : 'offline';

  ipcMain.handle(
    'tag-lookup-search',
    async (
      _e,
      payload: { artist?: unknown; album?: unknown; query?: unknown }
    ): Promise<{ status: LookupStatus; releases?: ReleaseSummary[] }> => {
      const blocked = offlineOr(!settings().musicBrainzLookup);
      if (blocked) return { status: blocked };
      const url =
        typeof payload?.query === 'string'
          ? releaseQueryUrl(payload.query)
          : releaseSearchUrl(String(payload?.artist ?? ''), String(payload?.album ?? ''));
      if (!url) return { status: 'not-found' };
      const res = await getJson(mbQueue, url);
      if (res.status !== 'ok') return { status: res.status };
      const releases = readReleaseSearch(res.body);
      return releases.length ? { status: 'ok', releases } : { status: 'not-found' };
    }
  );

  ipcMain.handle(
    'tag-lookup-release',
    async (_e, payload: { id?: unknown }): Promise<{ status: LookupStatus; release?: Release }> => {
      const blocked = offlineOr(!settings().musicBrainzLookup);
      if (blocked) return { status: blocked };
      if (!isMbid(payload?.id)) return { status: 'error' };
      const res = await getJson(mbQueue, releaseUrl(payload.id));
      if (res.status !== 'ok') return { status: res.status };
      const release = readRelease(res.body);
      return release ? { status: 'ok', release } : { status: 'error' };
    }
  );

  ipcMain.handle(
    'tag-lookup-recordings',
    async (
      _e,
      payload: { title?: unknown; artist?: unknown }
    ): Promise<{ status: LookupStatus; hits?: TrackHit[] }> => {
      const blocked = offlineOr(!settings().musicBrainzLookup);
      if (blocked) return { status: blocked };
      const url = recordingSearchUrl(String(payload?.title ?? ''), String(payload?.artist ?? ''));
      if (!url) return { status: 'not-found' };
      const res = await getJson(mbQueue, url);
      if (res.status !== 'ok') return { status: res.status };
      const hits = readRecordingSearch(res.body);
      return hits.length ? { status: 'ok', hits } : { status: 'not-found' };
    }
  );

  ipcMain.handle(
    'tag-lookup-versions',
    async (
      _e,
      payload: { releaseGroupId?: unknown }
    ): Promise<{ status: LookupStatus; releases?: ReleaseSummary[] }> => {
      const blocked = offlineOr(!settings().musicBrainzLookup);
      if (blocked) return { status: blocked };
      if (!isMbid(payload?.releaseGroupId)) return { status: 'error' };
      const res = await getJson(mbQueue, versionsUrl(payload.releaseGroupId));
      if (res.status !== 'ok') return { status: res.status };
      return { status: 'ok', releases: readReleaseSearch(res.body) };
    }
  );

  // The tag writer takes a path, so the cover lands in a temp file.
  ipcMain.handle(
    'tag-lookup-cover',
    async (
      _e,
      payload: { releaseId?: unknown; releaseGroupId?: unknown }
    ): Promise<{ status: LookupStatus; path?: string }> => {
      const blocked = offlineOr(!settings().coverArtLookup);
      if (blocked) return { status: blocked };
      if (!isMbid(payload?.releaseId)) return { status: 'error' };
      const group = isMbid(payload.releaseGroupId) ? payload.releaseGroupId : '';
      for (const url of coverUrls(payload.releaseId, group)) {
        const res = await fetch(url, {
          headers: { 'User-Agent': ua() },
          signal: AbortSignal.timeout(30_000),
        }).catch(() => null);
        if (!res) return { status: net.isOnline() ? 'error' : 'offline' };
        if (res.status === 404) continue;
        // A service that has shut down tends to answer with a web page.
        if (!res.ok || !res.headers.get('content-type')?.startsWith('image/'))
          return { status: 'error' };
        const file = path.join(os.tmpdir(), `xerotunes-cover-${payload.releaseId}.jpg`);
        await fs.promises.writeFile(file, Buffer.from(await res.arrayBuffer()));
        return { status: 'ok', path: file };
      }
      return { status: 'not-found' };
    }
  );

  // One file per call, so Tag Manager can show progress and stop part way. A path,
  // since it also lists files outside the library.
  ipcMain.handle(
    'tag-lookup-hear',
    async (_e, payload: { trackId?: unknown; path?: unknown }): Promise<HeardResult> => {
      const blocked = offlineOr(!settings().musicBrainzLookup);
      if (blocked) return { status: blocked };
      if (typeof payload?.path === 'string') return hear(payload.path);
      const row = db.prepare('SELECT Uri FROM Track WHERE Id = ?').get(Number(payload?.trackId)) as
        { Uri: string } | undefined;
      return row ? hear(row.Uri) : { status: 'unreadable' };
    }
  );

  // Local files missing an artist or album tag. NULL RawArtist is a row not
  // backfilled yet, not a missing tag; no duration is a file that wouldn't decode.
  ipcMain.handle(
    'get-untagged-tracks',
    () =>
      db
        .prepare(
          `SELECT Id, Uri, Title, Duration, FolderPath,
             RawArtist = '""' AS NoArtist, AlbumId IS NULL AS NoAlbum
           FROM Track
           WHERE SourceId IS NULL AND Duration > 0
             AND (RawArtist = '""' OR AlbumId IS NULL)
           ORDER BY FolderPath, TrackNumber, Uri`
        )
        .all() as UntaggedTrack[]
  );

  ipcMain.handle('acoustid-account', () => {
    const account = loadAccount();
    return {
      supported: !!ACOUSTID_APP_KEY && !!fpcalcBuild(process.platform, process.arch),
      linked: !!account.key && account.approved,
      pending: !!account.key && !account.approved,
      fpcalcReady: fs.existsSync(FPCALC),
    };
  });

  // The key is kept from the start; it begins working once the user approves it.
  ipcMain.handle('acoustid-link', async () => {
    const params = new URLSearchParams({ format: 'json', device: os.hostname().slice(0, 100) });
    const res = await getJson(
      acoustidQueue,
      `https://api.acoustid.org/v2/user/request_link?${params}`,
      {
        headers: { 'Acoustid-App-Key': ACOUSTID_APP_KEY },
      }
    );
    const link = res.status === 'ok' ? readLinkRequest(res.body) : null;
    if (!link) return { status: res.status === 'ok' ? 'error' : res.status };
    saveAccount({ key: sealSecret(link.key), approved: false });
    await shell.openExternal(link.url);
    return { status: 'ok', code: link.code, url: link.url, expires: link.expires };
  });

  ipcMain.handle('acoustid-link-status', async (): Promise<{ state: LinkState | 'none' }> => {
    const account = loadAccount();
    const userKey = openSecret(account.key);
    if (!userKey) return { state: 'none' };
    const state = await linkState(userKey);
    if (state === 'approved' && !account.approved) saveAccount({ ...account, approved: true });
    else if (state && state !== 'pending' && state !== 'approved') saveAccount(null);
    // A failed check leaves the key alone; the next poll tries again.
    return { state: state ?? (account.approved ? 'approved' : 'pending') };
  });

  ipcMain.handle('acoustid-fpcalc', async (): Promise<{ ready: boolean; error?: string }> => {
    try {
      await ensureFpcalc();
      return { ready: true };
    } catch (err) {
      return { ready: false, error: (err as Error).message };
    }
  });

  ipcMain.handle('acoustid-unlink', () => {
    saveAccount(null);
    fs.rmSync(FPCALC_DIR, { recursive: true, force: true });
  });
}
