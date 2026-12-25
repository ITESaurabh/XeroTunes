/**
 * The player's Web Audio graph: each deck → its loudness gain → its crossfade
 * gain → a shared bus → the ten bands in eqMath, or straight out when the EQ is
 * off. Both decks stay connected, so a crossfade hears them together. Routing an
 * element into Web Audio can't be undone, so nothing is wired until the EQ,
 * crossfade or normalisation is first switched on; a user who never touches them
 * plays straight from the element as before.
 *
 * Once wired, Chromium still applies the element's volume and muted flag to the
 * source node, so fades, mute, casting and anything else that silences the
 * element keep working. The element's own setSinkId no longer reaches the
 * speakers, though; the output device is set on the context instead.
 */
import { EQ_Q, EqualizerSettings } from '../../config/equalizer';
import {
  BANDS,
  BASS_HIGHPASS,
  BASS_PEAK,
  BUTTERWORTH_Q_DB,
  CURVE_FREQS,
  responseDb,
  solveGains,
} from './eqMath';
import { fadeCurve } from './deckMix';

interface Graph {
  ctx: AudioContext;
  /** Both decks meet here; only its output is rerouted when the EQ toggles. */
  bus: GainNode;
  /** Headroom gain ahead of the filters. */
  input: GainNode;
  filters: BiquadFilterNode[];
  /** Head of highpass → bass peak → limiter; the last filter feeds it while bass is up. */
  bassIn: BiquadFilterNode;
  bass: BiquadFilterNode;
  limiter: DynamicsCompressorNode;
}

interface Deck {
  level: GainNode;
  fade: GainNode;
}

let graph: Graph | null = null;
let sinkId = 'default';
let eqNow: EqualizerSettings | null = null;
// Wired once per element: creating a second source for the same element throws.
const decks = new WeakMap<HTMLAudioElement, Deck>();
// A running context renders silence nonstop (~8% of a core), so it sleeps after this long paused.
const SLEEP_AFTER_MS = 10_000;
const playing = new Set<HTMLAudioElement>();
let sleep: ReturnType<typeof setTimeout> | undefined;

// '' is Chromium's spelling of the system default sink; lib.dom predates the method.
const sink = (c: AudioContext, id: string): Promise<void> =>
  (c as AudioContext & { setSinkId: (_id: string) => Promise<void> }).setSinkId(
    id === 'default' ? '' : id
  );

// Device vanished: fall back to the system default so music keeps playing.
const sinkOrDefault = (c: AudioContext, id: string): void =>
  void sink(c, id).catch(() => sink(c, 'default').catch(() => undefined));

function build(): Graph {
  const ctx = new AudioContext({ latencyHint: 'playback' });
  const bus = ctx.createGain();
  const input = ctx.createGain();
  const filters = BANDS.map(band => {
    const f = ctx.createBiquadFilter();
    f.type = band.type;
    f.frequency.value = band.frequency;
    f.Q.value = EQ_Q;
    return f;
  });
  filters.reduce<AudioNode>((prev, next) => prev.connect(next), input);

  const bassIn = ctx.createBiquadFilter();
  bassIn.type = BASS_HIGHPASS.type;
  bassIn.frequency.value = BASS_HIGHPASS.frequency;
  bassIn.Q.value = BUTTERWORTH_Q_DB;
  const bass = ctx.createBiquadFilter();
  bass.type = BASS_PEAK.type;
  bass.frequency.value = BASS_PEAK.frequency;
  bass.Q.value = BASS_PEAK.q ?? EQ_Q;
  // Bass isn't counted in the headroom gain: a static cut that size would drop the
  // whole track by up to 15 dB. Like Android's bass engine, it keeps the level and
  // only pulls peaks down.
  // ponytail: a compressor at ratio 20 stands in for a limiter; its 3 ms attack lets
  // the first transient through. Swap in an AudioWorklet look-ahead limiter if that clicks.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  bassIn.connect(bass).connect(limiter).connect(ctx.destination);

  sinkOrDefault(ctx, sinkId);
  return { ctx, bus, input, filters, bassIn, bass, limiter };
}

function wire(audio: HTMLAudioElement): Deck {
  if (!graph) {
    graph = build();
    route(eqNow);
  }
  const { ctx, bus } = graph;
  let deck = decks.get(audio);
  if (!deck) {
    deck = { level: ctx.createGain(), fade: ctx.createGain() };
    ctx.createMediaElementSource(audio).connect(deck.level).connect(deck.fade).connect(bus);
    decks.set(audio, deck);
    // A context made before any user gesture can start suspended, and a
    // suspended context plays the element as silence.
    audio.addEventListener('play', () => {
      playing.add(audio);
      clearTimeout(sleep);
      if (ctx.state === 'suspended') void ctx.resume();
    });
    audio.addEventListener('pause', () => {
      playing.delete(audio);
      sleepWhenIdle(ctx);
    });
    // Wired at launch, before anything plays, so a 'pause' may never come.
    if (audio.paused) sleepWhenIdle(ctx);
    else {
      // Wired mid-song (a normalisation gain landing after play()): no 'play' is coming either.
      playing.add(audio);
      if (ctx.state === 'suspended') void ctx.resume();
    }
  }
  return deck;
}

