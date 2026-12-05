// node --test: Playback History's Export and Import file.
import assert from 'node:assert';
import { test } from 'node:test';
import { formatScrobblerLog, parseScrobblerLog, type LogEntry } from './scrobblerLog.ts';

// A zone that isn't UTC, so the local-time reading is tested on any machine, CI included.
process.env.TZ = 'Asia/Kolkata';

const play: LogEntry = {
  artist: 'Test Artist',
  album: 'Test Album',
  title: 'Song A',
  duration: 201.6,
  skipped: false,
  startedAt: Date.UTC(2026, 2, 30, 9, 30, 15, 420),
};

test('what Export writes, Import reads back', () => {
  const skip = { ...play, title: 'Song B', skipped: true, startedAt: play.startedAt + 300_000 };
  const text = formatScrobblerLog([play, skip], 'XeroTunes 1.0');
  assert.match(text, /^#AUDIOSCROBBLER\/1\.1\n#TZ\/UTC\n#CLIENT\/XeroTunes 1\.0\n/);
  assert.deepStrictEqual(parseScrobblerLog(text), [
    { ...play, duration: 202, startedAt: Date.UTC(2026, 2, 30, 9, 30, 15) },
    { ...skip, duration: 202, startedAt: Date.UTC(2026, 2, 30, 9, 35, 15) },
  ]);
});

test('a tab or line break in a tag would split the row, so it becomes a space', () => {
  const text = formatScrobblerLog([{ ...play, title: 'Song\tA\nLive' }], 'XeroTunes');
  assert.strictEqual(parseScrobblerLog(text)?.[0].title, 'Song A Live');
});

test("a Rockbox log with no time zone is read as this computer's time", () => {
  // The player wrote 09:30 on its clock, as if it were UTC.
  const wall = Date.UTC(2026, 2, 30, 9, 30) / 1000;
  const text = `#AUDIOSCROBBLER/1.1\r\n#TZ/UNKNOWN\r\n#CLIENT/Rockbox ipod\r\nTest Artist\tTest Album\tSong A\t3\t200\tL\t${wall}\t\r\n`;
  assert.strictEqual(
    parseScrobblerLog(text)?.[0].startedAt,
    new Date(2026, 2, 30, 9, 30).getTime()
  );
});

test('rows it cannot place are left out, and other files are refused', () => {
  const text = [
    '#AUDIOSCROBBLER/1.0',
    '#TZ/UTC',
    'Test Artist\tTest Album\tSong A\t1\t200\tL\t0',
    'Test Artist\tTest Album\t\t2\t200\tL\t1774863015',
    'Test Artist\t\tSong C\t3\t200\tL\t1774863015',
  ].join('\n');
  assert.deepStrictEqual(
    parseScrobblerLog(text)?.map(e => e.title),
    ['Song C']
  );
  assert.strictEqual(parseScrobblerLog('Artist,Title,Date\n'), null);
  assert.strictEqual(parseScrobblerLog(''), null);
});
