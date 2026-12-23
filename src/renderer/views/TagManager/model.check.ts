/** Self-check: run with `node src/renderer/views/TagManager/model.check.ts`. */
import assert from 'node:assert';
import path from 'node:path';
import { test } from 'node:test';
import type { Release, TrackHit } from '../../../main/utils/tagLookup.ts';
import {
  addRelease,
  afterWrite,
  ALL_FIELDS,
  albumGroups,
  baseVal,
  category,
  changed,
  closestHit,
  coverNew,
  curLine,
  dropRelease,
  editField,
  emptyState,
  fieldsToWrite,
  fileOn,
  groupByFolder,
  hasChanges,
  howPaired,
  idsOn,
  included,
  keepCurrent,
  moreTagsOn,
  moveTo,
  newVal,
  onRel,
  pairFile,
  pick,
  putFiles,
  releaseCandidates,
  releaseOrder,
  removeFiles,
  setSkip,
  skipFor,
  switchVersion,
  takeMusicBrainz,
  warnFor,
  type TmFile,
  type TmState,
} from './model.ts';

let key = 0;
const file = (folder: string, name: string, over: Partial<TmFile> = {}): TmFile => ({
  key: ++key,
  path: path.join(folder, name),
  trackId: key,
  folder,
  name,
  duration: 200,
  cur: { title: 'Song A', artists: ['Test Artist'], album: 'Album A' },
  hasCover: true,
  ...over,
});

const release = (
  id: string,
  title: string,
  lengths: number[],
  over: Partial<Release> = {}
): Release => ({
  id,
  title,
  artist: 'Test Artist',
  date: '2004',
  country: 'GB',
  format: 'CD',
  trackCount: lengths.length,
  label: '',
  releaseGroupId: 'group',
  albumArtist: 'Test Artist',
  albumArtistIds: ['artist-1'],
  albumArtistSort: 'Artist, Test',
  year: 2004,
  status: 'Official',
  type: 'Album/Compilation',
  genres: ['Baroque', 'Classical'],
  discCount: 1,
  hasFrontCover: true,
  tracks: lengths.map((d, i) => ({
    recordingId: `${id}-rec-${i + 1}`,
    disc: 1,
    position: i + 1,
    title: `Song ${String.fromCharCode(65 + i)}`,
    artist: 'Test Artist',
    duration: d,
    artistIds: ['artist-1', 'artist-2'],
    isrcs: ['XXA000000001'],
    composers: ['Composer A', 'Composer B'],
    conductors: [],
    discTrackCount: lengths.length,
  })),
  ...over,
});

/** Two releases and four files, none paired yet. */
function setup() {
  const files = [1, 2, 3, 4].map(n => file('/m/Album A', `0${n}.mp3`, { cur: {} }));
  let s: TmState = { ...emptyState(), files };
  s = addRelease(s, release('r1', 'Album A', [200, 210, 220]));
  s = addRelease(s, release('r2', 'Album A (Deluxe)', [200, 210, 220, 230]));
  return { s, keys: files.map(f => f.key) };
}

test('folders sort by path and files by name, numbers as numbers', () => {
  const groups = groupByFolder([
    file('/music/B', '10 Song.mp3'),
    file('/music/A', 'x.mp3'),
    file('/music/B', '2 Song.mp3'),
  ]);
  assert.deepEqual(
    groups.map(g => [g.name, g.files.map(f => f.name)]),
    [
      ['A', ['x.mp3']],
      ['B', ['2 Song.mp3', '10 Song.mp3']],
    ]
  );
});

test('a folder counts missing tags and covers, and is outside only when no file is in the library', () => {
  const [g] = groupByFolder([
    file('/elsewhere', 'a.mp3', { trackId: null, cur: {} }),
    file('/elsewhere', 'b.mp3', { trackId: null, hasCover: false }),
    file('/elsewhere', 'c.mp3', { trackId: null, cur: { artists: ['Test Artist'] } }),
  ]);
  assert.equal(g.outside, true);
  assert.equal(g.noArtistOrAlbum, 2);
  assert.equal(g.noCover, 1);
  assert.equal(
    groupByFolder([file('/m', 'a.mp3', { trackId: null }), file('/m', 'b.mp3')])[0].outside,
    false
  );
});