function sleepWhenIdle(ctx: AudioContext): void {
  clearTimeout(sleep);
  // a.paused, not the set's size: a failed play() may never send 'pause'.
  sleep = setTimeout(() => {
    if (![...playing].some(a => !a.paused)) void ctx.suspend();
  }, SLEEP_AFTER_MS);
}

function route(eq: EqualizerSettings | null): void {
  if (!graph) return;
  const { ctx, bus, input, filters, bassIn, bass, limiter } = graph;
  bus.disconnect();
  if (!eq?.enabled) {
    // Off is a straight wire, not ten filters at 0 dB.
    bus.connect(ctx.destination);
    return;
  }
  const gains = solveGains(eq.gains, ctx.sampleRate);
  gains.forEach((db, i) => {
    if (filters[i]) filters[i].gain.value = db;
  });
  // Headroom for the loudest point of the combined curve, not the tallest slider:
  // neighbouring boosts sum past any one of them. Above Nyquist there's nothing to measure.
  const audible = CURVE_FREQS.filter(f => f < ctx.sampleRate / 2);
  const peak = Math.max(0, ...responseDb(gains, audible, ctx.sampleRate));
  const preamp = Number.isFinite(eq.preamp) ? eq.preamp : 0;
  input.gain.value = 10 ** ((preamp - peak) / 20);
  // At 0 the stage leaves the chain, so its highpass and limiter don't colour plain EQ.
  const tail = filters[filters.length - 1];
  tail.disconnect();
  if (eq.bass > 0) {
    bass.gain.value = eq.bass;
    tail.connect(bassIn);
  } else if (preamp > peak) {
    // A net boost can pass full scale; the limiter squashes it instead of clipping.
    tail.connect(limiter);
  } else {
    tail.connect(ctx.destination);
  }
  bus.connect(input);
}

export function applyEqualizer(audio: HTMLAudioElement | null, eq: EqualizerSettings): void {
  eqNow = eq;
  if (!audio || (!eq.enabled && !graph)) return;
  wire(audio);
  route(eq);
}

/** Routes the deck through the graph, building it on first use. Can't be undone. */
export function wireDeck(audio: HTMLAudioElement): void {
  wire(audio);
}

/** Loudness normalisation for whatever the deck holds. Doesn't build the graph to set unity. */
export function setDeckLevel(audio: HTMLAudioElement, db: number): void {
  if (!graph && db === 0) return;
  const gain = 10 ** (db / 20);
  const { level } = wire(audio);
  level.gain.cancelScheduledValues(0);
  // A short glide on a playing deck, so a gain that lands after play() doesn't click.
  if (audio.paused) level.gain.value = gain;
  else level.gain.setTargetAtTime(gain, level.context.currentTime, 0.05);
}

/** Moves a wired deck's crossfade gain to `to` over `seconds`, dropping any ramp in progress. */
export function fadeDeck(audio: HTMLAudioElement, to: number, seconds = 0, from?: number): void {
  const deck = decks.get(audio);
  if (!deck) return;
  const { gain, context } = deck.fade;
  const now = context.currentTime;
  // `gain.value` lags anything scheduled since the last render quantum; pass `from` to start past that.
  from ??= gain.value;
  gain.cancelScheduledValues(0);
  gain.setValueAtTime(from, now);
  if (seconds > 0) gain.linearRampToValueAtTime(to, now + seconds);
  else gain.setValueAtTime(to, now);
}

/** Back to full, dropping any crossfade ramp the deck was left on. */
export function resetDeckFade(audio: HTMLAudioElement): void {
  fadeDeck(audio, 1);
}

/** Ramps `from` out and `to` in over `seconds` on the audio clock, so a throttled window can't stall it. */
export function crossfade(from: HTMLAudioElement, to: HTMLAudioElement, seconds: number): void {
  const { fade } = wire(from);
  const out = fade.gain;
  const into = wire(to).fade.gain;
  const now = fade.context.currentTime;
  // setValueCurveAtTime throws on any overlapping event.
  out.cancelScheduledValues(0);
  into.cancelScheduledValues(0);
  out.setValueCurveAtTime(fadeCurve('out'), now, seconds);
  into.setValueCurveAtTime(fadeCurve('in'), now, seconds);
}

export function setEqualizerSink(deviceId: string): void {
  sinkId = deviceId;
  if (graph) sinkOrDefault(graph.ctx, deviceId);
}
