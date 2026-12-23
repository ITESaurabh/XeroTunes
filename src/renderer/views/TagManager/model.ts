import path from 'path';
import type {
  LocalTrack,
  Release,
  ReleaseSummary,
  ReleaseTrack,
  TagSnapshot,
  TrackHit,
} from '../../../main/utils/tagLookup';
import type { TagFields } from '../../../main/utils/tagWriter';

export interface TmTags extends TagSnapshot {
  disc?: number | null;
  /** The extra tags, as the text Tag Manager shows for them. */
  more?: Partial<Record<MoreField, string>>;
}

export interface TmFile {
  /** Assigned for the session; outside files have no library id to key by. */
  key: number;
  path: string;
  trackId: number | null;
  folder: string;
  name: string;
  /** Seconds, from the file header. */
  duration: number;
  /** Seconds of audio it really holds; set once AcoustID has heard it. */
  decoded?: number;
  /** Tags as the file has them now, read from the file rather than the library. */
  cur: TmTags;
  hasCover: boolean;
}

export type CoreField = 'title' | 'artist' | 'album' | 'albumArtist' | 'year' | 'track' | 'disc';
export type MoreField =
  | 'genre'
  | 'trackTotal'
  | 'discTotal'
  | 'composer'
  | 'conductor'
  | 'label'
  | 'isrc'
  | 'albumArtistSort'
  | 'releaseType'
  | 'releaseStatus'
  | 'releaseCountry'
  | 'mbRecordingId'
  | 'mbReleaseId'
  | 'mbReleaseGroupId'
  | 'mbArtistId'
  | 'mbAlbumArtistId';
export type Field = CoreField | MoreField;

/** The tags shown up front. */
export const FIELDS: [CoreField, string][] = [
  ['title', 'Title'],
  ['artist', 'Artist'],
  ['album', 'Album'],
  ['albumArtist', 'Album artist'],
  ['year', 'Year'],
  ['track', 'Track'],
  ['disc', 'Disc'],
];

/** Everything else MusicBrainz gives, under Picard's names; shown under More tags. */
export const MORE_FIELDS: [MoreField, string][] = [
  ['genre', 'Genre'],
  ['trackTotal', 'Track total'],
  ['discTotal', 'Disc total'],
  ['composer', 'Composer'],
  ['conductor', 'Conductor'],
  ['label', 'Label'],
  ['isrc', 'ISRC'],
  ['albumArtistSort', 'Album artist sort'],
  ['releaseType', 'Release type'],
  ['releaseStatus', 'Release status'],
  ['releaseCountry', 'Release country'],
];

/** Written or skipped together, and never shown: nobody reads or edits a UUID. */
export const MB_ID_FIELDS: MoreField[] = [
  'mbRecordingId',
  'mbReleaseId',
  'mbReleaseGroupId',
  'mbArtistId',
  'mbAlbumArtistId',
];

/** The fields with a column, a tag panel row and a tick in the Fields menu. */
export const SHOWN_FIELDS: [Field, string][] = [...FIELDS, ...MORE_FIELDS];
export const ALL_FIELDS: Field[] = [...SHOWN_FIELDS.map(([k]) => k), ...MB_ID_FIELDS];
export const MORE_KEYS: Field[] = MORE_FIELDS.map(([k]) => k);

/** The skip list for the two review switches, which go on or off a whole set of fields. */
export const skipFor = (moreTags: boolean, musicBrainzIds: boolean): Field[] => [
  ...(moreTags ? [] : MORE_KEYS),
  ...(musicBrainzIds ? [] : MB_ID_FIELDS),
];

/** Off only when every extra tag is skipped; one unticked in the Fields menu leaves it on. */
export const moreTagsOn = (s: TmState) => !MORE_KEYS.every(k => s.skip.includes(k));
export const idsOn = (s: TmState) => !MB_ID_FIELDS.some(k => s.skip.includes(k));

export const setSkip = (s: TmState, ks: Field[], skip: boolean): TmState => ({
  ...s,
  skip: skip
    ? [...s.skip.filter(k => !ks.includes(k)), ...ks]
    : s.skip.filter(k => !ks.includes(k)),
});

