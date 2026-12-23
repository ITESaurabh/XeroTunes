/**
 * MusicBrainz, Cover Art Archive and AcoustID request and response rules, free of
 * Electron so tagLookup.check.ts can load them.
 * https://musicbrainz.org/doc/MusicBrainz_API and https://acoustid.org/webservice
 */

export type LookupStatus = 'ok' | 'off' | 'offline' | 'busy' | 'not-found' | 'no-key' | 'error';

export interface ReleaseSummary {
  id: string;
  title: string;
  artist: string;
  /** "2004", "2004-05" or "2004-05-17"; '' when unknown. */
  date: string;
  country: string;
  /** "CD", "2×CD", "CD + DVD", "Digital Media". */
  format: string;
  trackCount: number;
  label: string;
  /** How many of the files AcoustID heard on this release. Only from identifying. */
  heard?: number;
}

export interface ReleaseTrack {
  recordingId: string;
  disc: number;
  /** Position on its disc, from 1. */
  position: number;
  title: string;
  artist: string;
  /** Seconds; null when MusicBrainz has no length. */
  duration: number | null;
  artistIds: string[];
  isrcs: string[];
  /** From the work the recording performs. */
  composers: string[];
  conductors: string[];
  /** Tracks on this track's disc. */
  discTrackCount: number;
}

export interface Release extends ReleaseSummary {
  releaseGroupId: string;
  albumArtist: string;
  albumArtistIds: string[];
  /** "Bach, Johann Sebastian": the credit in sort-name form. */
  albumArtistSort: string;
  year: number | null;
  /** "Official", "Promotion", ''. */
  status: string;
  /** Primary and secondary release group types: "Album", "Album/Compilation". */
  type: string;
  /** The most-voted genres, the release's own or else its release group's. */
  genres: string[];
  discCount: number;
  hasFrontCover: boolean;
  tracks: ReleaseTrack[];
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.map(obj) : []);
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

const MB = 'https://musicbrainz.org/ws/2';