test('the sub-line shows what tags there are', () => {
  assert.equal(curLine({ title: 'Song A', artists: ['Test Artist'] }), 'Song A · Test Artist');
  assert.equal(curLine({ artists: [] }), 'No tags');
});

test('click picks one, toggle adds or drops one, shift takes the run from the anchor', () => {
  const order = [1, 2, 3, 4, 5];
  let sel = pick(order, new Set(), null, 2, {});
  assert.deepEqual([...sel.sel], [2]);
  sel = pick(order, sel.sel, sel.anchor, 4, { shift: true });
  assert.deepEqual([...sel.sel], [2, 3, 4]);
  assert.equal(sel.anchor, 2);
  sel = pick(order, sel.sel, sel.anchor, 3, { toggle: true });
  assert.deepEqual([...sel.sel], [2, 4]);
  assert.equal(sel.anchor, 3);
  // Shift from an anchor that was removed from the list picks just the one.
  assert.deepEqual([...pick([1, 2], new Set([9]), 9, 2, { shift: true }).sel], [2]);
});

test('a second file heard as the same recording stays unpaired, with a note', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-2', 'audio');
  s = pairFile(s, keys[1], 'r1', '1-2', 'audio');
  assert.deepEqual(s.pair[keys[0]], { rel: 'r1', track: '1-2', how: 'audio' });
  assert.equal(s.pair[keys[1]], undefined);
  assert.equal(s.status[keys[1]], 'dup');
  assert.equal(s.note[keys[1]], 'Same recording as 01.mp3, already on Album A track 2');
  assert.deepEqual(s.loaded, ['r1']);
});

test('moving onto a taken track swaps the two; with no old place the other goes back to Files', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-1', 'number');
  s = pairFile(s, keys[1], 'r1', '1-2', 'number');
  s = moveTo(s, keys[0], 'r1', '1-2');
  assert.equal(fileOn(s, 'r1', '1-2'), keys[0]);
  assert.deepEqual(s.pair[keys[1]], { rel: 'r1', track: '1-1', how: 'manual' });
  s = moveTo(s, keys[2], 'r1', '1-1');
  assert.equal(fileOn(s, 'r1', '1-1'), keys[2]);
  assert.equal(s.pair[keys[1]], undefined);
  assert.deepEqual(onRel(s, 'r1'), [keys[2], keys[0]]);
});

test('removing files drops the releases they empty; a release loaded from search stays', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-1', 'number');
  s = { ...s, loaded: [...s.loaded, 'r2'] };
  s = removeFiles(s, [keys[0]]);
  assert.deepEqual(s.loaded, ['r2']);
  assert.equal(s.files.length, 3);
  assert.equal(s.pair[keys[0]], undefined);
});

test('a move drops the release the file leaves empty', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-1', 'number');
  s = moveTo(s, keys[0], 'r2', '1-4');
  assert.deepEqual(s.loaded, ['r2']);
  // Back and forth, as the tag panel's "also on" does: only the one holding it stays.
  s = moveTo(s, keys[0], 'r1', '1-1', 'audio');
  assert.deepEqual(s.loaded, ['r1']);
  // A release that still holds a file stays.
  s = pairFile(s, keys[1], 'r1', '1-2', 'number');
  s = moveTo(s, keys[0], 'r2', '1-3');
  assert.deepEqual(s.loaded, ['r1', 'r2']);
});

test('dropping a release sends its files back; another version keeps the track places that exist', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r2', '1-1', 'number');
  s = pairFile(s, keys[1], 'r2', '1-4', 'number');
  s = switchVersion(s, 'r2', 'r1');
  assert.deepEqual(s.loaded, ['r1']);
  assert.equal(s.pair[keys[0]].rel, 'r1');
  assert.equal(s.pair[keys[1]], undefined, 'r1 has no track 4');
  s = dropRelease(s, 'r1');
  assert.deepEqual(s.loaded, []);
  assert.deepEqual(s.pair, {});
});

