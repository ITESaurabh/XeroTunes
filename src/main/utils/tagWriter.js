// Writes tags back to audio files. music-metadata, used for every read in the
// app, is read-only, so this is the one place that mutates files on disk.
// Plain JS so the main process and test_tagWriter.js can both load it.
//
// `undefined` on a field means "leave it alone", so an album-wide edit only
// touches the fields the user actually changed.
const fs = require('fs');
const {
  ByteVector,
  File: TagFile,
  Id3v2FrameClassType,
  Id3v2FrameIdentifiers,
  Picture,
  PictureType,
  StringType,
  TagTypes,
} = require('node-taglib-sharp');

// Windows Explorer and Windows Media Player read album art out of ID3v2.3 and
// come up empty on 2.4, which taglib writes for a new tag. Everything else reads
// either, so 2.3 is the compatible choice.
//
// Must be set per file, on the tag, right before saving. Id3v2Settings.forceDefaultVersion
// looks like the switch for this and is not: it also applies to *parsing*, so an
// existing 2.4 tag gets misread and every frame from the mismatch on, APIC
// included, is silently dropped.
//
// taglib's 2.4 to 2.3 conversion reads TDRC's first value without checking it exists,
// and some taggers write TDRC with no text, so empty ones are removed first.
function renderAsId3v23(file) {
  if (file.tagTypes & TagTypes.Id3v2) {
    const tag = file.getTag(TagTypes.Id3v2, false);
    const dates = tag.getFramesByIdentifier(
      Id3v2FrameClassType.TextInformationFrame,
      Id3v2FrameIdentifiers.TDRC
    );
    for (const frame of dates) if (!frame.text.length) tag.removeFrame(frame);
    tag.version = 3;
  }
}

// Picture.fromPath takes the MIME type from the file *name*, so a .jpg that is
// really a PNG travels with a MIME that contradicts its bytes: readers that
// trust the label (Windows) show nothing, readers that sniff (VLC) look fine.
function sniffImageMime(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif';
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp';
  // RIFF....WEBP
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) {
    return 'image/webp';
  }
  return null;
}

// taglib-sharp's cross-format Tag has no encoder property, so this reaches into
// whichever container tag the file actually carries. The keys match what
// music-metadata reads back as `common.encodedby`.
function writeEncodedBy(file, value) {
  const types = file.tagTypes;
  if (types & TagTypes.Id3v2) {
    file.getTag(TagTypes.Id3v2, false).setTextFrame(Id3v2FrameIdentifiers.TENC, value);
  }
  if (types & TagTypes.Xiph) {
    const xiph = file.getTag(TagTypes.Xiph, false);
    if (value) xiph.setFieldAsStrings('ENCODEDBY', value);
    else xiph.removeField('ENCODEDBY');
  }
  if (types & TagTypes.Apple) {
    file
      .getTag(TagTypes.Apple, false)
      .setQuickTimeString(ByteVector.fromString('©too', StringType.Latin1), value);
  }
}

// Windows-1252 differs from Latin-1 only in 0x80-0x9F, where it keeps the
// typographic quotes, dashes and the euro sign. Node's TextDecoder treats
// windows-1252 as Latin-1, so the 32 characters are spelt out, byte 0x80 first.
const CP1252_HIGH = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const CP1252 = new Map([...CP1252_HIGH].map((ch, i) => [ch.codePointAt(0), 0x80 + i]));

// ponytail: a character outside Windows-1252 (CJK, say) becomes '?' in INFO, since
// Explorer decodes it with the system code page. The ID3 tag keeps the real text.
function infoText(text) {
  const bytes = [...text].map(ch => {
    const c = ch.codePointAt(0);
    return c < 0x80 || (c >= 0xa0 && c <= 0xff) ? c : (CP1252.get(c) ?? 0x3f);
  });
  bytes.push(0);
  return ByteVector.fromByteArray(Uint8Array.from(bytes));
}