/** On a matched file, an edit to one of these goes to every file on its release. */
export const ALBUM_FIELDS = new Set<Field>([
  'album',
  'albumArtist',
  'year',
  'genre',
  'discTotal',
  'label',
  'albumArtistSort',
  'releaseType',
  'releaseStatus',
  'releaseCountry',
  'mbReleaseId',
  'mbReleaseGroupId',
  'mbAlbumArtistId',
]);

/** Genre, composer and the like hold several values, shown joined with this. */
export const MULTI_SEPARATOR = '; ';

export type How = 'audio' | 'title' | 'number' | 'length' | 'manual';

export const HOW: Record<How, { label: string; by: string; tip: string }> = {
  audio: {
    label: 'Sound',
    by: 'by sound (AcoustID)',
    tip: 'AcoustID recognised this recording',
  },
  title: {
    label: 'Title',
    by: 'by its title and artist',
    tip: 'Found by its title and artist tags; the lengths agree',
  },
  number: {
    label: 'Track no.',
    by: 'by its track number',
    tip: 'Paired by the track number tag; the lengths agree',
  },
  length: {
    label: 'Length',
    by: 'by length only',
    tip: 'Paired by length alone. Play it to be sure.',
  },
  manual: { label: 'You', by: 'by you', tip: 'You put this file here' },
};

export interface Pair {
  rel: string;
  /** trackKey() of the release track. */
  track: string;
  how: How;
}

export type Status = 'busy' | 'notfound' | 'dup' | 'failed';

export interface TmState {
  files: TmFile[];
  /** Every release fetched this session, by id. */
  rels: Record<string, Release>;
  /** Releases on show, in the order they were added. */
  loaded: string[];
  pair: Record<number, Pair>;
  edits: Record<number, Partial<Record<Field, string>>>;
  /** Per-file cover choice; unset follows the policy. */
  cover: Record<number, boolean>;
  status: Record<number, Status>;
  note: Record<number, string>;
  /** Per-file tick on the review step; unset follows included(). */
  tick: Record<number, boolean>;
  /** Fields not taken from MusicBrainz. */
  skip: Field[];
  policy: { add: boolean; replace: boolean };
}

export const emptyState = (): TmState => ({
  files: [],
  rels: {},
  loaded: [],
  pair: {},
  edits: {},
  cover: {},
  status: {},
  note: {},
  tick: {},
  skip: [],
  policy: { add: true, replace: false },
});

export const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const same = (a: string | undefined | null, b: string | undefined | null) =>
  (a ?? '').trim() === (b ?? '').trim();

/** Release tracks are keyed by disc and position: a track number alone repeats per disc. */
export const trackKey = (t: { disc: number; position: number }) => `${t.disc}-${t.position}`;

export function trackOf(s: TmState, p: Pair): ReleaseTrack | undefined {
  return s.rels[p.rel]?.tracks.find(t => trackKey(t) === p.track);
}

/** "8", or "2-8" on a release with more than one disc. */
export function trackLabel(r: Release, t: ReleaseTrack): string {
  return r.tracks.some(x => x.disc > 1) ? `${t.disc}-${t.position}` : String(t.position);
}

export function fileOn(s: TmState, rel: string, track: string): number | undefined {
  for (const [key, p] of Object.entries(s.pair)) {
    if (p.rel === rel && p.track === track) return Number(key);
  }
  return undefined;
}

/** The keys on a release, in its track order. */
export function onRel(s: TmState, rel: string): number[] {
  const order = new Map(s.rels[rel]?.tracks.map((t, i) => [trackKey(t), i]) ?? []);
  return Object.entries(s.pair)
    .filter(([, p]) => p.rel === rel)
    .sort(([, a], [, b]) => (order.get(a.track) ?? 0) - (order.get(b.track) ?? 0))
    .map(([key]) => Number(key));
}

export const byKey = (s: TmState, key: number) => s.files.find(f => f.key === key);

export interface FolderGroup {
  folder: string;
  name: string;
  files: TmFile[];
  /** Every file is outside the library: tagged where it is, never added. */
  outside: boolean;
  noArtistOrAlbum: number;
  noCover: number;
}