test('switching versions follows each recording, so a missing track shifts nothing', () => {
  const { s: s0, keys } = setup();
  // The other version leaves out the second song: its recordings sit one place earlier.
  const full = release('full', 'Album A', [200, 210, 220]);
  const short = release('short', 'Album A', [200, 220], {
    tracks: [full.tracks[0], { ...full.tracks[2], position: 2 }],
  });
  let s = addRelease(addRelease(s0, full), short);
  s = pairFile(s, keys[0], 'full', '1-1', 'number');
  s = pairFile(s, keys[2], 'full', '1-3', 'number');
  s = switchVersion(s, 'full', 'short');
  assert.equal(s.pair[keys[0]].track, '1-1');
  assert.equal(s.pair[keys[2]].track, '1-2', 'the third song is track 2 on this version');
  s = switchVersion(s, 'short', 'full');
  assert.equal(s.pair[keys[2]].track, '1-3');
});

test('versions with a track per file are tried first, other albums not at all', () => {
  const r = (id: string, title: string, trackCount: number) => ({
    ...release(id, title, []),
    trackCount,
  });
  const found = [
    r('vinyl', 'Album A', 19),
    r('other', 'Album B', 20),
    r('digital', 'album a ', 20),
    r('deluxe', 'Album A', 24),
  ];
  assert.deepEqual(
    releaseCandidates(found, 20).map(x => x.id),
    ['digital', 'vinyl', 'deluxe']
  );
  assert.deepEqual(
    releaseCandidates(found, 20, 1).map(x => x.id),
    ['digital']
  );
  assert.deepEqual(releaseCandidates([], 3), []);
});

test('after a write, files that already matched their release leave with the written ones', () => {
  const { s: s0, keys } = setup();
  // Every field kept as it is, so a paired file only changes where it's edited.
  let s: TmState = { ...s0, skip: [...ALL_FIELDS] };
  s = pairFile(s, keys[0], 'r1', '1-1', 'number');
  s = pairFile(s, keys[1], 'r1', '1-2', 'number');
  s = pairFile(s, keys[2], 'r2', '1-1', 'number');
  s = editField(s, [keys[0]], 'title', 'Song A (Live)');
  assert.equal(category(s, s.files[1]), 'same');
  s = afterWrite(s, [keys[0]]);
  assert.deepEqual(
    s.files.map(f => f.key),
    [keys[2], keys[3]]
  );
  assert.deepEqual(s.loaded, ['r2'], "r1 is done; r2's file wasn't part of this write");
});

test('releases with something to write come first, then up to date, then empty ones', () => {
  const { s: s0, keys } = setup();
  let s: TmState = { ...s0, skip: [...ALL_FIELDS] };
  s = addRelease(s, release('r3', 'Album C', [200]));
  s = { ...s, loaded: ['r3'] };
  s = pairFile(s, keys[0], 'r1', '1-1', 'number');
  s = pairFile(s, keys[1], 'r2', '1-1', 'number');
  // Only r2's file is edited, so only r2 has anything to write.
  s = editField(s, [keys[1]], 'title', 'Song A (Live)');
  assert.deepEqual(s.loaded, ['r3', 'r1', 'r2']);
  assert.deepEqual(releaseOrder(s), ['r2', 'r1', 'r3']);
});

test("keeping a release-wide value keeps each file's own, across the release", () => {
  const { s: s0, keys } = setup();
  const files = s0.files.map((f, i) => (i < 2 ? { ...f, cur: { album: `Old ${i}` } } : f));
  let s: TmState = { ...s0, files };
  s = pairFile(s, keys[0], 'r1', '1-1', 'number');
  s = pairFile(s, keys[1], 'r1', '1-2', 'number');
  assert.equal(newVal(s, s.files[0], 'album'), 'Album A');
  s = keepCurrent(s, [keys[0]], 'album');
  assert.equal(newVal(s, s.files[0], 'album'), 'Old 0');
  assert.equal(newVal(s, s.files[1], 'album'), 'Old 1');
  // A per-track field stays with the one file.
  s = keepCurrent(s, [keys[0]], 'title');
  assert.equal(newVal(s, s.files[1], 'title'), 'Song B');
});