// Explorer reads a WAV's tags from RIFF INFO only, from these keys, in the system code
// page with a closing NUL. taglib puts album and track in DIRC and IPRT, in UTF-8 with no
// NUL, so Explorer showed the old album and clipped titles.
function mirrorInfoForWindows(file) {
  const info = file.getTag(TagTypes.RiffInfo, true);
  const t = file.tag;
  const set = (id, text) => info.setValues(id, text ? [infoText(text)] : undefined);
  set('INAM', t.title);
  set('IART', t.performers.join('; '));
  set('IPRD', t.album);
  set('ITRK', t.track ? String(t.track) : '');
  set('ICRD', t.year ? String(t.year) : '');
  set('IGNR', t.genres.join('; '));
}

const TAG_CHUNKS = new Set(['id3 ', 'ID3 ', 'ID32', 'IDVX', 'LIST:INFO', 'LIST:MID ']);

/** A WAV's top-level chunks; null for anything this shouldn't rearrange. */
function riffChunks(fd, size) {
  const h = Buffer.alloc(12);
  fs.readSync(fd, h, 0, 12, 0);
  if (h.toString('latin1', 0, 4) !== 'RIFF' || h.toString('latin1', 8, 12) !== 'WAVE') return null;
  const chunks = [];
  for (let pos = 12; pos + 8 <= size;) {
    fs.readSync(fd, h, 0, 12, pos);
    const len = h.readUInt32LE(4);
    const id = h.toString('latin1', 0, 4);
    let total = 8 + len + (len & 1);
    let missingPad = false;
    if (pos + total > size) {
      // Some writers leave off the last chunk's pad byte; anything shorter is damaged.
      if (pos + 8 + len !== size) return null;
      total = size - pos;
      missingPad = (len & 1) === 1;
    }
    const kind = id === 'LIST' ? `LIST:${h.toString('latin1', 8, 12)}` : id;
    chunks.push({ kind, start: pos, total, missingPad });
    pos += total;
  }
  return chunks;
}

// Explorer reads INFO only when it comes after the audio, and taglib writes new
// tags in front of it. Tags taglib didn't track (it edits the first chunk of each
// kind) are stale copies from older writes, so they go. The reordered file is
// built beside the original and swapped in whole: a crash part way can't cost audio.
function placeTagsAfterAudio(filePath) {
  let plan;
  const fd = fs.openSync(filePath, 'r');
  try {
    const chunks = riffChunks(fd, fs.fstatSync(fd).size);
    if (!chunks || !chunks.some(c => c.kind === 'data')) return;
    const seen = new Set();
    const tags = [];
    const rest = [];
    let afterTag = false;
    for (const c of chunks) {
      if (TAG_CHUNKS.has(c.kind)) {
        if (!seen.has(c.kind)) tags.push(c);
        seen.add(c.kind);
        afterTag = true;
      } else if (c.kind === 'JUNK' && afterTag) {
        // taglib's padding after its tags; it adds fresh padding on the next save.
      } else {
        rest.push(c);
        afterTag = false;
      }
    }
    const next = [...rest, ...tags];
    if (next.length === chunks.length && next.every((c, i) => c === chunks[i])) return;
    plan = next;
  } finally {
    fs.closeSync(fd);
  }

  const tmp = `${filePath}.xt-tmp`;
  const src = fs.openSync(filePath, 'r');
  const dst = fs.openSync(tmp, 'w');
  try {
    const head = Buffer.alloc(12);
    fs.readSync(src, head, 0, 12, 0);
    const body = plan.reduce((n, c) => n + c.total + (c.missingPad ? 1 : 0), 0);
    head.writeUInt32LE(4 + body, 4);
    fs.writeSync(dst, head);
    const buf = Buffer.alloc(1 << 20);
    for (const c of plan) {
      for (let off = 0; off < c.total;) {
        const n = fs.readSync(src, buf, 0, Math.min(buf.length, c.total - off), c.start + off);
        if (!n) throw new Error(`Short read in ${filePath}`);
        fs.writeSync(dst, buf, 0, n);
        off += n;
      }
      if (c.missingPad) fs.writeSync(dst, Buffer.alloc(1));
    }
  } catch (err) {
    fs.closeSync(src);
    fs.closeSync(dst);
    fs.rmSync(tmp, { force: true });
    throw err;
  }
  fs.closeSync(src);
  fs.closeSync(dst);
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    // Locked, by a player most likely. The tags are written, just not where
    // Explorer looks; the next write tries again.
    fs.rmSync(tmp, { force: true });
  }
}

