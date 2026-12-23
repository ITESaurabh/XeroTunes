// Round-trip check: writeTags puts a tag on disk, music-metadata (what the rest
// of the app reads with) gets the same values back.
// Run: node src/main/utils/test_tagWriter.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeTags } = require('./tagWriter');

// One silent MPEG-1 Layer III frame: 128 kbps, 44.1 kHz, stereo. Enough for
// taglib and music-metadata to recognise the file as an MP3.
function makeSilentMp3(filePath) {
  const frame = Buffer.alloc(417);
  frame.writeUInt32BE(0xfffb9000, 0);
  fs.writeFileSync(filePath, Buffer.concat([frame, frame, frame]));
}

// A second of silence, 8-bit mono, with no tags.
function makeSilentWav(filePath) {
  const data = Buffer.alloc(8000, 0x80);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(8000, 24);
  h.writeUInt32LE(8000, 28);
  h.writeUInt16LE(1, 32);
  h.writeUInt16LE(8, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(filePath, Buffer.concat([h, data]));
}

/** Top-level chunk ids in file order, and the INFO list's raw values. */
function riffLayout(filePath) {
  const b = fs.readFileSync(filePath);
  const order = [];
  const info = {};
  for (let p = 12; p + 8 <= b.length;) {
    const id = b.toString('latin1', p, p + 4);
    const len = b.readUInt32LE(p + 4);
    const type = id === 'LIST' ? b.toString('latin1', p + 8, p + 12) : '';
    order.push(type ? `LIST:${type}` : id);
    if (type === 'INFO') {
      for (let q = p + 12; q + 8 <= p + 8 + len;) {
        const n = b.readUInt32LE(q + 4);
        info[b.toString('latin1', q, q + 4)] = b.subarray(q + 8, q + 8 + n);
        q += 8 + n + (n & 1);
      }
    }
    p += 8 + len + (len & 1);
  }
  return { order, info, riffOk: b.readUInt32LE(4) === b.length - 8 };
}

// 1x1 red PNG.
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xt-tagwriter-'));
  const mp3 = path.join(dir, 'sample.mp3');
  const art = path.join(dir, 'cover.png');
  makeSilentMp3(mp3);
  fs.writeFileSync(art, PNG_1PX);

  const { parseFile } = await import('music-metadata');

  writeTags(mp3, {
    title: 'Test Title',
    artists: ['Alpha & Beta'],
    album: 'Test Album',
    albumArtists: ['Alpha'],
    year: 1999,
    genres: ['Shoegaze'],
    disc: 2,
    track: 7,
    comment: 'hello',
    encodedBy: 'XeroTunes',
    lyrics: '[00:07.19]first line\n[00:08.56]second line',
    artPath: art,
    trackCount: 12,
    discCount: 2,
    composers: ['Composer A'],
    conductor: 'Conductor A',
    publisher: 'Label A',
    isrc: 'XXA000000001',
    albumArtistsSort: ['Alpha'],
    musicBrainzTrackId: '00000000-0000-4000-8000-000000000011',
    musicBrainzReleaseId: '00000000-0000-4000-8000-000000000001',
    musicBrainzReleaseGroupId: '00000000-0000-4000-8000-000000000002',
    musicBrainzArtistId: '00000000-0000-4000-8000-000000000003',
    musicBrainzReleaseArtistId: '00000000-0000-4000-8000-000000000004',
    musicBrainzReleaseType: 'album',
    musicBrainzReleaseStatus: 'official',
    musicBrainzReleaseCountry: 'GB',
  });

  let common = (await parseFile(mp3)).common;
  assert.strictEqual(common.title, 'Test Title');
  assert.strictEqual(common.artist, 'Alpha & Beta');
  assert.strictEqual(common.album, 'Test Album');
  assert.strictEqual(common.albumartist, 'Alpha');
  assert.strictEqual(common.year, 1999);
  assert.deepStrictEqual(common.genre, ['Shoegaze']);
  assert.strictEqual(common.disk.no, 2);
  assert.strictEqual(common.track.no, 7);
  assert.strictEqual(common.comment[0].text, 'hello');
  // encodedBy is written per container format, so this catches a wrong frame id.
  assert.strictEqual(common.encodedby, 'XeroTunes');
  assert.strictEqual(common.picture.length, 1);
  // Lyric Studio's embed target. The timestamps have to survive verbatim, since
  // that text is what the player parses back as synced lyrics.
  const embedded = Array.isArray(common.lyrics)
    ? common.lyrics.map(l => (typeof l === 'string' ? l : l.text)).join('\n')
    : common.lyrics;
  assert.strictEqual(embedded, '[00:07.19]first line\n[00:08.56]second line');
  // Tag Manager's extra MusicBrainz tags. Each has to read back as written, or the
  // file would show the same change as still to write after every write.
  assert.strictEqual(common.track.of, 12);
  assert.strictEqual(common.disk.of, 2);
  assert.deepStrictEqual(common.composer, ['Composer A']);
  assert.deepStrictEqual(common.conductor, ['Conductor A']);
  assert.deepStrictEqual(common.label, ['Label A']);
  assert.deepStrictEqual(common.isrc, ['XXA000000001']);
  assert.strictEqual(common.albumartistsort, 'Alpha');
  assert.strictEqual(common.musicbrainz_recordingid, '00000000-0000-4000-8000-000000000011');
  assert.strictEqual(common.musicbrainz_albumid, '00000000-0000-4000-8000-000000000001');
  assert.strictEqual(common.musicbrainz_releasegroupid, '00000000-0000-4000-8000-000000000002');
  assert.deepStrictEqual(common.musicbrainz_artistid, ['00000000-0000-4000-8000-000000000003']);
  assert.deepStrictEqual(common.musicbrainz_albumartistid, [
    '00000000-0000-4000-8000-000000000004',
  ]);
  assert.deepStrictEqual(common.releasetype, ['album']);
  assert.strictEqual(common.releasestatus, 'official');
  assert.strictEqual(common.releasecountry, 'GB');

  // A second write must leave untouched fields alone; that is what makes an
  // album-wide edit safe to apply over per-track values.
  writeTags(mp3, { album: 'Renamed Album', artPath: null });
  common = (await parseFile(mp3)).common;
  assert.strictEqual(common.album, 'Renamed Album');
  assert.strictEqual(common.title, 'Test Title');
  assert.strictEqual(common.track.no, 7);
  assert.strictEqual(common.encodedby, 'XeroTunes');
  assert.ok(!common.picture || common.picture.length === 0, 'art should be stripped');

  // Windows reads album art out of ID3v2.3 only; taglib defaults a new tag to 2.4.
  const fresh = await parseFile(mp3);
  assert.ok(
    fresh.format.tagTypes.includes('ID3v2.3'),
    `expected ID3v2.3, got ${fresh.format.tagTypes}`
  );

  // A file arriving as 2.4 has to come out as 2.3 with every frame intact. This
  // is the case that catches Id3v2Settings.forceDefaultVersion silently dropping
  // APIC and everything after it.
  const { File: TagFile, Picture, PictureType, TagTypes } = require('node-taglib-sharp');
  const legacy = path.join(dir, 'v24.mp3');
  makeSilentMp3(legacy);
  const seed = TagFile.createFromPath(legacy);
  seed.tag.title = 'From 2.4';
  const seedPic = Picture.fromPath(art);
  seedPic.type = PictureType.FrontCover;
  seed.tag.pictures = [seedPic];
  seed.getTag(TagTypes.Id3v2, false).version = 4;
  seed.save();
  seed.dispose();

  const seeded = await parseFile(legacy);
  assert.ok(seeded.format.tagTypes.includes('ID3v2.4'), 'fixture should start out as 2.4');
  assert.strictEqual(seeded.common.picture.length, 1);

  writeTags(legacy, { comment: 'touched' });
  const converted = await parseFile(legacy);
  assert.ok(
    converted.format.tagTypes.includes('ID3v2.3'),
    `expected ID3v2.3 after conversion, got ${converted.format.tagTypes}`
  );
  assert.strictEqual(converted.common.title, 'From 2.4');
  assert.strictEqual(converted.common.picture.length, 1, 'art must survive the downgrade');

  // ID3v2.3 has no UTF-8: taglib has to fall back to UTF-16 rather than write a
  // frame nothing else can decode. Asserts the round trip, not the encoding byte.
  const CJK = 'Alpha, Beta, 測試歌手';
  writeTags(legacy, { title: CJK, artists: [CJK], comment: CJK });
  const unicode = await parseFile(legacy);
  assert.strictEqual(unicode.common.title, CJK);
  assert.strictEqual(unicode.common.artist, CJK);
  assert.strictEqual(unicode.common.comment[0].text, CJK);
  assert.ok(unicode.format.tagTypes.includes('ID3v2.3'), 'unicode must not force a version bump');

  // A PNG behind a .jpg name: the embedded MIME has to describe the bytes, or
  // strict readers show no art.
  const liar = path.join(dir, 'actually-a-png.jpg');
  fs.writeFileSync(liar, PNG_1PX);
  writeTags(legacy, { artPath: liar });
  const sniffed = await parseFile(legacy);
  assert.strictEqual(sniffed.common.picture[0].format, 'image/png');

  // A web page saved as a cover: the write fails and the file keeps its tags and cover.
  const page = path.join(dir, 'cover-page.jpg');
  fs.writeFileSync(page, '<!DOCTYPE html><html><body>Gone</body></html>');
  assert.throws(() => writeTags(legacy, { comment: 'junk', artPath: page }), /isn't a JPEG/);
  const kept = await parseFile(legacy);
  assert.strictEqual(kept.common.picture.length, 1);
  assert.strictEqual(kept.common.picture[0].format, 'image/png');
  assert.strictEqual(kept.common.comment[0].text, CJK, 'nothing else is written either');

  // WAV: Windows Explorer reads only the RIFF INFO list, only after the audio, in
  // its code page with a closing NUL, and album and track from IPRD and ITRK.
  const wav = path.join(dir, 'sample.wav');
  makeSilentWav(wav);
  writeTags(wav, {
    title: 'Song’s Theme',
    artists: ['Test Artist'],
    album: 'Album A',
    track: 3,
    year: 2026,
  });
  let riff = riffLayout(wav);
  assert.ok(riff.riffOk, 'RIFF size must match the file');
  assert.ok(
    riff.order.indexOf('LIST:INFO') > riff.order.indexOf('data'),
    `INFO after the audio, got ${riff.order}`
  );
  // 0x92 is Windows-1252's right single quote.
  assert.deepStrictEqual(
    [...riff.info.INAM],
    [...Buffer.from('Song\x92s Theme\0', 'latin1')],
    'INAM in Windows-1252 with a closing NUL'
  );
  assert.strictEqual(riff.info.IPRD.toString('latin1'), 'Album A\0');
  assert.strictEqual(riff.info.ITRK.toString('latin1'), '3\0');
  assert.strictEqual(riff.info.IART.toString('latin1'), 'Test Artist\0');
  common = (await parseFile(wav)).common;
  assert.strictEqual(common.title, 'Song’s Theme', 'the ID3 tag keeps the real text');
  assert.strictEqual(common.track.no, 3);

  // A stale ID3 chunk from an older write, after the audio: the next write drops it.
  fs.appendFileSync(
    wav,
    Buffer.concat([Buffer.from('id3 '), Buffer.from([4, 0, 0, 0]), Buffer.from('ID3\0')])
  );
  const grown = fs.readFileSync(wav);
  grown.writeUInt32LE(grown.length - 8, 4);
  fs.writeFileSync(wav, grown);
  writeTags(wav, { album: 'Album B' });
  riff = riffLayout(wav);
  assert.strictEqual(riff.order.filter(id => id === 'id3 ').length, 1, `${riff.order}`);
  assert.strictEqual(riff.info.IPRD.toString('latin1'), 'Album B\0');
  assert.strictEqual(
    riff.info.INAM.toString('latin1'),
    'Song\x92s Theme\0',
    'untouched fields stay'
  );
  assert.ok(riff.riffOk);
  assert.strictEqual((await parseFile(wav)).common.album, 'Album B');

  // A 2.4 tag with an empty TDRC frame used to fail the save with "reading 'substring'".
  const emptyDate = path.join(dir, 'empty-date.mp3');
  makeSilentMp3(emptyDate);
  const tdrc = Buffer.from([...Buffer.from('TDRC'), 0, 0, 0, 1, 0, 0, 0]);
  const id3 = Buffer.from([...Buffer.from('ID3'), 4, 0, 0, 0, 0, 0, tdrc.length]);
  fs.writeFileSync(emptyDate, Buffer.concat([id3, tdrc, fs.readFileSync(emptyDate)]));
  writeTags(emptyDate, { albumArtists: ['Test Artist'] });
  assert.deepStrictEqual((await parseFile(emptyDate)).common.albumartist, 'Test Artist');

  fs.rmSync(dir, { recursive: true, force: true });
  console.log('tagWriter: all assertions passed');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