test('put selected here fills the free tracks from that one on', () => {
  const { s: s0, keys } = setup();
  const s1 = pairFile(s0, keys[0], 'r1', '1-2', 'number');
  const { state, placed } = putFiles(s1, [keys[1], keys[2], keys[3]], 'r1', '1-1');
  assert.deepEqual(placed, [keys[1], keys[2]]);
  assert.equal(fileOn(state, 'r1', '1-1'), keys[1]);
  assert.equal(fileOn(state, 'r1', '1-3'), keys[2]);
  assert.equal(state.pair[keys[3]], undefined);
});

test('a value is your edit, else MusicBrainz unless the field is skipped, else the current one', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-2', 'number');
  const f = s.files[0];
  assert.equal(newVal(s, f, 'title'), 'Song B');
  assert.equal(newVal(s, f, 'track'), '2');
  s = { ...s, skip: ['title'] };
  assert.equal(baseVal(s, f, 'title'), '');
  s = editField(s, [f.key], 'title', 'Song B (Live)');
  assert.equal(newVal(s, f, 'title'), 'Song B (Live)');
  // Typing the value it would get anyway isn't an edit.
  s = editField(s, [f.key], 'title', '');
  assert.deepEqual(s.edits[f.key], {});
  s = keepCurrent({ ...s, skip: [] }, [f.key], 'track');
  assert.equal(newVal(s, f, 'track'), '');
  s = takeMusicBrainz(s, [f.key], 'track');
  assert.equal(newVal(s, f, 'track'), '2');
});

test('the review switches skip a whole set, and one unticked field leaves them on', () => {
  let s: TmState = { ...emptyState(), skip: skipFor(false, true) };
  assert.equal(moreTagsOn(s), false);
  assert.equal(idsOn(s), true);
  assert.ok(s.skip.includes('genre') && !s.skip.includes('mbReleaseId'));
  s = setSkip(s, ['genre'], false);
  assert.equal(moreTagsOn(s), true);
  s = setSkip(s, ['title', 'mbReleaseId'], true);
  assert.equal(idsOn(s), false);
  // Skipping one already skipped doesn't list it twice.
  s = setSkip(s, ['title'], true);
  assert.equal(s.skip.filter(k => k === 'title').length, 1);
  s = setSkip(s, skipFor(false, false), false);
  assert.deepEqual(s.skip, ['title']);
});

test('an album, album artist or year edit goes to every file on the release', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-1', 'number');
  s = pairFile(s, keys[1], 'r1', '1-2', 'number');
  s = editField(s, [keys[0]], 'album', 'Album A (Remaster)');
  assert.equal(newVal(s, s.files[1], 'album'), 'Album A (Remaster)');
  assert.equal(newVal(s, s.files[2], 'album'), '', 'not on the release');
  s = editField(s, [keys[0]], 'title', 'Song A (Live)');
  assert.equal(newVal(s, s.files[1], 'title'), 'Song B');
});

test('a cover goes in by the file override, else the policy', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-1', 'number');
  const none = { ...s.files[0], hasCover: false };
  const has = { ...s.files[1], hasCover: true };
  s = { ...s, files: [none, has, ...s.files.slice(2)] };
  s = pairFile(s, keys[1], 'r1', '1-2', 'number');
  assert.equal(coverNew(s, none), true);
  assert.equal(coverNew(s, has), false);
  assert.equal(coverNew({ ...s, policy: { add: true, replace: true } }, has), true);
  assert.equal(coverNew({ ...s, cover: { [none.key]: false } }, none), false);
  assert.equal(coverNew(s, s.files[2]), false, 'unmatched files get no cover');
});

