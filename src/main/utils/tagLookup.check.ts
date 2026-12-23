/** Self-check: run with `node src/main/utils/tagLookup.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import {
  assignReleases,
  decodedSeconds,
  fpcalcBuild,
  matchTracks,
  rankHeardReleases,
  readAcoustidLookup,
  readFpcalc,
  readLinkRequest,
  readLinkState,
  readRecordingSearch,
  readRelease,
  recordingSearchUrl,
  releaseQueryUrl,
  releaseSearchUrl,
  versionsUrl,
  type LocalTrack,
  type ReleaseTrack,
} from './tagLookup.ts';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('search terms are escaped and lowercased so tags can’t inject Lucene syntax', () => {
  const url = releaseSearchUrl('Test Artist', 'Rock AND Roll: Part (1)');
  const query = new URL(url!).searchParams.get('query');
  assert.equal(query, 'release:(rock and roll\\: part \\(1\\)) AND artist:(test artist)');
  assert.equal(
    new URL(releaseSearchUrl('', 'Album A')!).searchParams.get('query'),
    'release:(album a)'
  );
  assert.equal(releaseSearchUrl(' ', ''), null);
});

const releaseBody = {
  id: id(1),
  title: 'Album A',
  date: '2004-05-17',
  country: 'GB',
  status: 'Official',
  'artist-credit': [
    { name: 'Test Artist', joinphrase: ' & ', artist: { id: id(21), 'sort-name': 'Artist, Test' } },
    { name: 'Other Artist', artist: { id: id(22), 'sort-name': 'Artist, Other' } },
  ],
  genres: [],
  'release-group': {
    id: id(2),
    'primary-type': 'Album',
    'secondary-types': ['Compilation'],
    genres: [
      { name: 'baroque', count: 4 },
      { name: 'classical', count: 2 },
      { name: 'stray', count: 1 },
    ],
  },
  'cover-art-archive': { front: true },
  'label-info': [{ label: { name: 'Test Label' } }],
  media: [
    {
      position: 1,
      format: 'CD',
      tracks: [
        {
          position: 1,
          title: 'Song A',
          length: 200000,
          recording: {
            id: id(11),
            isrcs: ['XXA000000001'],
            relations: [
              { type: 'conductor', 'target-type': 'artist', artist: { name: 'Conductor A' } },
              { type: 'instrument', 'target-type': 'artist', artist: { name: 'Player A' } },
              {
                type: 'performance',
                'target-type': 'work',
                work: {
                  relations: [
                    { type: 'composer', 'target-type': 'artist', artist: { name: 'Composer A' } },
                    { type: 'lyricist', 'target-type': 'artist', artist: { name: 'Writer A' } },
                  ],
                },
              },
            ],
          },
        },
        {
          position: 2,
          title: 'Song B',
          recording: { id: id(12), length: 180500 },
          'artist-credit': [{ name: 'Test Artist', joinphrase: ' feat. ' }, { name: 'Guest' }],
        },
      ],
    },
    {
      position: 2,
      format: 'CD',
      tracks: [{ position: 1, title: 'Song C', recording: { id: id(13) } }],
    },
  ],
};

test('a release reads its tracks, credits, lengths, year and cover', () => {
  const r = readRelease(releaseBody)!;
  assert.equal(r.albumArtist, 'Test Artist & Other Artist');
  assert.equal(r.format, '2×CD');
  assert.equal(r.label, 'Test Label');
  assert.equal(r.year, 2004);
  assert.equal(r.hasFrontCover, true);
  assert.equal(r.trackCount, 3);
  assert.deepEqual(
    r.tracks.map(t => [t.disc, t.position, t.title, t.artist, t.duration]),
    [
      [1, 1, 'Song A', 'Test Artist & Other Artist', 200],
      [1, 2, 'Song B', 'Test Artist feat. Guest', 180.5],
      [2, 1, 'Song C', 'Test Artist & Other Artist', null],
    ]
  );
  assert.equal(readRelease({ id: 'not-an-id' }), null);
});

test('a release reads the extra tags: genres, type, status, IDs, sort name, composer, conductor', () => {
  const r = readRelease(releaseBody)!;
  // The release has no genres of its own, so its group's; the single stray vote is left out.
  assert.deepEqual(r.genres, ['Baroque', 'Classical']);
  assert.equal(r.type, 'Album/Compilation');
  assert.equal(r.status, 'Official');
  assert.equal(r.discCount, 2);
  assert.deepEqual(r.albumArtistIds, [id(21), id(22)]);
  assert.equal(r.albumArtistSort, 'Artist, Test & Artist, Other');
  const [a, b, c] = r.tracks;
  assert.deepEqual(a.composers, ['Composer A']);
  assert.deepEqual(a.conductors, ['Conductor A']);
  assert.deepEqual(a.isrcs, ['XXA000000001']);
  assert.deepEqual(a.artistIds, [id(21), id(22)]);
  assert.equal(a.discTrackCount, 2);
  assert.equal(c.discTrackCount, 1);
  // A track's own credit, with no ids in it, gives no artist ids.
  assert.deepEqual(b.artistIds, []);
  assert.deepEqual(b.composers, []);
});

const rt = (disc: number, position: number, duration: number | null, rec = 0): ReleaseTrack => ({
  recordingId: id(rec || disc * 100 + position),
  disc,
  position,
  title: `Song ${position}`,
  artist: 'Test Artist',
  duration,
  artistIds: [],
  isrcs: [],
  composers: [],
  conductors: [],
  discTrackCount: 4,
});

test('files pair by what was heard, then by number, then by length', () => {
  const tracks = [rt(1, 1, 200), rt(1, 2, 240), rt(1, 3, 300), rt(1, 4, 150)];
  const local: LocalTrack[] = [
    // Heard as track 3, even though its tag says 1.
    { id: 1, disc: null, track: 1, duration: 301, recordingIds: [id(103)] },
    // Number 2 and a close length.
    { id: 2, disc: 1, track: 2, duration: 236 },
    // No number; length picks track 1.
    { id: 3, disc: null, track: null, duration: 201.5 },
    // Number 4 but 40 s out: a different song, and no length close enough either.
    { id: 4, disc: null, track: 4, duration: 190 },
  ];
  const pairs = matchTracks(local, tracks);
  assert.equal(pairs.get(1)?.position, 3);
  assert.equal(pairs.get(2)?.position, 2);
  assert.equal(pairs.get(3)?.position, 1);
  assert.equal(pairs.has(4), false);
});

test('songs of nearly the same length pair in file order', () => {
  // Both files store 242 s, and the file that is track 2 sits closer to track 5's length.
  const tracks = [rt(1, 1, 200), rt(1, 2, 242.45), rt(1, 3, 300), rt(1, 4, 150), rt(1, 5, 241.6)];
  const local: LocalTrack[] = tracks.map((t, i) => ({
    id: i + 1,
    disc: null,
    track: null,
    duration: Math.round(t.duration!),
  }));
  const pairs = matchTracks(local, tracks);
  assert.deepEqual(
    local.map(l => pairs.get(l.id)?.position),
    [1, 2, 3, 4, 5]
  );
});

test('a second copy of a heard song stays unpaired instead of taking a track by length', () => {
  const tracks = [rt(1, 1, 200), rt(1, 2, 201)];
  const pairs = matchTracks(
    [
      { id: 1, disc: null, track: null, duration: 200, recordingIds: [id(101)] },
      { id: 2, disc: null, track: null, duration: 200, recordingIds: [id(101)] },
    ],
    tracks
  );
  assert.equal(pairs.get(1)?.position, 1);
  assert.equal(pairs.has(2), false);
});

test('a release track is never handed to two files', () => {
  const tracks = [rt(1, 1, 200)];
  const pairs = matchTracks(
    [
      { id: 1, disc: null, track: null, duration: 200.5 },
      { id: 2, disc: null, track: null, duration: 201 },
    ],
    tracks
  );
  assert.equal(pairs.get(1)?.position, 1);
  assert.equal(pairs.has(2), false);
});

const heardBody = (recording: number, releases: object[]) => ({
  status: 'ok',
  results: [
    { score: 0.2, recordings: [{ id: id(999), releasegroups: [] }] },
    {
      score: 0.95,
      recordings: [
        {
          id: id(recording),
          artists: [{ name: 'Test Artist' }],
          releasegroups: releases,
        },
      ],
    },
  ],
});

const album = {
  type: 'Album',
  title: 'Album A',
  releases: [
    { id: id(1), track_count: 12, date: { year: 2004, month: 5 }, mediums: [{ format: 'CD' }] },
    { id: id(2), track_count: 15, date: { year: 2010 }, mediums: [{ format: 'Digital Media' }] },
  ],
};
const compilation = {
  type: 'Album',
  secondarytypes: ['Compilation'],
  title: 'Hits',
  artists: [{ name: 'Various Artists' }],
  releases: [{ id: id(3), track_count: 12, date: { year: 2001 }, mediums: [{ format: 'CD' }] }],
};

test('AcoustID results inherit compressed titles and artists and skip weak scores', () => {
  const heard = readAcoustidLookup(heardBody(11, [album, compilation]));
  assert.deepEqual(heard.recordingIds, [id(11)]);
  assert.deepEqual(
    heard.releases.map(r => [r.title, r.artist, r.date, r.format]),
    [
      ['Album A', 'Test Artist', '2004-05', 'CD'],
      ['Album A', 'Test Artist', '2010', 'Digital Media'],
      ['Hits', 'Various Artists', '2001', 'CD'],
    ]
  );
});

test('the release holding most files wins, then a studio album, then the nearest track count', () => {
  const files = [
    readAcoustidLookup(heardBody(11, [album, compilation])),
    readAcoustidLookup(heardBody(12, [album])),
  ];
  const ranked = rankHeardReleases(files);
  // Both album releases hold both files; the 12-track one is the nearer count.
  assert.deepEqual(
    ranked.map(r => [r.id, r.heard]),
    [
      [id(1), 2],
      [id(2), 2],
      [id(3), 1],
    ]
  );
  // A lone file: the album beats the compilation, though both are 11 tracks off and the compilation is older.
  assert.equal(rankHeardReleases([files[0]])[0].id, id(1));
});

test('fpcalc builds are pinned per platform', () => {
  assert.match(fpcalcBuild('win32', 'arm64')!.url, /windows-x86_64\.zip$/);
  assert.equal(fpcalcBuild('darwin', 'arm64')!.folder, 'chromaprint-fpcalc-1.6.2-macos-arm64');
  assert.equal(fpcalcBuild('linux', 'ia32'), null);
  assert.deepEqual(readFpcalc('{"duration": 201.5, "fingerprint": "AQAB"}'), {
    duration: 201.5,
    fingerprint: 'AQAB',
  });
  assert.equal(readFpcalc('ERROR: could not open'), null);
});

test('a fingerprint says how much audio it was made from', () => {
  // Counts from fpcalc: a whole 218 s song, and a 229 s one cut off at 91.5 s.
  const made = (items: number) => Buffer.from([1, 0, items >> 8, items & 255]).toString('base64url');
  assert.equal(Math.round(decodedSeconds(made(1739))), 218);
  assert.equal(Math.round(decodedSeconds(made(717))), 91);
});

test('the key link reads its code and state', () => {
  const link = readLinkRequest({
    user: {
      apikey: 'k1',
      link: {
        code: 'AB12-CD34',
        url: 'https://acoustid.org/link?code=AB12-CD34',
        expires: '2027-01-01T00:15:00+00:00',
      },
    },
  });
  assert.equal(link?.code, 'AB12-CD34');
  assert.equal(link?.expires, Date.UTC(2027, 0, 1, 0, 15));
  assert.equal(readLinkRequest({ user: { apikey: 'k1', link: { url: 'javascript:x' } } }), null);
  assert.equal(readLinkState({ key: { state: 'approved' } }), 'approved');
  assert.equal(readLinkState({ key: { state: 'odd' } }), 'unknown');
});

test('each heard file gets the release holding most of the folder', () => {
  const albumFile = readAcoustidLookup(heardBody(11, [album, compilation]));
  const otherAlbumFile = readAcoustidLookup(heardBody(12, [album]));
  const single = readAcoustidLookup(heardBody(13, [compilation]));
  const assigned = assignReleases([
    { id: 1, heard: albumFile },
    { id: 2, heard: otherAlbumFile },
    { id: 3, heard: single },
  ]);
  assert.equal(assigned.get(1), id(1));
  assert.equal(assigned.get(2), id(1));
  // Only on the compilation, so it keeps that.
  assert.equal(assigned.get(3), id(3));
  assert.equal(
    assignReleases([{ id: 4, heard: readAcoustidLookup({ results: [] }) }]).has(4),
    false
  );
});

test('recording, free-text and versions URLs carry the query, escaped where tags go in', () => {
  const rec = new URL(recordingSearchUrl('Song A (Live)', 'Test Artist')!);
  assert.equal(rec.pathname, '/ws/2/recording');
  assert.equal(
    rec.searchParams.get('query'),
    'recording:(song a \\(live\\)) AND artist:(test artist)'
  );
  assert.equal(recordingSearchUrl('', ' '), null);
  // Typed by a person, so MusicBrainz's own syntax is left alone.
  assert.equal(
    new URL(releaseQueryUrl(' album a AND country:GB ')!).searchParams.get('query'),
    'album a AND country:GB'
  );
  assert.equal(releaseQueryUrl('  '), null);
  assert.equal(new URL(versionsUrl(id(2))).searchParams.get('release-group'), id(2));
});

test('a recording search gives one hit per release, with the track it is on', () => {
  const hits = readRecordingSearch({
    recordings: [
      {
        id: id(11),
        title: 'Song A',
        length: 200000,
        'artist-credit': [{ name: 'Test Artist' }],
        releases: [
          {
            id: id(1),
            title: 'Album A',
            date: '2004',
            country: 'GB',
            'track-count': 10,
            'release-group': { id: id(2), 'primary-type': 'Album' },
            media: [
              {
                position: 1,
                format: 'CD',
                track: [{ number: '3', title: 'Song A', length: 201000 }],
              },
            ],
          },
          {
            id: id(3),
            title: 'Hits',
            'artist-credit': [{ name: 'Various Artists' }],
            'release-group': {
              id: id(4),
              'primary-type': 'Album',
              'secondary-types': ['Compilation'],
            },
            media: [
              { position: 2, 'track-offset': 6, track: [{ number: 'A7', title: 'Song A (edit)' }] },
            ],
          },
        ],
      },
      { id: 'not-an-mbid', releases: [{ id: id(5), media: [{ track: [{ number: '1' }] }] }] },
    ],
  });
  assert.equal(hits.length, 2);
  assert.deepEqual(
    hits.map(h => [
      h.release.title,
      h.release.artist,
      h.release.type,
      h.release.format,
      h.disc,
      h.position,
      h.duration,
    ]),
    [
      ['Album A', 'Test Artist', 'Album', 'CD', 1, 3, 201],
      // A vinyl side's "A7" isn't a number, so the offset gives the place; no track length falls back to the recording's.
      ['Hits', 'Various Artists', 'Compilation', '', 2, 7, 200],
    ]
  );
  assert.equal(hits[1].title, 'Song A (edit)');
  assert.equal(hits[0].release.releaseGroupId, id(2));
});