const names = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Folders by path, files by name, so "2.mp3" comes before "10.mp3". */
export function groupByFolder(files: TmFile[]): FolderGroup[] {
  const byFolder = new Map<string, TmFile[]>();
  for (const f of files) {
    const list = byFolder.get(f.folder);
    if (list) list.push(f);
    else byFolder.set(f.folder, [f]);
  }
  return [...byFolder.entries()]
    .sort(([a], [b]) => names.compare(a, b))
    .map(([folder, list]) => ({
      folder,
      name: path.basename(folder) || folder,
      files: list.sort((a, b) => names.compare(a.name, b.name)),
      outside: list.every(f => f.trackId == null),
      noArtistOrAlbum: list.filter(f => !f.cur.artists?.length || !f.cur.album).length,
      noCover: list.filter(f => !f.hasCover).length,
    }));
}

/** "Title · Artist · Album", or "No tags". */
export function curLine(cur: TmTags): string {
  const bits = [cur.title, cur.artists?.join(', '), cur.album].filter(Boolean);
  return bits.length ? bits.join(' · ') : 'No tags';
}

/** Click picks one, Ctrl or Cmd toggles one, Shift takes the run from the last pick. */
export function pick(
  order: number[],
  sel: Set<number>,
  anchor: number | null,
  key: number,
  mods: { shift?: boolean; toggle?: boolean }
): { sel: Set<number>; anchor: number | null } {
  if (mods.shift && anchor != null && order.includes(anchor) && order.includes(key)) {
    const a = order.indexOf(anchor);
    const b = order.indexOf(key);
    return { sel: new Set(order.slice(Math.min(a, b), Math.max(a, b) + 1)), anchor };
  }
  if (mods.toggle) {
    const next = new Set(sel);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return { sel: next, anchor: key };
  }
  return { sel: new Set([key]), anchor: key };
}

const joined = (v?: string[]) => (v ?? []).join(', ');
const numText = (v?: number | null) => (v ? String(v) : '');

export function curVal(f: TmFile, k: Field): string {
  const c = f.cur;
  switch (k) {
    case 'title':
      return c.title ?? '';
    case 'artist':
      return joined(c.artists);
    case 'album':
      return c.album ?? '';
    case 'albumArtist':
      return joined(c.albumArtists);
    case 'year':
      return numText(c.year);
    case 'track':
      return numText(c.track);
    case 'disc':
      return numText(c.disc);
    default:
      return c.more?.[k] ?? '';
  }
}

export function mbVals(s: TmState, key: number): Record<Field, string> | null {
  const p = s.pair[key];
  const r = p && s.rels[p.rel];
  const t = p && trackOf(s, p);
  if (!r || !t) return null;
  return {
    title: t.title,
    artist: t.artist || r.artist,
    album: r.title,
    albumArtist: r.albumArtist || r.artist,
    year: numText(r.year),
    track: String(t.position),
    disc: String(t.disc),
    genre: r.genres.join(MULTI_SEPARATOR),
    trackTotal: String(t.discTrackCount),
    discTotal: String(r.discCount),
    composer: t.composers.join(MULTI_SEPARATOR),
    conductor: t.conductors.join(MULTI_SEPARATOR),
    label: r.label,
    isrc: t.isrcs[0] ?? '',
    albumArtistSort: r.albumArtistSort,
    // Picard writes these in lower case: "album/compilation", "official".
    releaseType: r.type.toLowerCase(),
    releaseStatus: r.status.toLowerCase(),
    releaseCountry: r.country,
    mbRecordingId: t.recordingId,
    mbReleaseId: r.id,
    mbReleaseGroupId: r.releaseGroupId,
    mbArtistId: t.artistIds.join('/'),
    mbAlbumArtistId: r.albumArtistIds.join('/'),
  };
}

/** What MusicBrainz gives, unless the field is skipped; otherwise the file's own value. */
export function baseVal(s: TmState, f: TmFile, k: Field): string {
  const mb = mbVals(s, f.key);
  return mb && !s.skip.includes(k) ? mb[k] : curVal(f, k);
}

/** What will be written: your edit, else baseVal(). */
export function newVal(s: TmState, f: TmFile, k: Field): string {
  return s.edits[f.key]?.[k] ?? baseVal(s, f, k);
}

const MULTI_FIELDS = new Set<Field>(['genre', 'composer', 'label']);

