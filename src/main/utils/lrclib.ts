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

/**
 * Retry-After in ms plus up to 30% jitter, which LRCLIB asks for so throttled clients
 * don't all retry at once. The header is seconds or an HTTP date; missing means 1 s.
 */
export function retryAfterMs(
  header: string | null,
  random: () => number = Math.random,
  now: number = Date.now()
): number {
  const value = header?.trim() ?? '';
  let base = /^\d+(\.\d+)?$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  if (!Number.isFinite(base) || base < 0) base = 1000;
  return Math.round(base * (1 + 0.3 * random()));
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

/**
 * Runs jobs one at a time with a gap between them, as LRCLIB asks of every client.
 * holdFor() pushes the next start back, for a Retry-After.
 */
export function createRequestQueue(gapMs: number) {
  let tail: Promise<unknown> = Promise.resolve();
  let nextAt = 0;
  return {
    run<T>(job: () => Promise<T>): Promise<T> {
      const result = tail.then(async () => {
        const wait = nextAt - Date.now();
        if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
        try {
          return await job();
        } finally {
          nextAt = Math.max(nextAt, Date.now() + gapMs);
        }
      });
      tail = result.catch(() => undefined);
      return result;
    },
    holdFor(ms: number): void {
      nextAt = Math.max(nextAt, Date.now() + ms);
    },
  };
}
