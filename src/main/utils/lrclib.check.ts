/** Self-check: run with `node src/main/utils/lrclib.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import { artistFromRawTag, lrclibGetUrl, readLrclibRecord } from './lrclib.ts';
import { createRequestQueue, retryAfterMs } from './onlineRequests.ts';

const params = (url: string) => Object.fromEntries(new URL(url).searchParams);

test('the URL carries title, artist, album and a whole-second duration', () => {
  const url = lrclibGetUrl({
    title: ' Song A ',
    artist: 'Test Artist',
    album: 'Album A',
    duration: 201.6,
  });
  assert.ok(url.startsWith('https://lrclib.net/api/get?'));
  assert.deepEqual(params(url), {
    track_name: 'Song A',
    artist_name: 'Test Artist',
    album_name: 'Album A',
    duration: '202',
  });
});

test('a blank album and an out-of-range duration are left out, not sent', () => {
  assert.deepEqual(
    params(lrclibGetUrl({ title: 'Song A', artist: 'AC/DC', album: '  ', duration: 0 })),
    {
      track_name: 'Song A',
      artist_name: 'AC/DC',
    }
  );
  assert.equal(
    params(lrclibGetUrl({ title: 'a', artist: 'b', duration: 3601 })).duration,
    undefined
  );
  assert.equal(
    params(lrclibGetUrl({ title: 'a', artist: 'b', duration: null })).duration,
    undefined
  );
  assert.equal(params(lrclibGetUrl({ title: 'a', artist: 'b', duration: 3600 })).duration, '3600');
});

test('synced lyrics win over plain, and instrumental over both', () => {
  const synced = '[00:01.00]Line one';
  assert.deepEqual(readLrclibRecord({ syncedLyrics: synced, plainLyrics: 'Line one' }), {
    status: 'found',
    lyrics: synced,
  });
  assert.deepEqual(readLrclibRecord({ syncedLyrics: null, plainLyrics: 'Line one' }), {
    status: 'found',
    lyrics: 'Line one',
  });
  assert.deepEqual(
    readLrclibRecord({ syncedLyrics: '  ', plainLyrics: 'Line one' }).lyrics,
    'Line one'
  );
  assert.deepEqual(readLrclibRecord({ instrumental: true, plainLyrics: 'x' }), {
    status: 'instrumental',
  });
  assert.deepEqual(readLrclibRecord({ syncedLyrics: null, plainLyrics: null }), {
    status: 'not-found',
  });
  assert.deepEqual(readLrclibRecord(null), { status: 'not-found' });
});

test('Retry-After reads seconds or a date, adds up to 30% jitter, and defaults to 1 s', () => {
  const none = () => 0;
  const most = () => 1;
  assert.equal(retryAfterMs('2', none), 2000);
  assert.equal(retryAfterMs('2', most), 2600);
  assert.equal(retryAfterMs(null, none), 1000);
  assert.equal(retryAfterMs('', none), 1000);
  assert.equal(retryAfterMs('soon', none), 1000);
  const now = Date.parse('2026-01-01T00:00:00Z');
  assert.equal(retryAfterMs('Thu, 01 Jan 2026 00:00:05 GMT', none, now), 5000);
  // A date already past is no reason to fire straight away.
  assert.equal(retryAfterMs('Wed, 31 Dec 2025 23:59:00 GMT', none, now), 1000);
});

test('the raw artist tag reads as a string, a list, or a pre-JSON value', () => {
  assert.equal(artistFromRawTag('"Test Artist & Other Artist"'), 'Test Artist & Other Artist');
  assert.equal(artistFromRawTag('["Test Artist","Other Artist"]'), 'Test Artist, Other Artist');
  assert.equal(artistFromRawTag('""'), '');
  assert.equal(artistFromRawTag(null), '');
  assert.equal(artistFromRawTag('Test Artist'), 'Test Artist');
});

test('the queue runs one job at a time, with the gap between them', async () => {
  const queue = createRequestQueue(40);
  const log: string[] = [];
  const times: number[] = [];
  const job = (name: string) => () =>
    new Promise<string>(resolve => {
      log.push(`start ${name}`);
      times.push(Date.now());
      setTimeout(() => {
        log.push(`end ${name}`);
        resolve(name);
      }, 10);
    });
  const results = await Promise.all([queue.run(job('a')), queue.run(job('b'))]);
  assert.deepEqual(results, ['a', 'b']);
  assert.deepEqual(log, ['start a', 'end a', 'start b', 'end b']);
  // 10 ms of job plus the 40 ms gap; timers can fire a millisecond early.
  assert.ok(times[1] - times[0] >= 48, `gap was ${times[1] - times[0]} ms`);
});

test('holdFor pushes the next job back, and a failed job does not stall the queue', async () => {
  const queue = createRequestQueue(0);
  await assert.rejects(
    queue.run(async () => {
      queue.holdFor(60);
      throw new Error('boom');
    })
  );
  const before = Date.now();
  await queue.run(async () => undefined);
  assert.ok(Date.now() - before >= 55, `held for ${Date.now() - before} ms`);
});