/** Same value for this field. Multi-value tags can read back in another order. */
export function sameFor(k: Field, a: string, b: string): boolean {
  if (!MULTI_FIELDS.has(k)) return same(a, b);
  const norm = (v: string) =>
    v
      .split(';')
      .map(x => x.trim().toLowerCase())
      .filter(Boolean)
      .sort()
      .join(';');
  return norm(a) === norm(b);
}

export const changed = (s: TmState, f: TmFile, k: Field) =>
  !sameFor(k, newVal(s, f, k), curVal(f, k));
export const edited = (s: TmState, key: number, k: Field) => k in (s.edits[key] ?? {});
export const anyEdits = (s: TmState, key: number) => Object.keys(s.edits[key] ?? {}).length > 0;

export function coverNew(s: TmState, f: TmFile): boolean {
  if (!s.pair[f.key]) return false;
  if (f.key in s.cover) return s.cover[f.key];
  return f.hasCover ? s.policy.replace : s.policy.add;
}

export const hasChanges = (s: TmState, f: TmFile) =>
  ALL_FIELDS.some(k => changed(s, f, k)) || coverNew(s, f);

/** Why a matched file should be checked before it's written, or null. */
export function warnFor(s: TmState, f: TmFile): string | null {
  const p = s.pair[f.key];
  if (!p) return null;
  if (f.decoded != null && f.decoded < f.duration - 10) {
    return `AcoustID heard ${mmss(f.decoded)} of audio, but the file says ${mmss(f.duration)}.`;
  }
  const t = trackOf(s, p);
  if (t?.duration != null && Math.abs(f.duration - t.duration) > 10) {
    return `The file is ${mmss(f.duration)}; the track is ${mmss(t.duration)}.`;
  }
  if (p.how === 'length') return HOW.length.tip;
  return null;
}

export type Category = 'ready' | 'look' | 'same' | 'none';

export function category(s: TmState, f: TmFile): Category {
  const has = hasChanges(s, f);
  if (s.pair[f.key]) return !has ? 'same' : warnFor(s, f) ? 'look' : 'ready';
  return has ? 'ready' : 'none';
}

/** Ticked for writing: files that need a look start unticked. */
export const included = (s: TmState, f: TmFile) =>
  hasChanges(s, f) && (s.tick[f.key] ?? !warnFor(s, f));

const toNum = (v: string) => Number.parseInt(v.trim(), 10) || null;

/** Only the fields that change; the cover is added by the writer once it's fetched. */
const values = (v: string) =>
  v
    .split(';')
    .map(x => x.trim())
    .filter(Boolean);

/** Each field's place in the tag writer's fields. */
const WRITE: Record<Field, (v: string) => TagFields> = {
  title: v => ({ title: v }),
  artist: v => ({ artists: v ? [v] : [] }),
  album: v => ({ album: v }),
  albumArtist: v => ({ albumArtists: v ? [v] : [] }),
  year: v => ({ year: toNum(v) }),
  track: v => ({ track: toNum(v) }),
  disc: v => ({ disc: toNum(v) }),
  genre: v => ({ genres: values(v) }),
  trackTotal: v => ({ trackCount: toNum(v) }),
  discTotal: v => ({ discCount: toNum(v) }),
  composer: v => ({ composers: values(v) }),
  conductor: v => ({ conductor: v }),
  label: v => ({ publisher: v }),
  isrc: v => ({ isrc: v }),
  albumArtistSort: v => ({ albumArtistsSort: v ? [v] : [] }),
  releaseType: v => ({ musicBrainzReleaseType: v }),
  releaseStatus: v => ({ musicBrainzReleaseStatus: v }),
  releaseCountry: v => ({ musicBrainzReleaseCountry: v }),
  mbRecordingId: v => ({ musicBrainzTrackId: v }),
  mbReleaseId: v => ({ musicBrainzReleaseId: v }),
  mbReleaseGroupId: v => ({ musicBrainzReleaseGroupId: v }),
  mbArtistId: v => ({ musicBrainzArtistId: v }),
  mbAlbumArtistId: v => ({ musicBrainzReleaseArtistId: v }),
};

export function fieldsToWrite(s: TmState, f: TmFile): TagFields {
  let out: TagFields = {};
  for (const k of ALL_FIELDS) {
    if (changed(s, f, k)) out = { ...out, ...WRITE[k](newVal(s, f, k).trim()) };
  }
  return out;
}

