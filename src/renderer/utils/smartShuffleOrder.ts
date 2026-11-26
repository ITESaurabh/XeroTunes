/**
 * Smart Shuffle's ordering: a shuffle that leans toward tracks that feel and
 * sound like the ones the listener stayed on and away from the ones they
 * skipped, and leans harder the longer they keep skipping. Pure, so
 * smartShuffleOrder.check.ts runs it under Node.
 *
 * A track is compared two ways: where it sits on the arousal x valence map
 * (moodScore.ts, lyrics included), and its MusiCNN embedding (moodFeatures.ts)
 * with the library's mean taken off. On one listener's labels, the five nearest
 * tracks by the embedding shared the listener's mood quadrant 46% of the time,
 * against 26% by chance.
 *
 * The numbers below were picked on simulated sessions over those labels
 * (November 2026), with arousal and valence predicted out-of-fold so no label
 * graded its own fit. A listener holding one mood skipped about 22 of 30
 * tracks on a plain shuffle, 17.7 comparing sound alone, and 15.1 with feel.
 */

export interface Profile {
  /** MusiCNN embedding with the library mean taken off: how it sounds. */
  sound: Float32Array;
  /** Arousal and valence as library z-scores: how it feels. Null without mood outputs. */
  feel: readonly [number, number] | null;
}

export interface Signal {
  track: Profile;
  /** Above zero for a stay, below for a skip; the size is how sure the signal is. */
  weight: number;
}

/** Signals older than this are forgotten: a mood is a recent thing. */
export const MAX_SIGNALS = 12;
/** Each older stay counts this much less than the one after it. */
const LIKE_DECAY = 0.85;
/**
 * Skips fade faster than stays: a run of skips should push away from those
 * tracks without wiping out the last thing the listener did enjoy.
 */
const SKIP_DECAY = 0.6;
/**
 * How many upcoming tracks are put in taste order when the listener is settled.
 * The queue is already shuffled, so these are a random sample of it and the
 * best of them is a lean, not the library's extreme.
 */
const WINDOW = 60;
/**
 * Every skip in a row doubles the reach, up to this many times: someone
 * skipping again and again is being lost, and finding a track they stay on
 * matters more than variety. Sorting the whole queue was tried and buried
 * everything like the skipped tracks at the very end, hence the cap.
 */
const MAX_DOUBLINGS = 3;

export function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
}

/** Share of `similarity` that comes from feel rather than sound. */
const FEEL_WEIGHT = 0.7;
/**
 * In library standard deviations. Wide on purpose: "nearer is better" across
 * the whole map beat a tight "same spot or nothing" (1.5 and under) in simulation.
 */
const FEEL_SPREAD = 3;

/** -1..1. */
export function similarity(a: Profile, b: Profile): number {
  const sound = cosine(a.sound, b.sound);
  if (!a.feel || !b.feel) return sound;
  const d2 = (a.feel[0] - b.feel[0]) ** 2 + (a.feel[1] - b.feel[1]) ** 2;
  const feel = 2 * Math.exp(-d2 / (2 * FEEL_SPREAD ** 2)) - 1;
  return FEEL_WEIGHT * feel + (1 - FEEL_WEIGHT) * sound;
}

/** Z-scores make both mood axes spread alike, so a map distance means the same in any library. */
export function profilesOf<K>(
  rows: { id: K; sound: number[]; feel: readonly [number, number] | null }[]
): Map<K, Profile> {
  if (!rows.length) return new Map();
  const mean = new Float64Array(rows[0].sound.length);
  for (const { sound } of rows) sound.forEach((x, i) => (mean[i] += x / rows.length));
  const felt = rows.flatMap(r => (r.feel ? [r.feel] : []));
  const axis = (k: 0 | 1) => {
    const m = felt.reduce((s, f) => s + f[k], 0) / (felt.length || 1);
    const sd = Math.sqrt(felt.reduce((s, f) => s + (f[k] - m) ** 2, 0) / (felt.length || 1));
    return (x: number) => (x - m) / (sd || 1);
  };
  const [za, zv] = [axis(0), axis(1)];
  return new Map(
    rows.map(r => [
      r.id,
      {
        sound: Float32Array.from(r.sound, (x, i) => x - mean[i]),
        feel: r.feel ? ([za(r.feel[0]), zv(r.feel[1])] as const) : null,
      },
    ])
  );
}

