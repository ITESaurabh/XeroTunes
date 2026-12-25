// node --test: the running time under the album, genre and year headers.
import assert from 'node:assert';
import { test } from 'node:test';
import { formatTotalDuration } from './formatDuration.ts';

test('minutes under an hour, hours and minutes past it', () => {
  assert.equal(formatTotalDuration([{ Duration: 156 }, { Duration: 200 }]), '5 min');
  assert.equal(formatTotalDuration([{ Duration: 3600 }, { Duration: 330 }]), '1 hr 5 min');
});

test('missing or bad durations count as zero', () => {
  assert.equal(formatTotalDuration([]), '0 min');
  assert.equal(
    formatTotalDuration([{}, { Duration: '300' }, { Duration: -60 }, { Duration: 120 }]),
    '2 min'
  );
});
