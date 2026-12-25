/** Self-check: run with `node --test src/renderer/utils/lookupFill.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import type { Release, ReleaseSummary, TrackHit } from '../../main/utils/tagLookup.ts';
import { fillFrom, fromHeard, fromHits, releaseLine } from './lookupFill.ts';

const summary = (id: string, over: Partial<ReleaseSummary> = {}): ReleaseSummary => ({
  id,
  title: 'Album A',
  artist: 'Test Artist',
  date: '2004-05-17',
  country: 'GB',
  format: 'CD',
  trackCount: 12,
  label: '',
  ...over,
});

const hit = (recordingId: string, releaseId: string): TrackHit => ({
  recordingId,
  title: 'Song A',
  artist: 'Test Artist',
  duration: 200,
  disc: 1,
  position: 3,
  release: { ...summary(releaseId), releaseGroupId: 'group', type: 'Album' },
});

test('a release line skips what MusicBrainz leaves blank', () => {
  assert.equal(releaseLine({ ...summary('r1'), type: 'Album' }), '2004 · Album · CD · GB');
  assert.equal(releaseLine(summary('r1', { date: '', country: '' })), 'CD');
});

test('a recording found twice on one release is one row', () => {
  const rows = fromHits([hit('rec1', 'r1'), hit('rec1', 'r1'), hit('rec1', 'r2')]);
  assert.deepEqual(
    rows.map(r => r.key),
    ['rec1|r1', 'rec1|r2']
  );
  assert.equal(rows[0].title, 'Song A · Test Artist');
  assert.equal(rows[0].sub, 'Album A · 2004 · Album · CD · GB');
  assert.equal(rows[0].releaseGroupId, 'group');
});

test('heard releases carry every recording AcoustID named', () => {
  const rows = fromHeard({
    recordingIds: ['rec1', 'rec2'],
    releases: [summary('r1')],
    kinds: { r1: 'Single' },
  });
  assert.deepEqual(rows[0].recordingIds, ['rec1', 'rec2']);
  assert.equal(rows[0].sub, '2004 · Single · CD · GB');
});

test('the fill takes the track the recording is on, and the release for the album fields', () => {
  const release = {
    ...summary('r1'),
    releaseGroupId: 'group',
    albumArtist: '',
    albumArtistIds: [],
    albumArtistSort: '',
    year: 2004,
    status: 'Official',
    type: 'Album',
    genres: ['Rock', 'Pop'],
    discCount: 1,
    hasFrontCover: true,
    tracks: [
      { recordingId: 'rec9', disc: 1, position: 1, title: 'Song B', artist: '' },
      { recordingId: 'rec2', disc: 2, position: 4, title: 'Song A', artist: 'Guest Artist' },
    ].map(t => ({
      ...t,
      duration: 200,
      artistIds: [],
      isrcs: [],
      composers: [],
      conductors: [],
      discTrackCount: 4,
    })),
  } satisfies Release;
  assert.deepEqual(fillFrom(release, ['rec1', 'rec2']), {
    title: 'Song A',
    artists: 'Guest Artist',
    album: 'Album A',
    // No album artist of its own: the release's credit.
    albumArtists: 'Test Artist',
    year: '2004',
    genres: 'Rock, Pop',
    disc: '2',
    track: '4',
  });
  assert.equal(fillFrom(release, ['rec7']), null);
});