const without = <T>(rec: Record<number, T>, keys: Iterable<number>): Record<number, T> => {
  const out = { ...rec };
  for (const k of keys) delete out[k];
  return out;
};

const withLoaded = (loaded: string[], rel: string) =>
  loaded.includes(rel) ? loaded : [...loaded, rel];

export const addRelease = (s: TmState, r: Release): TmState =>
  s.rels[r.id] === r ? s : { ...s, rels: { ...s.rels, [r.id]: r } };

export const loadRelease = (s: TmState, rel: string): TmState => ({
  ...s,
  loaded: withLoaded(s.loaded, rel),
});

/** A lookup result. A second file heard as the same recording stays unpaired, with a note. */
export function pairFile(
  s: TmState,
  key: number,
  rel: string,
  track: string,
  how: How
): TmState {
  const holder = fileOn(s, rel, track);
  if (holder !== undefined && holder !== key) {
    const r = s.rels[rel];
    const t = r.tracks.find(x => trackKey(x) === track)!;
    return {
      ...s,
      status: { ...s.status, [key]: 'dup' },
      note: {
        ...s.note,
        [key]: `Same recording as ${byKey(s, holder)?.name}, already on ${r.title} track ${trackLabel(r, t)}`,
      },
    };
  }
  return {
    ...s,
    pair: { ...s.pair, [key]: { rel, track, how } },
    status: without(s.status, [key]),
    note: without(s.note, [key]),
    loaded: withLoaded(s.loaded, rel),
  };
}

/**
 * The person's move: whatever sat on that track swaps into the file's old place. A
 * release the move leaves empty goes, as when its files are removed.
 */
export function moveTo(
  s: TmState,
  key: number,
  rel: string,
  track: string,
  how: How = 'manual'
): TmState {
  const prev = s.pair[key];
  const holder = fileOn(s, rel, track);
  if (holder === key && prev?.how === how) return s;
  const pair = { ...s.pair };
  if (holder !== undefined && holder !== key) {
    if (prev) pair[holder] = { rel: prev.rel, track: prev.track, how: 'manual' };
    else delete pair[holder];
  }
  pair[key] = { rel, track, how };
  const next: TmState = {
    ...s,
    pair,
    status: without(s.status, [key]),
    note: without(s.note, [key]),
    loaded: withLoaded(s.loaded, rel),
  };
  const was = prev?.rel;
  if (!was || was === rel || onRel(next, was).length) return next;
  return { ...next, loaded: next.loaded.filter(r => r !== was) };
}

export const unpair = (s: TmState, key: number): TmState => ({
  ...s,
  pair: without(s.pair, [key]),
});

/** Removing files drops the releases they leave empty; one loaded from search with no files stays. */
export function removeFiles(s: TmState, keys: number[]): TmState {
  const gone = new Set(keys);
  const emptied = new Set(keys.map(k => s.pair[k]?.rel).filter(Boolean));
  const next: TmState = {
    ...s,
    files: s.files.filter(f => !gone.has(f.key)),
    pair: without(s.pair, gone),
    edits: without(s.edits, gone),
    cover: without(s.cover, gone),
    status: without(s.status, gone),
    note: without(s.note, gone),
    tick: without(s.tick, gone),
  };
  return { ...next, loaded: next.loaded.filter(r => !emptied.has(r) || onRel(next, r).length) };
}

/**
 * Releases by what's left to do, as the review table orders them: those with
 * something to write, then those already up to date, then any with no files.
 */
export function releaseOrder(s: TmState): string[] {
  const byKey = new Map(s.files.map(f => [f.key, f]));
  const rank = (rel: string) => {
    const files = onRel(s, rel).flatMap(k => byKey.get(k) ?? []);
    if (!files.length) return 2;
    return files.some(f => hasChanges(s, f)) ? 0 : 1;
  };
  const ranks = new Map(s.loaded.map(r => [r, rank(r)]));
  return [...s.loaded].sort((a, b) => ranks.get(a)! - ranks.get(b)!);
}

/**
 * After a write: the written files leave, and so do the files on the same releases
 * that had nothing to write, since they already match. Other albums stay as they are.
 */
