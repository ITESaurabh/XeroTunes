/**
 * LRCLIB's request and response rules, free of Electron so lrclib.check.ts can load them.
 * The rules come from https://lrclib.net/docs.
 */

export type LrclibStatus =
  | 'found'
  | 'instrumental'
  | 'not-found'
  | 'not-cached'
  | 'off'
  | 'private'
  | 'offline'
  | 'no-tags'
  | 'busy'
  | 'error';

export interface LrclibResult {
  status: LrclibStatus;
  /** LRC when LRCLIB has timings, plain text otherwise. Only with 'found'. */
  lyrics?: string;
  /** When the cached answer was fetched, epoch ms. */
  fetchedAt?: number;
}

export interface LrclibQuery {
  title: string;
  artist: string;
  album?: string | null;
  /** Seconds. */
  duration?: number | null;
}

export function lrclibGetUrl(q: LrclibQuery): string {
  const params = new URLSearchParams({ track_name: q.title.trim(), artist_name: q.artist.trim() });
  const album = q.album?.trim();
  if (album) params.set('album_name', album);
  // Outside 1-3600 s LRCLIB answers 400; without a duration it still matches, only looser.
  const seconds = Math.round(Number(q.duration));
  if (seconds >= 1 && seconds <= 3600) params.set('duration', String(seconds));
  return `https://lrclib.net/api/get?${params}`;
}

/** Synced over plain. LRCLIB's instrumental flag beats both, since those are null then. */
export function readLrclibRecord(body: unknown): LrclibResult {
  const record = (body ?? {}) as Record<string, unknown>;
  if (record.instrumental === true) return { status: 'instrumental' };
  for (const text of [record.syncedLyrics, record.plainLyrics]) {
    if (typeof text === 'string' && text.trim()) return { status: 'found', lyrics: text };
  }
  return { status: 'not-found' };
}

/** Track.RawArtist holds the artist tag as JSON: a string, or an array for a multi-value tag. */
export function artistFromRawTag(json: string | null): string {
  if (!json) return '';
  try {
    const value = JSON.parse(json) as unknown;
    return Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value ?? '');
  } catch {
    return json;
  }
}
