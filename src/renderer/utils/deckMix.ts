import type { Normalization } from '../../config/app_settings';
import type { TransitionSettings } from '../../config/transitions';

/** ReplayGain 2's reference. Gains made from measured LUFS aim here too, so both kinds match. */
export const REFERENCE_LUFS = -18;
const TAG_TOLERANCE_DB = 3;
/** Opus's R128 gain tags aim here, 5 dB under ReplayGain's reference. */
const R128_LUFS = -23;

/** What a track says about its own loudness. Peaks are linear, 1 = full scale. */
export interface LoudnessInfo {
  trackGainDb?: number;
  trackPeak?: number;
  albumGainDb?: number;
  albumPeak?: number;
  /** From a Quality Check report. Stands in for missing tags, and overrules wrong ones. */
  lufs?: number;
  peakDb?: number;
}

/**
 * ReplayGain from a file's raw tags, as music-metadata returns them under `native`. Its
 * `common` fields take a gain written without " dB", as some taggers write it, for a ratio.
 * Null when no gain can be read, so the caller can fall back to a measurement.
 */
export function replayGainOf(
  native: Record<string, { id: string; value: unknown }[]>
): LoudnessInfo | null {
  const find = (name: string): number | undefined => {
    for (const tags of Object.values(native)) {
      const tag = tags.find(t => t.id.toLowerCase().endsWith(name));
      const n = tag ? Number.parseFloat(String(tag.value)) : NaN;
      if (Number.isFinite(n)) return n;
    }
    return undefined;
  };
  // Opus files are usually tagged with R128 gains instead, in 1/256 dB.
  const r128 = (name: string): number | undefined => {
    const q = find(name);
    return q == null ? undefined : q / 256 + REFERENCE_LUFS - R128_LUFS;
  };
  const info = {
    trackGainDb: find('replaygain_track_gain') ?? r128('r128_track_gain'),
    trackPeak: find('replaygain_track_peak'),
    albumGainDb: find('replaygain_album_gain') ?? r128('r128_album_gain'),
    albumPeak: find('replaygain_album_peak'),
  };
  return info.trackGainDb != null || info.albumGainDb != null ? info : null;
}

const toDb = (linear: number | undefined): number | undefined =>
  linear != null && linear > 0 ? 20 * Math.log10(linear) : undefined;

/**
 * Volume slider position (0-100) to element volume (0-1). Loudness is heard in dB, so a
 * straight line spends its first tenth on 20 dB and its top half on 6. A square spreads
 * about 40 dB over the travel; a cube's 60 dB left 10% at -60 dB, silent once ReplayGain cuts.
 */
export function volumeGain(position: number): number {
  const p = Number.isFinite(position) ? Math.min(100, Math.max(0, position)) : 0;
  return (p / 100) ** 2;
}

/** The slider position that plays at `gain`, for volumes saved as a gain. */
export function volumePosition(gain: number): number {
  const g = Number.isFinite(gain) ? Math.min(1, Math.max(0, gain)) : 0;
  return 100 * Math.sqrt(g);
}

/** The loudness in a Quality Check report, or null when it has none. */
export function measuredLoudness(report: string | null | undefined): LoudnessInfo | null {
  try {
    const metrics = report ? JSON.parse(report)?.metrics : null;
    return typeof metrics?.lufs === 'number'
      ? { lufs: metrics.lufs, peakDb: metrics.peakDb }
      : null;
  } catch {
    return null;
  }
}

/** A ReplayGain mode with Auto settled for one song. */
export type GainMode = Exclude<Normalization, 'auto'>;

/**
 * Auto takes album gain for a song of the album being played, in order, and track gain
 * for anything else: shuffle, a playlist, or a song queued from elsewhere.
 */
