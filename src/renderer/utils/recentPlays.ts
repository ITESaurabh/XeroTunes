import { getAvoidRecentInShuffle } from './LocStoreUtil';
import { deferRecent, RECENT_PLAY_MS } from './queueOps';

const { ipcRenderer } = window.require('electron');

// Shuffle runs in the store's reducer, which can't wait on the database, so the last
// day's play times are read once and PlayBar adds to them as it counts plays.
const playedAt = new Map<string | number, number>();
ipcRenderer
  .invoke('get-recent-plays', { since: Date.now() - RECENT_PLAY_MS })
  .then((rows: { Id: number; LastPlayedAt: number }[]) => {
    for (const r of rows) playedAt.set(r.Id, r.LastPlayedAt);
  })
  .catch(() => undefined);

const lastPlayed = (id: string | number): number | undefined => playedAt.get(id);

export function notePlayed(id: string | number): void {
  playedAt.set(id, Date.now());
}

export function holdBackRecent<T extends { Id: string | number }>(tracks: T[]): T[] {
  return getAvoidRecentInShuffle() ? deferRecent(tracks, lastPlayed, Date.now()) : tracks;
}
