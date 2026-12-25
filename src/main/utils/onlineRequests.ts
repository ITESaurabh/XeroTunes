/**
 * What every opt-in online lookup shares, free of Electron so the checks can load it.
 */

/** MusicBrainz's format; the others only ask for a name, version and homepage. No user details. */
export function userAgent(appName: string, version: string, homepage: string): string {
  return `${appName}/${version} ( ${homepage} )`;
}

/**
 * Retry-After in ms plus up to 30% jitter, so throttled clients don't all retry
 * at once. The header is seconds or an HTTP date; missing means 1 s.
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

/**
 * Runs jobs one at a time with a gap between them, the rate limit each service
 * sets. holdFor() pushes the next start back, for a Retry-After.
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