const MUSICBRAINZ_FIELDS = [
  'musicBrainzTrackId',
  'musicBrainzReleaseId',
  'musicBrainzReleaseGroupId',
  'musicBrainzArtistId',
  'musicBrainzReleaseArtistId',
  'musicBrainzReleaseType',
  'musicBrainzReleaseStatus',
  'musicBrainzReleaseCountry',
];

function writeTags(filePath, fields) {
  const file = TagFile.createFromPath(filePath);
  const riff = (file.tag.supportedTagTypes & TagTypes.RiffInfo) !== 0;
  try {
    const tag = file.tag;
    if (fields.title !== undefined) tag.title = fields.title;
    if (fields.artists !== undefined) tag.performers = fields.artists;
    if (fields.album !== undefined) tag.album = fields.album;
    if (fields.albumArtists !== undefined) tag.albumArtists = fields.albumArtists;
    if (fields.genres !== undefined) tag.genres = fields.genres;
    if (fields.comment !== undefined) tag.comment = fields.comment;
    // Cross-format: USLT on ID3v2, LYRICS on Xiph, ©lyr on Apple. Lyric Studio
    // writes LRC text here verbatim, and the reader treats a timestamped USLT as
    // synced, so the timings survive the round trip.
    //
    // ponytail: SYLT is the correct ID3v2 frame for synced lyrics and some
    // hardware players read only that. Move to Id3v2SynchronizedLyricsFrame if
    // anyone reports a player ignoring the embedded timings.
    if (fields.lyrics !== undefined) tag.lyrics = fields.lyrics;
    // 0 is taglib's "unset" for the numeric fields.
    if (fields.year !== undefined) tag.year = fields.year || 0;
    if (fields.disc !== undefined) tag.disc = fields.disc || 0;
    if (fields.track !== undefined) tag.track = fields.track || 0;
    if (fields.trackCount !== undefined) tag.trackCount = fields.trackCount || 0;
    if (fields.discCount !== undefined) tag.discCount = fields.discCount || 0;
    if (fields.composers !== undefined) tag.composers = fields.composers;
    if (fields.conductor !== undefined) tag.conductor = fields.conductor;
    if (fields.publisher !== undefined) tag.publisher = fields.publisher;
    if (fields.isrc !== undefined) tag.isrc = fields.isrc;
    if (fields.albumArtistsSort !== undefined) tag.albumArtistsSort = fields.albumArtistsSort;
    // MusicBrainz's identifiers and release details, in the frames Picard writes them to.
    for (const key of MUSICBRAINZ_FIELDS) {
      if (fields[key] !== undefined) tag[key] = fields[key];
    }

    if (fields.artPath !== undefined) {
      if (fields.artPath === null) {
        tag.pictures = [];
      } else {
        const picture = Picture.fromPath(fields.artPath);
        const mime = sniffImageMime(picture.data.toByteArray());
        // Before the save, so a web page from a lookup never replaces the file's cover.
        if (!mime) throw new Error("The cover isn't a JPEG, PNG, GIF, BMP or WebP image");
        picture.type = PictureType.FrontCover;
        // fromPath uses the file name, which for a copied cover is a temp path.
        picture.description = 'Cover';
        picture.mimeType = mime;
        tag.pictures = [picture];
      }
    }

    // Last, so a file that carried no tag at all now has one for the encoder
    // frame to hang off.
    if (fields.encodedBy !== undefined) writeEncodedBy(file, fields.encodedBy);

    if (riff) mirrorInfoForWindows(file);
    renderAsId3v23(file);
    file.save();
  } finally {
    file.dispose();
  }
  if (riff) placeTagsAfterAudio(filePath);
}

module.exports = { writeTags };