export function afterWrite(s: TmState, written: number[]): TmState {
  const rels = new Set(written.map(k => s.pair[k]?.rel).filter(Boolean));
  const settled = s.files
    .filter(f => rels.has(s.pair[f.key]?.rel) && category(s, f) === 'same')
    .map(f => f.key);
  return removeFiles(s, [...written, ...settled]);
}

/** Its files go back to Files. */
export function dropRelease(s: TmState, rel: string): TmState {
  return {
    ...s,
    pair: without(s.pair, onRel(s, rel)),
    loaded: s.loaded.filter(r => r !== rel),
  };
}

/**
 * Files follow their recording to the other version, so one that drops or adds a
 * track doesn't shift the rest onto the wrong songs. With no shared recording a file
 * keeps its track place; with neither free, it goes back to Files.
 */
export function switchVersion(s: TmState, from: string, to: string): TmState {
  if (from === to) return s;
  const pair = { ...s.pair };
  const fromTracks = s.rels[from]?.tracks ?? [];
  const toTracks = s.rels[to]?.tracks ?? [];
  const taken = new Set(onRel(s, to).map(k => s.pair[k].track));
  const left: number[] = [];
  for (const key of onRel(s, from)) {
    const p = pair[key];
    const rec = fromTracks.find(t => trackKey(t) === p.track)?.recordingId;
    const t = rec ? toTracks.find(x => x.recordingId === rec && !taken.has(trackKey(x))) : null;
    if (t) {
      pair[key] = { ...p, rel: to, track: trackKey(t) };
      taken.add(trackKey(t));
    } else {
      left.push(key);
    }
  }
  for (const key of left) {
    const p = pair[key];
    if (toTracks.some(t => trackKey(t) === p.track) && !taken.has(p.track)) {
      pair[key] = { ...p, rel: to };
      taken.add(p.track);
    } else {
      delete pair[key];
    }
  }
  const loaded = s.loaded.includes(to)
    ? s.loaded.filter(r => r !== from)
    : s.loaded.map(r => (r === from ? to : r));
  return { ...s, pair, loaded };
}

/**
 * The album search's results worth trying for a folder, best guess first: versions of
 * the top result (the same title), those with a track for every file ahead of the rest.
 */
export function releaseCandidates(
  found: ReleaseSummary[],
  files: number,
  max = 4
): ReleaseSummary[] {
  if (!found.length) return [];
  const name = (r: ReleaseSummary) => r.title.trim().toLowerCase();
  const same = found.filter(r => name(r) === name(found[0]));
  return [
    ...same.filter(r => r.trackCount === files),
    ...same.filter(r => r.trackCount !== files),
  ].slice(0, max);
}

/** Put selected here: the unmatched files fill this track and the free ones after it, in order. */
export function putFiles(
  s: TmState,
  keys: number[],
  rel: string,
  track: string
): { state: TmState; placed: number[] } {
  const tracks = s.rels[rel]?.tracks ?? [];
  const from = tracks.findIndex(t => trackKey(t) === track);
  const free = tracks
    .slice(Math.max(0, from))
    .map(trackKey)
    .filter(k => fileOn(s, rel, k) === undefined);
  const placed = keys.filter(k => !s.pair[k]).slice(0, free.length);
  let state = s;
  placed.forEach((k, i) => {
    state = moveTo(state, k, rel, free[i]);
  });
  return { state, placed };
}

function setOne(s: TmState, f: TmFile, k: Field, v: string): TmState['edits'] {
  const mine = { ...s.edits[f.key] };
  if (sameFor(k, v, baseVal(s, f, k))) delete mine[k];
  else mine[k] = v;
  return { ...s.edits, [f.key]: mine };
}

/** The files a change to `k` reaches: a release-wide field on a matched file reaches its whole release. */
function reach(s: TmState, keys: number[], k: Field): Set<number> {
  const targets = new Set(keys);
  if (ALBUM_FIELDS.has(k)) {
    for (const key of keys) {
      const rel = s.pair[key]?.rel;
      if (rel) onRel(s, rel).forEach(t => targets.add(t));
    }
  }
  return targets;
}

export function editField(s: TmState, keys: number[], k: Field, v: string): TmState {
  let next = s;
  for (const key of reach(s, keys, k)) {
    const f = byKey(s, key);
    if (f) next = { ...next, edits: setOne(next, f, k, v) };
  }
  return next;
}