// Lowercased so a title like "Rock AND Roll" can't turn into a Lucene operator.
const luceneTerms = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/([+\-!(){}[\]^"~*?:\\/&|])/g, '\\$1');

/** Loose terms, not a phrase, so a typo in one word still finds the release. */
export function releaseSearchUrl(artist: string, album: string): string | null {
  const parts: string[] = [];
  if (album.trim()) parts.push(`release:(${luceneTerms(album)})`);
  if (artist.trim()) parts.push(`artist:(${luceneTerms(artist)})`);
  if (!parts.length) return null;
  const params = new URLSearchParams({ query: parts.join(' AND '), limit: '15', fmt: 'json' });
  return `${MB}/release?${params}`;
}

/** What a person types in Tag Manager's search box: MusicBrainz's own query syntax still works. */
export function releaseQueryUrl(query: string): string | null {
  if (!query.trim()) return null;
  const params = new URLSearchParams({ query: query.trim(), limit: '15', fmt: 'json' });
  return `${MB}/release?${params}`;
}

/** Every release in a release group: the other versions of an album. */
export function versionsUrl(releaseGroupId: string): string {
  const params = new URLSearchParams({
    'release-group': releaseGroupId,
    inc: 'media+artist-credits+labels',
    limit: '50',
    fmt: 'json',
  });
  return `${MB}/release?${params}`;
}

export function recordingSearchUrl(title: string, artist: string): string | null {
  const parts: string[] = [];
  if (title.trim()) parts.push(`recording:(${luceneTerms(title)})`);
  if (artist.trim()) parts.push(`artist:(${luceneTerms(artist)})`);
  if (!parts.length) return null;
  const params = new URLSearchParams({ query: parts.join(' AND '), limit: '25', fmt: 'json' });
  return `${MB}/recording?${params}`;
}

const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const isMbid = (id: unknown): id is string => typeof id === 'string' && MBID.test(id);

/**
 * Genres, ISRCs and the relationships that name a recording's conductor and its
 * work's composer ride along, so a release is still one request.
 */
export function releaseUrl(id: string): string {
  const inc = [
    'recordings',
    'artist-credits',
    'labels',
    'release-groups',
    'genres',
    'isrcs',
    'recording-level-rels',
    'work-rels',
    'work-level-rels',
    'artist-rels',
  ].join('+');
  return `${MB}/release/${id}?inc=${inc}&fmt=json`;
}

/** 1200 px: the originals can be 10 MB scans. The release group's cover stands in for a release with none. */
export function coverUrls(releaseId: string, releaseGroupId: string): string[] {
  return [
    `https://coverartarchive.org/release/${releaseId}/front-1200`,
    ...(releaseGroupId
      ? [`https://coverartarchive.org/release-group/${releaseGroupId}/front-1200`]
      : []),
  ];
}

/** MusicBrainz credits carry their own join phrases ("A feat. B"); AcoustID's do too. */
export function creditText(credits: unknown): string {
  return list(credits)
    .map(c => (text(c.name) || text(obj(c.artist).name)) + text(c.joinphrase))
    .join('')
    .trim();
}

function formatText(media: Json[]): string {
  const counts = new Map<string, number>();
  for (const m of media) {
    const f = text(m.format) || 'Unknown';
    counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  return [...counts].map(([f, n]) => (n > 1 ? `${n}×${f}` : f)).join(' + ');
}

function summary(r: Json): ReleaseSummary {
  const media = list(r.media);
  return {
    id: text(r.id),
    title: text(r.title),
    artist: creditText(r['artist-credit']),
    date: text(r.date),
    country: text(r.country),
    format: formatText(media),
    trackCount:
      num(r['track-count']) ?? media.reduce((n, m) => n + (num(m['track-count']) ?? 0), 0),
    label: text(obj(list(r['label-info'])[0]?.label).name),
  };
}

export function readReleaseSearch(body: unknown): ReleaseSummary[] {
  return list(obj(body).releases)
    .filter(r => isMbid(r.id))
    .map(summary);
}

const creditIds = (credits: unknown) =>
  list(credits)
    .map(c => text(obj(c.artist).id))
    .filter(isMbid);

const creditSort = (credits: unknown) =>
  list(credits)
    .map(c => (text(obj(c.artist)['sort-name']) || text(c.name)) + text(c.joinphrase))
    .join('')
    .trim();

/** Artists a list of relationships names for one role, without repeats. */
const related = (relations: unknown, type: string) => [
  ...new Set(
    list(relations)
      .filter(x => text(x.type) === type && text(x['target-type']) === 'artist')
      .map(x => text(obj(x.artist).name))
      .filter(Boolean)
  ),
];

/**
 * Genres with at least half the top one's votes, at most three, so a single
 * stray vote doesn't land in the tag. MusicBrainz names them in lower case.
 */
function genreNames(genres: unknown): string[] {
  const voted = list(genres)
    .map(g => ({ name: text(g.name), count: num(g.count) ?? 0 }))
    .filter(g => g.name)
    .sort((a, b) => b.count - a.count);
  const top = voted[0]?.count ?? 0;
  return voted
    .filter(g => g.count * 2 >= top)
    .slice(0, 3)
    .map(g => g.name.charAt(0).toUpperCase() + g.name.slice(1));
}

export function readRelease(body: unknown): Release | null {
  const r = obj(body);
  if (!isMbid(r.id)) return null;
  const media = list(r.media);
  const group = obj(r['release-group']);
  const tracks: ReleaseTrack[] = [];
  for (const m of media) {
    const onDisc = list(m.tracks);
    for (const t of onDisc) {
      const recording = obj(t.recording);
      const ms = num(t.length) ?? num(recording.length);
      const credits = list(t['artist-credit']).length ? t['artist-credit'] : r['artist-credit'];
      const works = list(recording.relations).filter(
        x => text(x.type) === 'performance' && text(x['target-type']) === 'work'
      );
      tracks.push({
        recordingId: text(recording.id),
        disc: num(m.position) ?? 1,
        position: num(t.position) ?? tracks.length + 1,
        title: text(t.title) || text(recording.title),
        artist: creditText(credits),
        duration: ms != null ? ms / 1000 : null,
        artistIds: creditIds(credits),
        isrcs: (Array.isArray(recording.isrcs) ? recording.isrcs : []).filter(
          (v): v is string => typeof v === 'string'
        ),
        composers: [...new Set(works.flatMap(x => related(obj(x.work).relations, 'composer')))],
        conductors: related(recording.relations, 'conductor'),
        discTrackCount: num(m['track-count']) ?? onDisc.length,
      });
    }
  }
  const date = text(r.date);
  const secondary = Array.isArray(group['secondary-types']) ? group['secondary-types'] : [];
  const own = genreNames(r.genres);
  return {
    ...summary(r),
    trackCount: tracks.length,
    releaseGroupId: text(group.id),
    albumArtist: creditText(r['artist-credit']),
    albumArtistIds: creditIds(r['artist-credit']),
    albumArtistSort: creditSort(r['artist-credit']),
    year: Number(date.slice(0, 4)) || null,
    status: text(r.status),
    type: [text(group['primary-type']), ...secondary.map(String)].filter(Boolean).join('/'),
    genres: own.length ? own : genreNames(group.genres),
    discCount: media.length,
    hasFrontCover: obj(r['cover-art-archive']).front === true,
    tracks,
  };
}

/** One recording on one release, from a recording search. */
export interface TrackHit {
  recordingId: string;
  title: string;
  artist: string;
  /** Seconds; null when MusicBrainz has no length. */
  duration: number | null;
  disc: number;
  position: number;
  release: ReleaseSummary & { releaseGroupId: string; type: string };
}

/**
 * A recording search lists each recording's releases with only the matched
 * track inside `media[].track`, and leaves out a release's artist when it is
 * the recording's.
 */
export function readRecordingSearch(body: unknown): TrackHit[] {
  const hits: TrackHit[] = [];
  for (const rec of list(obj(body).recordings)) {
    if (!isMbid(rec.id)) continue;
    const artist = creditText(rec['artist-credit']);
    for (const r of list(rec.releases)) {
      if (!isMbid(r.id)) continue;
      const group = obj(r['release-group']);
      const secondary = Array.isArray(group['secondary-types']) ? group['secondary-types'] : [];
      const media = list(r.media);
      const formats = media.map(m => text(m.format)).filter(Boolean);
      for (const m of media) {
        for (const t of list(m.track)) {
          const ms = num(t.length) ?? num(rec.length);
          hits.push({
            recordingId: text(rec.id),
            title: text(t.title) || text(rec.title),
            artist,
            duration: ms != null ? ms / 1000 : null,
            disc: num(m.position) ?? 1,
            position: Number.parseInt(text(t.number), 10) || (num(m['track-offset']) ?? 0) + 1,
            release: {
              ...summary(r),
              artist: creditText(r['artist-credit']) || artist,
              format: formats.length ? formatText(media) : '',
              releaseGroupId: text(group.id),
              type: secondary.length ? String(secondary[0]) : text(group['primary-type']),
            },
          });
        }
      }
    }
  }
  return hits;
}

export interface LocalTrack {
  id: number;
  disc: number | null;
  track: number | null;
  /** Seconds. */
  duration: number | null;
  /** Recordings AcoustID heard in this file, when it was identified by sound. */
  recordingIds?: string[];
}

// Masters of one recording differ by a few seconds of silence; past this the
// numbering points at a different song, as when a bonus track shifts the rest.
const NUMBER_TOLERANCE_S = 10;
// Length alone is weak evidence, so it only pairs tracks that are this close.
const LENGTH_TOLERANCE_S = 3;
// Files without numbers are usually named in album order, and an album often has
// two songs within a second of each other, which the library's whole-second
// lengths can't tell apart. Each place out of order costs this many seconds.
const ORDER_COST_S = 0.1;

const lengthDiff = (a: number | null, b: number | null) =>
  a != null && b != null ? Math.abs(a - b) : null;

/**
 * Pairs each file with a track on the release: what AcoustID heard first, then
 * disc and track number with a sanity check on length, then length alone, with
 * order breaking near ties. `local` comes in file order. Files left out have no
 * pair and keep their tags.
 */
export function matchTracks(
  local: LocalTrack[],
  tracks: ReleaseTrack[]
): Map<number, ReleaseTrack> {
  const pairs = new Map<number, ReleaseTrack>();
  const used = new Set<ReleaseTrack>();
  const pair = (l: LocalTrack, t: ReleaseTrack) => {
    pairs.set(l.id, t);
    used.add(t);
  };
  // A file heard as a recording on this release is that track or nothing: a second
  // copy of the song must not fall through to a length match with another track.
  const heardHere = new Set<number>();
  const open = () => local.filter(l => !pairs.has(l.id) && !heardHere.has(l.id));

  for (const l of local) {
    const hits = tracks.filter(t => l.recordingIds?.includes(t.recordingId));
    if (!hits.length) continue;
    heardHere.add(l.id);
    const t = hits.find(t => !used.has(t));
    if (t) pair(l, t);
  }
  for (const l of open()) {
    if (l.track == null) continue;
    const t = tracks.find(t => !used.has(t) && t.position === l.track && t.disc === (l.disc ?? 1));
    const diff = t ? lengthDiff(l.duration, t.duration) : null;
    if (t && (diff == null || diff <= NUMBER_TOLERANCE_S)) pair(l, t);
  }
  const byLength = open()
    .flatMap(l =>
      tracks
        .filter(t => !used.has(t))
        .map(t => ({ l, t, diff: lengthDiff(l.duration, t.duration) }))
    )
    .filter(
      (c): c is { l: LocalTrack; t: ReleaseTrack; diff: number } =>
        c.diff != null && c.diff <= LENGTH_TOLERANCE_S
    )
    .map(c => ({
      ...c,
      cost: c.diff + ORDER_COST_S * Math.abs(local.indexOf(c.l) - tracks.indexOf(c.t)),
    }))
    .sort((a, b) => a.cost - b.cost);
  for (const { l, t } of byLength) {
    if (!pairs.has(l.id) && !used.has(t)) pair(l, t);
  }
  return pairs;
}

/** A file's tags as Tag Manager reads them. */
export interface TagSnapshot {
  title?: string;
  artists?: string[];
  album?: string;
  albumArtists?: string[];
  year?: number | null;
  track?: number | null;
}

export const ACOUSTID_LOOKUP = 'https://api.acoustid.org/v2/lookup';
export const ACOUSTID_META = 'recordings releasegroups releases tracks compress';
// Below this AcoustID is guessing; its own tools ignore such results too.
const MIN_SCORE = 0.5;

export interface HeardFile {
  recordingIds: string[];
  releases: ReleaseSummary[];
  /** Release id to Album, EP, Single, Compilation..., for ranking. */
  kinds: Record<string, string>;
}

function dateText(d: unknown): string {
  const { year, month, day } = obj(d);
  if (typeof year !== 'number') return '';
  const pad = (n: unknown) => String(n).padStart(2, '0');
  return [String(year), month && pad(month), day && pad(day)].filter(Boolean).join('-');
}

/** One file's lookup: the recordings it matched and every release they appear on. */
export function readAcoustidLookup(body: unknown): HeardFile {
  const heard: HeardFile = { recordingIds: [], releases: [], kinds: {} };
  for (const result of list(obj(body).results)) {
    if ((num(result.score) ?? 0) < MIN_SCORE) continue;
    for (const rec of list(result.recordings)) {
      if (!isMbid(rec.id)) continue;
      heard.recordingIds.push(text(rec.id));
      for (const group of list(rec.releasegroups)) {
        const secondary = Array.isArray(group.secondarytypes) ? group.secondarytypes : [];
        const kind = secondary.length ? String(secondary[0]) : text(group.type) || 'Other';
        // compress leaves out a title or artist that matches the level above.
        const groupArtist = creditText(group.artists) || creditText(rec.artists);
        for (const r of list(group.releases)) {
          if (!isMbid(r.id)) continue;
          const media = list(r.mediums);
          heard.kinds[text(r.id)] = kind;
          heard.releases.push({
            id: text(r.id),
            title: text(r.title) || text(group.title),
            artist: creditText(r.artists) || groupArtist,
            date: dateText(r.date),
            country: text(r.country),
            format: formatText(media),
            trackCount: num(r.track_count) ?? 0,
            label: '',
          });
        }
      }
    }
  }
  return heard;
}

const KIND_ORDER = ['Album', 'EP', 'Single'];
const kindRank = (kind: string | undefined) => {
  const i = KIND_ORDER.indexOf(kind ?? '');
  return i < 0 ? KIND_ORDER.length : i;
};

/**
 * Releases that hold the most of these files first. A folder of one album's
 * files then points at that album, not at a compilation that shares one song.
 * Ties go to a studio album, then the closest track count, then the oldest.
 */
export function rankHeardReleases(files: HeardFile[]): ReleaseSummary[] {
  const byId = new Map<string, ReleaseSummary & { heard: number }>();
  const kinds = new Map<string, string>();
  for (const file of files) {
    const seen = new Set<string>();
    for (const r of file.releases) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      const entry = byId.get(r.id) ?? { ...r, heard: 0 };
      entry.heard++;
      byId.set(r.id, entry);
      kinds.set(r.id, file.kinds[r.id] ?? '');
    }
  }
  const count = files.length;
  return [...byId.values()].sort(
    (a, b) =>
      b.heard - a.heard ||
      kindRank(kinds.get(a.id)) - kindRank(kinds.get(b.id)) ||
      Math.abs(a.trackCount - count) - Math.abs(b.trackCount - count) ||
      (a.date || '9999').localeCompare(b.date || '9999')
  );
}

/**
 * Each heard file's release: the highest-ranked one it appears on, so files from
 * one album land on that album and loose singles each get their own.
 */
export function assignReleases(files: { id: number; heard: HeardFile }[]): Map<number, string> {
  const ranked = rankHeardReleases(files.map(f => f.heard));
  const out = new Map<number, string>();
  for (const f of files) {
    const own = new Set(f.heard.releases.map(r => r.id));
    const best = ranked.find(r => own.has(r.id));
    if (best) out.set(f.id, best.id);
  }
  return out;
}

export type LinkState = 'pending' | 'approved' | 'declined' | 'expired' | 'revoked' | 'unknown';

export function readLinkRequest(
  body: unknown
): { key: string; code: string; url: string; expires: number } | null {
  const user = obj(obj(body).user);
  const link = obj(user.link);
  const key = text(user.apikey);
  const url = text(link.url);
  if (!key || !url.startsWith('https://')) return null;
  return { key, code: text(link.code), url, expires: Date.parse(text(link.expires)) || 0 };
}

export function readLinkState(body: unknown): LinkState {
  const state = text(obj(obj(body).key).state);
  const known: LinkState[] = ['pending', 'approved', 'declined', 'expired', 'revoked'];
  return known.includes(state as LinkState) ? (state as LinkState) : 'unknown';
}

// fpcalc, Chromaprint's command-line fingerprinter. LGPL with FFmpeg inside, so
// it is fetched when the user turns identifying on, never shipped. Pinned by
// hash: the app runs it.

export const FPCALC_VERSION = '1.6.2';

interface FpcalcBuild {
  asset: string;
  sha256: string;
}

const FPCALC_BUILDS: Record<string, FpcalcBuild> = {
  'win32-x64': {
    asset: 'windows-x86_64.zip',
    sha256: 'b74369726676670af3ab0eadff45f960cf969fdf4a87a971ba37eaf8d530e874',
  },
  'darwin-arm64': {
    asset: 'macos-arm64.tar.gz',
    sha256: 'f3bc56cb42d89a01237bb3f3629329e4ec75f7c1b0217acf6e9bf952ac47979b',
  },
  'darwin-x64': {
    asset: 'macos-x86_64.tar.gz',
    sha256: '5f7b21964163e9e1719ca76d89e71873e2bdba87e9c01d1bcb06da67132da2bb',
  },
  'linux-x64': {
    asset: 'linux-x86_64.tar.gz',
    sha256: 'c968ad4a0821592a79b158fb2e1f46cbe0a22a0a1dbc0743c67d68e75d15d2bb',
  },
  'linux-arm64': {
    asset: 'linux-arm64.tar.gz',
    sha256: '3aa1498126ed272d805bc9d081c77965c9e1e1a0891bb112c13b56ef2ad47bad',
  },
};

/** Null where Chromaprint publishes no build. Windows on Arm runs the x64 one. */
export function fpcalcBuild(
  platform: string,
  arch: string
): { url: string; sha256: string; folder: string } | null {
  const build = FPCALC_BUILDS[`${platform}-${platform === 'win32' ? 'x64' : arch}`];
  if (!build) return null;
  const name = `chromaprint-fpcalc-${FPCALC_VERSION}-${build.asset}`;
  return {
    url: `https://github.com/acoustid/chromaprint/releases/download/v${FPCALC_VERSION}/${name}`,
    sha256: build.sha256,
    folder: name.replace(/\.(zip|tar\.gz)$/, ''),
  };
}

/** fpcalc -json prints { duration, fingerprint }. */
export function readFpcalc(stdout: string): { duration: number; fingerprint: string } | null {
  try {
    const out = obj(JSON.parse(stdout));
    const duration = num(out.duration);
    const fingerprint = text(out.fingerprint);
    return duration && fingerprint ? { duration, fingerprint } : null;
  } catch {
    return null;
  }
}

/**
 * fpcalc's own duration is the file header's, wrong on a cut-short file. The fingerprint
 * opens with its item count: one per 1365 samples at 11025 Hz, less 2.6 s of lead-in.
 */
export function decodedSeconds(fingerprint: string): number {
  return (Buffer.from(fingerprint, 'base64url').readUIntBE(1, 3) * 1365) / 11025 + 2.6;
}