export function gainMode(
  mode: Normalization,
  queueSource: string | null,
  albumId: unknown,
  shuffle: boolean
): GainMode {
  if (mode !== 'auto') return mode;
  const playing = queueSource ? /\/albums\/([^/?#]+)/.exec(queueSource)?.[1] : undefined;
  const inAlbum =
    !shuffle &&
    playing != null &&
    albumId != null &&
    playing === encodeURIComponent(String(albumId));
  return inAlbum ? 'album' : 'track';
}

export interface AppliedGain {
  db: number;
  /** The track or album gain tag, the Quality Check's measurement, or the preamp for neither. */
  source: 'track' | 'album' | 'measurement' | 'preamp' | null;
  /** The measurement contradicts the track gain tag, so the tags aren't used. */
  tagIgnored: boolean;
}

const NO_GAIN: AppliedGain = { db: 0, source: null, tagIgnored: false };

/**
 * Gain in dB for a deck, and where it came from. Never lifts the peak past full scale;
 * with no peak to go on it only turns down, since the graph has no limiter on the plain path.
 * `untaggedDb` is the preamp for a song with neither tags nor a measurement.
 */
export function normalizationOf(
  info: LoudnessInfo | null,
  mode: GainMode,
  targetLufs = REFERENCE_LUFS,
  untaggedDb = 0
): AppliedGain {
  if (mode === 'off') return NO_GAIN;
  const preamp: AppliedGain =
    untaggedDb < 0 ? { db: untaggedDb, source: 'preamp', tagIgnored: false } : NO_GAIN;
  if (!info) return preamp;
  const measured = info.lufs != null && Number.isFinite(info.lufs) ? info.lufs : undefined;
  // Some taggers write the loudness itself, or 0, as the gain. A tag the measurement
  // contradicts is wrong; the tolerance leaves room for ReplayGain 1's older method.
  const trusted =
    info.trackGainDb == null ||
    measured == null ||
    Math.abs(REFERENCE_LUFS - info.trackGainDb - measured) <= TAG_TOLERANCE_DB;
  const album = trusted && mode === 'album' && info.albumGainDb != null;
  let gain = !trusted ? undefined : album ? info.albumGainDb : info.trackGainDb;
  let source: AppliedGain['source'] = album ? 'album' : 'track';
  let peakDb = toDb(album ? info.albumPeak : info.trackPeak) ?? info.peakDb;
  if (gain == null && measured != null) {
    gain = REFERENCE_LUFS - measured;
    source = 'measurement';
    peakDb = info.peakDb;
  }
  // An untrusted tag always has a measurement to fall back on, so this is a song with neither.
  if (gain == null || !Number.isFinite(gain)) return preamp;
  // Tags are written against the reference, so a louder target shifts every gain alike.
  gain += targetLufs - REFERENCE_LUFS;
  const db = Math.min(gain, peakDb != null && Number.isFinite(peakDb) ? -peakDb : 0);
  return { db, source, tagIgnored: !trusted };
}

export function normalizationDb(
  info: LoudnessInfo | null,
  mode: GainMode,
  targetLufs = REFERENCE_LUFS,
  untaggedDb = 0
): number {
  return normalizationOf(info, mode, targetLufs, untaggedDb).db;
}

/**
 * Fade length for a join: the setting, cut to a third of the shorter track so a
 * short song isn't mostly fade. An incoming length that isn't known yet is ignored.
 */
export function crossfadeSeconds(setting: number, outgoing: number, incoming: number): number {
  if (!(setting > 0) || !(outgoing > 0) || !Number.isFinite(outgoing)) return 0;
  const shortest =
    incoming > 0 && Number.isFinite(incoming) ? Math.min(outgoing, incoming) : outgoing;
  return Math.min(setting, shortest / 3);
}

/** An automatic advance from one song into the next. */
export interface Join {
  shuffle: boolean;
  /** The next song continues the same album, as on a live album or a mix. */
  sameAlbum: boolean;
  outgoingS: number;
  incomingS: number;
}

/** Seconds to crossfade an automatic advance; 0 keeps the join gapless. */
export function autoFadeSeconds(t: TransitionSettings, join: Join): number {
  const on =
    t.auto === 'all' ||
    (t.auto === 'shuffle' && join.shuffle) ||
    (t.auto === 'albums' && !join.sameAlbum);
  return on ? crossfadeSeconds(t.crossfadeSeconds, join.outgoingS, join.incomingS) : 0;
}

/** Seconds to crossfade a song the listener picked or skipped to; 0 cuts. */
export function manualFadeSeconds(t: TransitionSettings): number {
  if (t.manual === 'short') return t.shortCrossfadeMs / 1000;
  return t.manual === 'full' ? t.crossfadeSeconds : 0;
}

/** Crossfades and the seek fade run on the decks' Web Audio gains; a pause fade doesn't. */
export function needsGraph(t: TransitionSettings): boolean {
  return t.auto !== 'off' || t.manual !== 'off' || t.seekFade;
}

/** Equal power: the two decks' energy sums to a constant, so the middle doesn't dip. */
export function fadeCurve(direction: 'in' | 'out', steps = 64): Float32Array {
  const curve = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    curve[i] = direction === 'in' ? Math.sin((t * Math.PI) / 2) : Math.cos((t * Math.PI) / 2);
  }
  return curve;
}
