/** Track length as m:ss; anything missing or non-positive renders as blank. */
export function formatDuration(seconds: unknown): string {
  const secs = typeof seconds === 'number' && seconds > 0 ? seconds : null;
  if (secs == null) return '';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** As "1 hr 5 min" or "12 min". */
export function formatTotalDuration(songs: readonly Record<string, unknown>[]): string {
  const total = songs.reduce<number>(
    (acc, s) => acc + (typeof s.Duration === 'number' && s.Duration > 0 ? s.Duration : 0),
    0
  );
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h > 0 ? `${h} hr ${m} min` : `${m} min`;
}

/** Dates stored as epoch millis; anything else renders as blank. */
export function formatDate(val: unknown): string {
  if (!val || typeof val !== 'number') return '';
  return new Date(val).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** "Today, 14:32", "Yesterday, 09:10", or the date and time. */
export function formatPlayedAt(val: unknown, now = Date.now()): string {
  if (!val || typeof val !== 'number') return '';
  const at = new Date(val);
  const time = at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Rounded, since a day with a clock change is 23 or 25 hours long.
  const days = Math.round((midnight(new Date(now)) - midnight(at)) / 86_400_000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${formatDate(val)}, ${time}`;
}