/**
 * Above zero: closer to what was stayed on than to what was skipped.
 * `signals` runs oldest to newest. Dividing by at least one keeps a lone weak or
 * old signal weak.
 */
export function tasteScore(track: Profile, signals: Signal[]): number {
  let like = 0;
  let likeWeights = 0;
  let skip = 0;
  let skipWeights = 0;
  signals.forEach((s, i) => {
    const age = signals.length - 1 - i;
    const sim = similarity(track, s.track);
    if (s.weight > 0) {
      const w = LIKE_DECAY ** age * s.weight;
      like += w * sim;
      likeWeights += w;
    } else {
      const w = SKIP_DECAY ** age * -s.weight;
      skip += w * sim;
      skipWeights += w;
    }
  });
  return like / Math.max(likeWeights, 1) - skip / Math.max(skipWeights, 1);
}

export function skipStreak(signals: Signal[]): number {
  let streak = 0;
  for (let i = signals.length - 1; i >= 0 && signals[i].weight < 0; i--) streak++;
  return streak;
}

export interface TrackHistory {
  stays: number;
  skips: number;
}

// ponytail: how much a track's own record counts beside how it feels and sounds, where
// taste runs about -1..1. A guess: no listening history existed to fit it on.
// Spotify's skip-prediction challenge found past skips the strongest predictor,
// so raise it once there is data to check against.
const HISTORY_WEIGHT = 0.3;
/** Reactions it takes for a track's record to count at half strength, so one skip isn't a verdict. */
const HISTORY_HALF = 2;

/** -1 for a track always skipped, 1 for one always stayed on, near 0 with little history. */
export function historyScore(history: TrackHistory | null | undefined): number {
  if (!history) return 0;
  return (history.stays - history.skips) / (history.stays + history.skips + HISTORY_HALF);
}

/**
 * `items` in shuffled order, with the next ones reordered best first: WINDOW of
 * them, doubled for each skip in a row. A track without a profile or a record is
 * neutral. Everything past that keeps its place.
 */
export function rerank<T>(
  items: T[],
  profileOf: (_item: T) => Profile | null | undefined,
  signals: Signal[],
  historyOf: (_item: T) => TrackHistory | null | undefined = () => null
): T[] {
  const reach = WINDOW * 2 ** Math.min(skipStreak(signals), MAX_DOUBLINGS);
  const scored = items.slice(0, reach).map(item => {
    const profile = profileOf(item);
    const taste = profile ? tasteScore(profile, signals) : 0;
    return { item, score: taste + HISTORY_WEIGHT * historyScore(historyOf(item)) };
  });
  // Array.prototype.sort is stable, so equal scores keep their shuffled order.
  scored.sort((x, y) => y.score - x.score);
  return [...scored.map(e => e.item), ...items.slice(reach)];
}

/** Ticks run about once a second while playing; a longer gap is a pause, and a seek during it isn't listening. */
const MAX_TICK_GAP = 10;

/** Capped at the time that passed, so a seek forward adds nothing. */
export function heardBetween(from: number, to: number, elapsed: number): number {
  return Math.max(0, Math.min(to - from, elapsed, MAX_TICK_GAP));
}

// ponytail: 90 s is a guess at "held on to it"; fit it once listening history
// records seconds heard alongside the verdict.
const STAY_SECONDS = 90;

/**
 * Seconds heard decide it, not where the playhead was: a listener who isn't
 * sold jumps around to judge a track. A track that played out after a short
 * listen is neither a stay nor a skip.
 */
export function signalOf(
  heard: number,
  position: number,
  duration: number,
  wentToNext: boolean
): number | null {
  if (!(duration > 0)) return null;
  const stayAt = Math.min(duration / 2, STAY_SECONDS);
  if (heard >= stayAt) return 1;
  const playedOut = position >= duration - 2;
  if (wentToNext && !playedOut && heard < stayAt * 0.6) return -(1 - heard / (stayAt * 1.2));
  return null;
}