test('needs a look: audio cut short, a length 10 s off, or a match by length alone', () => {
  const { s: s0, keys } = setup();
  // 195 is within the 10 s allowed.
  const decoded = [92, undefined, undefined, 195];
  const cut = { ...s0, files: s0.files.map((f, i) => ({ ...f, decoded: decoded[i] })) };
  let s = pairFile(cut, keys[0], 'r1', '1-1', 'audio');
  const short = 'AcoustID heard 1:32 of audio, but the file says 3:20.';
  s = pairFile(s, keys[1], 'r1', '1-3', 'number');
  s = pairFile(s, keys[2], 'r1', '1-2', 'length');
  const [a, b, c, d] = s.files;
  assert.equal(warnFor(s, a), short);
  assert.equal(category(s, a), 'look');
  assert.equal(included(s, a), false);
  assert.equal(warnFor(s, b), 'The file is 3:20; the track is 3:40.');
  assert.equal(warnFor(s, c), 'Paired by length alone. Play it to be sure.');
  assert.equal(warnFor(s, d), null);
  s = moveTo(s, d.key, 'r2', '1-1');
  assert.equal(warnFor(s, d), null);
  s = moveTo(s, a.key, 'r2', '1-1');
  assert.equal(warnFor(s, a), short, 'the file is cut short whatever it is paired with');
});

test('files sort into ready, needs a look, no changes and not matched, and the ones to check start unticked', () => {
  const { s: s0, keys } = setup();
  let s = pairFile(s0, keys[0], 'r1', '1-1', 'number');
  s = pairFile(s, keys[1], 'r1', '1-3', 'number');
  // A file that already has every tag and its cover.
  const done = {
    ...s.files[2],
    hasCover: true,
    cur: {
      title: 'Song B',
      artists: ['Test Artist'],
      album: 'Album A',
      albumArtists: ['Test Artist'],
      year: 2004,
      track: 2,
      disc: 1,
      // As Picard would have left it: the extra tags are there too.
      more: {
        genre: 'Baroque; Classical',
        trackTotal: '3',
        discTotal: '1',
        composer: 'Composer A; Composer B',
        isrc: 'XXA000000001',
        albumArtistSort: 'Artist, Test',
        releaseType: 'album/compilation',
        releaseStatus: 'official',
        releaseCountry: 'GB',
        mbRecordingId: 'r1-rec-2',
        mbReleaseId: 'r1',
        mbReleaseGroupId: 'group',
        mbArtistId: 'artist-1/artist-2',
        mbAlbumArtistId: 'artist-1',
      },
    },
  };
  s = { ...s, files: [s.files[0], s.files[1], done, s.files[3]] };
  s = pairFile(s, done.key, 'r1', '1-2', 'number');
  const [ready, look, same, none] = s.files;
  assert.deepEqual(
    [ready, look, same, none].map(f => category(s, f)),
    ['ready', 'look', 'same', 'none']
  );
  assert.equal(included(s, ready), true);
  assert.equal(included(s, look), false);
  assert.equal(included({ ...s, tick: { [look.key]: true } }, look), true);
  assert.equal(hasChanges(s, none), false);
  // Typing into an unmatched file makes it ready.
  s = editField(s, [none.key], 'title', 'Song Z');
  assert.equal(category(s, s.files[3]), 'ready');
});

test('only changed fields are written, numbers as numbers', () => {
  const { s: s0, keys } = setup();
  const s = pairFile(s0, keys[0], 'r1', '1-2', 'number');
  // The extra tags already match, so only the main ones are written.
  const more = {
    genre: 'Baroque; Classical',
    trackTotal: '3',
    discTotal: '1',
    composer: 'Composer A; Composer B',
    label: '',
    isrc: 'XXA000000001',
    albumArtistSort: 'Artist, Test',
    releaseType: 'album/compilation',
    releaseStatus: 'official',
    releaseCountry: 'GB',
    mbRecordingId: 'r1-rec-2',
    mbReleaseId: 'r1',
    mbReleaseGroupId: 'group',
    mbArtistId: 'artist-1/artist-2',
    mbAlbumArtistId: 'artist-1',
  };
  const f = { ...s.files[0], cur: { title: 'Song B', artists: ['test artist'], more } };
  const s1 = { ...s, files: [f, ...s.files.slice(1)] };
  assert.deepEqual(fieldsToWrite(s1, f), {
    artists: ['Test Artist'],
    album: 'Album A',
    albumArtists: ['Test Artist'],
    year: 2004,
    track: 2,
    disc: 1,
  });
});

