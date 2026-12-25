/** Self-check: run with `node src/renderer/utils/listenPoints.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import {
  pastPlayCountPoint,
  pastScrobblePoint,
  previousRestarts,
  resumeAt,
} from './listenPoints.ts';

const saved = { id: 7, uri: 'C:/Music/Test Artist/Song A.flac', at: 95 };

test('the restored song opens where it was left', () => {
  assert.equal(resumeAt(saved, 7, saved.uri, 200), 95);
});

test('another song, or the same id at another path, starts from the top', () => {
  assert.equal(resumeAt(saved, 8, saved.uri, 200), null);
  assert.equal(resumeAt(saved, 7, 'C:/Music/Test Artist/Song B.flac', 200), null);
  assert.equal(resumeAt(null, 7, saved.uri, 200), null);
});

test('radio, the last 5 s and the very start open at the top', () => {
  assert.equal(resumeAt(saved, 7, saved.uri, Infinity), null);
  assert.equal(resumeAt(saved, 7, saved.uri, 99), null);
  assert.equal(resumeAt({ ...saved, at: 0 }, 7, saved.uri, 200), null);
});

test('Previous rewinds past 3 s and goes back a song before; radio always goes back', () => {
  assert.equal(previousRestarts(3.5, false), true);
  assert.equal(previousRestarts(3, false), false);
  assert.equal(previousRestarts(0.4, false), false);
  assert.equal(previousRestarts(120, true), false);
});

test('play count at 70%, scrobble at half or 4 minutes, songs over 30 s only', () => {
  assert.equal(pastPlayCountPoint(69, 100), false);
  assert.equal(pastPlayCountPoint(70, 100), true);
  assert.equal(pastScrobblePoint(49, 100), false);
  assert.equal(pastScrobblePoint(50, 100), true);
  assert.equal(pastScrobblePoint(240, 1200), true);
  assert.equal(pastScrobblePoint(29, 30), false);
});
