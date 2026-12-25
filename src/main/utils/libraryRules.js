// Rules that decide what the library contains: how an artist tag splits into
// artists, whether a file still belongs to a music folder, and which folders can
// be read. Plain JS with no deps so the scan worker, the main process and
// test_libraryRules.js can all load it.
const fs = require('fs');
const path = require('path');

const SUPPORTED_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.opus', '.aac', '.flac', '.webm', '.m4a'];

let multiArtistSeparators = [',', '&'];
let multiArtistExceptions = ['AC/DC', '+/-'];

function applyLibrarySettings(librarySettings) {
  if (!librarySettings) return;
  if (Array.isArray(librarySettings.multiArtistSeparators)) {
    multiArtistSeparators = librarySettings.multiArtistSeparators;
  }
  if (Array.isArray(librarySettings.multiArtistExceptions)) {
    multiArtistExceptions = librarySettings.multiArtistExceptions;
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeArtistName(raw) {
  if (!raw) return '';

  if (typeof raw === 'object') {
    if (typeof raw.name === 'string' && raw.name.trim()) {
      return raw.name.trim().replace(/\s+/g, ' ');
    }
    if (typeof raw.artist === 'string' && raw.artist.trim()) {
      return raw.artist.trim().replace(/\s+/g, ' ');
    }
    return String(raw).trim().replace(/\s+/g, ' ');
  }

  return String(raw).trim().replace(/\s+/g, ' ');
}

function isException(name) {
  return multiArtistExceptions.some(exc => exc.toLowerCase() === name.toLowerCase());
}

function splitArtists(rawArtist) {
  const artistList = [];

  if (!rawArtist) return artistList;

  if (Array.isArray(rawArtist)) {
    rawArtist.forEach(item => {
      const normalized = normalizeArtistName(item);
      if (normalized) artistList.push(normalized);
    });
  } else {
    artistList.push(normalizeArtistName(rawArtist));
  }

  const result = [];

  artistList.forEach(raw => {
    const normalized = normalizeArtistName(raw);
    if (!normalized) return;

    // Separators come from user-edited settings; a blank one would compile to a
    // regex that matches between every character and shred the name.
    const separators = multiArtistSeparators.filter(Boolean);
    if (isException(normalized) || !separators.length) {
      result.push(normalized);
      return;
    }

    const sepPattern = separators.map(escapeRegex).join('|');
    normalized.split(new RegExp(`\\s*(?:${sepPattern})\\s*`, 'g')).forEach(piece => {
      const p = normalizeArtistName(piece);
      if (p) result.push(p);
    });
  });

  return [...new Set(result.filter(Boolean))];
}

function comparablePath(p) {
  const trimmed = p.replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? trimmed.toLowerCase() : trimmed;
}

/**
 * Library folders are allowed to nest, so removing one root must not orphan a
 * file a broader root still covers. Matching is string-based rather than SQL
 * LIKE: folder names routinely contain `_` and `%`, which LIKE reads as
 * wildcards and would spare rows that should go.
 */
function isUnderAnyRoot(uri, roots) {
  const target = comparablePath(uri);
  return roots.some(root => {
    const base = comparablePath(root);
    return target === base || target.startsWith(base + path.sep);
  });
}

// Only the top folder's readdir throws, which readFolders reads as offline. An
// unreadable child (dangling junction, System Volume Information) is skipped,
// so its tracks drop instead of the whole folder going offline.
function getAllSupportedFiles(dir, supportedFileTypes) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const filePath = path.join(dir, file);
    try {
      if (fs.statSync(filePath).isDirectory()) {
        results = results.concat(getAllSupportedFiles(filePath, supportedFileTypes));
      } else if (supportedFileTypes.includes(path.extname(filePath).toLowerCase())) {
        results.push(filePath);
      }
    } catch (err) {
      console.warn('[scan] Skipped unreadable path:', filePath, err?.message || err);
    }
  }
  return results;
}

// An unreadable folder is an unplugged drive or dead share, not deleted music,
// so the scans keep its tracks. A readable empty folder had its music deleted.
// ponytail: an unmounted Linux fstab mount point (/mnt/nas) reads as an empty
// folder, so a scan drops its tracks; check /proc/self/mounts if that bites.
function readFolders(folders, supportedFileTypes) {
  const online = new Map();
  const offline = [];
  for (const folder of folders) {
    try {
      online.set(folder.Uri, getAllSupportedFiles(folder.Uri, supportedFileTypes));
    } catch (err) {
      console.warn('[scan] Folder unavailable:', folder.Uri, err?.message || err);
      offline.push(folder.Uri);
    }
  }
  return { online, offline };
}

/** Whole milliseconds, so a stored value compares equal. */
function fileMtime(filePath) {
  try {
    return Math.trunc(fs.statSync(filePath).mtimeMs);
  } catch {
    return null;
  }
}

// A row from before FileMtime existed is re-read only if its file changed after it was added.
// ponytail: a tagger set to keep the modified date hides its edit; Full Rescan still reads it.
function changedOnDisk(tracks, mtimeOf) {
  const reread = [];
  const stamp = [];
  for (const track of tracks) {
    const mtime = mtimeOf(track.Uri);
    if (mtime == null || mtime === track.FileMtime) continue;
    if (track.FileMtime != null || (track.DateAdded != null && mtime > track.DateAdded)) {
      reread.push(track);
    } else {
      stamp.push({ id: track.Id, mtime });
    }
  }
  return { reread, stamp };
}

module.exports = {
  SUPPORTED_EXTENSIONS,
  applyLibrarySettings,
  splitArtists,
  isUnderAnyRoot,
  readFolders,
  fileMtime,
  changedOnDisk,
};