/** Each file keeps its own current value, reaching the same files an edit to `k` would. */
export function keepCurrent(s: TmState, keys: number[], k: Field): TmState {
  let next = s;
  for (const key of reach(s, keys, k)) {
    const f = byKey(s, key);
    if (f) next = { ...next, edits: setOne(next, f, k, curVal(f, k)) };
  }
  return next;
}

export function takeMusicBrainz(s: TmState, keys: number[], k: Field): TmState {
  const edits = { ...s.edits };
  for (const key of keys) {
    if (!edits[key]) continue;
    const mine = { ...edits[key] };
    delete mine[k];
    edits[key] = mine;
  }
  return { ...s, edits };
}

export function setStatus(s: TmState, keys: number[], status: Status | null, note?: string) {
  const st = { ...s.status };
  const notes = { ...s.note };
  for (const k of keys) {
    if (status) st[k] = status;
    else delete st[k];
    if (note !== undefined) notes[k] = note;
  }
  return { ...s, status: st, note: notes };
}

export type Method = 'tags+sound' | 'tags' | 'sound';

/** How matchTracks() paired a file: by what AcoustID heard, its number, or its length. */
export function howPaired(l: LocalTrack, t: ReleaseTrack): How {
  if (l.recordingIds?.includes(t.recordingId)) return 'audio';
  if (l.track === t.position && (l.disc ?? 1) === t.disc) return 'number';
  return 'length';
}

export function toLocal(f: TmFile, recordingIds?: string[]): LocalTrack {
  return {
    id: f.key,
    disc: f.cur.disc ?? null,
    track: f.cur.track ?? null,
    duration: f.duration || null,
    recordingIds,
  };
}

/** Files the tags can search for: one search per folder and album tag. */
export function albumGroups(files: TmFile[]): { artist: string; album: string; files: TmFile[] }[] {
  const groups = new Map<string, { artist: string; album: string; files: TmFile[] }>();
  for (const f of files) {
    const album = f.cur.album?.trim();
    if (!album) continue;
    const id = `${f.folder}\0${album.toLowerCase()}`;
    const g = groups.get(id) ?? { artist: '', album, files: [] };
    g.artist ||= f.cur.albumArtists?.[0] || f.cur.artists?.[0] || '';
    g.files.push(f);
    groups.set(id, g);
  }
  return [...groups.values()];
}

const KIND_ORDER = ['Album', 'EP', 'Single'];

/** For a file with a title and artist but no album: the track closest in length, within 10 s, on a studio album if there's a tie. */
export function closestHit(hits: TrackHit[], duration: number): TrackHit | null {
  const kind = (h: TrackHit) => {
    const i = KIND_ORDER.indexOf(h.release.type);
    return i < 0 ? KIND_ORDER.length : i;
  };
  const near = hits
    .filter(h => h.duration != null && Math.abs(h.duration - duration) <= 10)
    .sort(
      (a, b) =>
        Math.round(Math.abs(a.duration! - duration)) -
          Math.round(Math.abs(b.duration! - duration)) ||
        kind(a) - kind(b) ||
        (a.release.date || '9999').localeCompare(b.release.date || '9999')
    );
  return near[0] ?? null;
}

export function notFoundNote(f: TmFile, method: Method): string {
  if (method === 'tags') {
    const q = [f.cur.artists?.[0], f.cur.album].filter(Boolean).join(', ');
    return f.cur.album
      ? `MusicBrainz found nothing for "${q}". Try Identify by sound.`
      : 'No album tag to search with. Try Identify by sound.';
  }
  if (method === 'tags+sound') {
    return 'Neither its tags nor its sound found a match. Play it, then search or type the tags.';
  }
  return "AcoustID didn't recognise the audio. Play it, then search or type the tags.";
}

export interface RunResult {
  paired: number;
  notfound: number;
  dup: number;
  stopped: boolean;
  /** Why the run ended early: offline, a busy service, or a missing AcoustID key. */
  problem?: string;
}

export const summary = (out: RunResult) =>
  [
    `Matched ${out.paired}`,
    out.notfound && `${out.notfound} not found`,
    out.dup && `${out.dup} duplicate`,
    out.stopped && 'stopped',
  ]
    .filter(Boolean)
    .join(' · ');
