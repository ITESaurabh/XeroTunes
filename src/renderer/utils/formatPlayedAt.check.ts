// node --test: Playback History's "Played" column.
import assert from 'node:assert';
import { test } from 'node:test';
import { formatPlayedAt } from './formatDuration.ts';

const at = (y: number, mo: number, d: number, h = 12, mi = 0) =>
  new Date(y, mo, d, h, mi).getTime();
const now = at(2026, 2, 30, 9, 30);

test('names today and yesterday, dates anything older', () => {
  assert.match(formatPlayedAt(at(2026, 2, 30, 0, 5), now), /^Today, /);
  assert.match(formatPlayedAt(at(2026, 2, 29, 23, 55), now), /^Yesterday, /);
  assert.match(formatPlayedAt(at(2026, 2, 29, 0, 1), now), /^Yesterday, /);
  const older = formatPlayedAt(at(2026, 2, 28, 23, 59), now);
  assert.doesNotMatch(older, /^(Today|Yesterday)/);
  assert.ok(older.includes('2026'), older);
});

test('a clock change in between still counts calendar days', () => {
  // Spans the last Sunday of March, when much of Europe moves its clocks.
  assert.match(formatPlayedAt(at(2026, 2, 28, 12), at(2026, 2, 29, 12)), /^Yesterday, /);
});

test('blank for anything that isn’t a time', () => {
  assert.strictEqual(formatPlayedAt(undefined, now), '');
  assert.strictEqual(formatPlayedAt(0, now), '');
  assert.strictEqual(formatPlayedAt('2026-03-30', now), '');
});
