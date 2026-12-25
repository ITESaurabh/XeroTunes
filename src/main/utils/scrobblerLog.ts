// Rockbox's .scrobbler.log, the Audioscrobbler portable player log (1.1). Upload
// tools for Last.fm and ListenBrainz read it, and so does Playback History's Import.
// Spec: web.archive.org/web/20110110053056/http://www.audioscrobbler.net/wiki/Portable_Player_Logging

export interface LogEntry {
  artist: string;
  album: string;
  title: string;
  /** Seconds. */
  duration: number;
  skipped: boolean;
  /** Epoch milliseconds, UTC. */
  startedAt: number;
}

const field = (v: string | null | undefined) => (v ?? '').replace(/[\t\r\n]+/g, ' ').trim();

/** Plays are L (listened) and skips S, as Rockbox writes them. Times are UTC, and the header says so. */
export function formatScrobblerLog(entries: LogEntry[], client: string): string {
  const lines = ['#AUDIOSCROBBLER/1.1', '#TZ/UTC', `#CLIENT/${field(client)}`];
  for (const e of entries) {
    lines.push(
      [
        field(e.artist),
        field(e.album),
        field(e.title),
        '',
        String(Math.round(e.duration || 0)),
        e.skipped ? 'S' : 'L',
        String(Math.floor(e.startedAt / 1000)),
        '',
      ].join('\t')
    );
  }
  return lines.join('\n') + '\n';
}

// A #TZ/UNKNOWN log, Rockbox's default, holds the player's wall-clock time.
const wallClockToUtc = (seconds: number) => {
  const d = new Date(seconds * 1000);
  return new Date(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds()
  ).getTime();
};

/** Null when the file isn't a scrobbler log. A time zone other than UTC is read as this computer's. */
export function parseScrobblerLog(text: string): LogEntry[] | null {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (!/^#AUDIOSCROBBLER\/1\.[01]\b/.test(lines[0] ?? '')) return null;
  const utc = lines.some(l => /^#TZ\/UTC\s*$/.test(l));
  const out: LogEntry[] = [];
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const [artist = '', album = '', title = '', , duration = '', rating = '', at = ''] =
      line.split('\t');
    const seconds = Number(at);
    // Players without a clock write 0.
    if (!title.trim() || !(seconds > 0)) continue;
    out.push({
      artist: artist.trim(),
      album: album.trim(),
      title: title.trim(),
      duration: Number(duration) || 0,
      skipped: rating.trim().toUpperCase() === 'S',
      startedAt: utc ? seconds * 1000 : wallClockToUtc(seconds),
    });
  }
  return out;
}
