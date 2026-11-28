/** Self-check: run with `node src/renderer/utils/sleepTimer.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import {
  SLEEP_FADE_MS,
  sleepGain,
  sleepLabel,
  sleepLeftMs,
  sleepReadout,
  stopsAtEnd,
  type SleepTimer,
} from './sleepTimer.ts';

const minutes: SleepTimer = { kind: 'minutes', minutes: 15, endsAt: 100_000 };
const track: SleepTimer = { kind: 'track' };
const queue: SleepTimer = { kind: 'queue' };

test('a minutes timer counts down the clock, and goes negative on a late tick', () => {
  assert.equal(sleepLeftMs(minutes, 40_000, 5_000, false), 60_000);
  assert.equal(sleepLeftMs(minutes, 5_000_000, null, false), -4_900_000);
});

test('song and queue timers count down the track, a queue one only on the last track', () => {
  assert.equal(sleepLeftMs(track, 0, 12_000, false), 12_000);
  assert.equal(sleepLeftMs(track, 0, null, false), null);
  assert.equal(sleepLeftMs(queue, 0, 12_000, false), null);
  assert.equal(sleepLeftMs(queue, 0, 12_000, true), 12_000);
  assert.equal(sleepLeftMs(null, 0, 12_000, true), null);
});

test('the gain ramps from 1 to 0 over the fade, and stays 1 without fade or a countdown', () => {
  assert.equal(sleepGain(SLEEP_FADE_MS * 2, true), 1);
  assert.equal(sleepGain(SLEEP_FADE_MS, true), 1);
  assert.equal(sleepGain(SLEEP_FADE_MS / 2, true), 0.5);
  assert.equal(sleepGain(0, true), 0);
  assert.equal(sleepGain(-5_000, true), 0);
  assert.equal(sleepGain(0, false), 1);
  assert.equal(sleepGain(null, true), 1);
});

test('ended stops on a song timer, and on a queue timer only at the last track', () => {
  assert.equal(stopsAtEnd(track, false), true);
  assert.equal(stopsAtEnd(queue, false), false);
  assert.equal(stopsAtEnd(queue, true), true);
  assert.equal(stopsAtEnd(minutes, true), false);
  assert.equal(stopsAtEnd(null, true), false);
});

test('the label rounds minutes up and never shows zero', () => {
  assert.equal(sleepLabel(minutes, 100_000 - 60_001), 'Stops in 2 min');
  assert.equal(sleepLabel(minutes, 100_000 - 60_000), 'Stops in 1 min');
  assert.equal(sleepLabel(minutes, 100_000), 'Stops in 1 min');
});

test('the dial readout counts minutes, then seconds in the last minute', () => {
  assert.deepEqual(sleepReadout(30 * 60_000), { value: 30, unit: 'min' });
  assert.deepEqual(sleepReadout(60_001), { value: 2, unit: 'min' });
  assert.deepEqual(sleepReadout(60_000), { value: 1, unit: 'min' });
  assert.deepEqual(sleepReadout(59_000), { value: 59, unit: 's' });
  assert.deepEqual(sleepReadout(42_000), { value: 42, unit: 's' });
  assert.deepEqual(sleepReadout(-500), { value: 0, unit: 's' });
});

test('the label names what happens when it stops', () => {
  assert.equal(sleepLabel(track, 0, 'quit'), 'Closes the app after this song');
  assert.equal(sleepLabel(queue, 0, 'shutdown'), 'Shuts down the computer after the queue');
  assert.equal(sleepLabel(minutes, 40_000, 'shutdown'), 'Shuts down the computer in 1 min');
  assert.equal(sleepLabel(track, 0, 'signout'), 'Signs you out after this song');
});