test('the extra tags come from MusicBrainz and go to the right tag fields', () => {
  const { s: s0, keys } = setup();
  const s = pairFile(s0, keys[0], 'r1', '1-2', 'number');
  const f = s.files[0];
  assert.equal(newVal(s, f, 'genre'), 'Baroque; Classical');
  assert.equal(newVal(s, f, 'composer'), 'Composer A; Composer B');
  assert.equal(newVal(s, f, 'releaseType'), 'album/compilation');
  assert.equal(newVal(s, f, 'mbArtistId'), 'artist-1/artist-2');
  assert.equal(newVal(s, f, 'trackTotal'), '3');
  const out = fieldsToWrite(s, f);
  assert.deepEqual(out.genres, ['Baroque', 'Classical']);
  assert.deepEqual(out.composers, ['Composer A', 'Composer B']);
  assert.equal(out.trackCount, 3);
  assert.equal(out.musicBrainzTrackId, 'r1-rec-2');
  assert.equal(out.musicBrainzReleaseType, 'album/compilation');
  assert.equal(out.musicBrainzReleaseArtistId, 'artist-1');
  assert.equal('conductor' in out, false, 'no conductor on MusicBrainz and none on the file');
  // Genres can read back in another order; that isn't a change.
  const reread = { ...f, cur: { ...f.cur, more: { genre: 'classical; Baroque' } } };
  assert.equal(changed({ ...s, files: [reread, ...s.files.slice(1)] }, reread, 'genre'), false);
  // A genre edit goes to the whole release, like the album.
  let s2 = pairFile(s, keys[1], 'r1', '1-1', 'number');
  s2 = editField(s2, [keys[0]], 'genre', 'Classical');
  assert.equal(newVal(s2, s2.files[1], 'genre'), 'Classical');
});

test('a pairing says what it went by', () => {
  const t = release('r1', 'Album A', [200]).tracks[0];
  assert.equal(
    howPaired({ id: 1, disc: null, track: 5, duration: 200, recordingIds: ['r1-rec-1'] }, t),
    'audio'
  );
  assert.equal(howPaired({ id: 1, disc: null, track: 1, duration: 200 }, t), 'number');
  assert.equal(howPaired({ id: 1, disc: null, track: null, duration: 200 }, t), 'length');
});

test('tag lookups search once per folder and album tag', () => {
  const groups = albumGroups([
    file('/m/a', '1.mp3', { cur: { album: 'Album A', artists: ['Test Artist'] } }),
    file('/m/a', '2.mp3', { cur: { album: 'album a' } }),
    file('/m/b', '3.mp3', { cur: { album: 'Album A' } }),
    file('/m/b', '4.mp3', { cur: { title: 'Song A' } }),
  ]);
  assert.deepEqual(
    groups.map(g => [g.album, g.artist, g.files.length]),
    [
      ['Album A', 'Test Artist', 2],
      ['Album A', '', 1],
    ]
  );
});

test('a title search takes the closest length within 10 s, a studio album on a tie', () => {
  const hit = (type: string, duration: number | null, date = '2004'): TrackHit => ({
    recordingId: 'rec',
    title: 'Song A',
    artist: 'Test Artist',
    duration,
    disc: 1,
    position: 1,
    release: {
      id: `${type}-${duration}`,
      title: 'Album A',
      artist: 'Test Artist',
      date,
      country: '',
      format: '',
      trackCount: 10,
      label: '',
      releaseGroupId: 'g',
      type,
    },
  });
  assert.equal(
    closestHit([hit('Compilation', 201), hit('Album', 201.4), hit('Album', 230)], 200)?.release.id,
    'Album-201.4'
  );
  assert.equal(closestHit([hit('Album', 215), hit('Album', null)], 200), null);
});
