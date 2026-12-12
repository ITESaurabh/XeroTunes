/** Keyed by id and uri, so a saved point never lands on another song. */
export interface SavedPosition {
  id: string | number;
  uri: string;
  at: number;
}

export const pastPlayCountPoint = (pos: number, duration: number): boolean => pos / duration >= 0.7;

/** Last.fm's scrobble rule; ListenBrainz uses the same one. */
export const pastScrobblePoint = (pos: number, duration: number): boolean =>
  duration > 30 && pos >= Math.min(duration / 2, 240);

/** Radio can't rewind, so it always goes back a song. */
export const previousRestarts = (pos: number, live: boolean): boolean => !live && pos > 3;

/** Seconds to open the restored song at, or null to start it from the top. */
export function resumeAt(
  saved: SavedPosition | null,
  id: unknown,
  uri: string,
  duration: number
): number | null {
  if (!saved || saved.id !== id || saved.uri !== uri) return null;
  // Radio has no finite length; a song left in its last 5 s starts over.
  if (!Number.isFinite(duration) || saved.at <= 0 || saved.at >= duration - 5) return null;
  return saved.at;
}
