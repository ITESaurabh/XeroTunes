/** 'albums' crossfades everything except a song running into the next song of the same album. */
export type AutoCrossfade = 'off' | 'all' | 'albums' | 'shuffle';
export type ManualCrossfade = 'off' | 'short' | 'full';

export interface TransitionSettings {
  auto: AutoCrossfade;
  crossfadeSeconds: number;
  manual: ManualCrossfade;
  shortCrossfadeMs: number;
  pauseFade: boolean;
  pauseFadeMs: number;
  seekFade: boolean;
  seekFadeMs: number;
}

/** Defaults keep what playback did before these were settings: gapless, a 500 ms pause fade. */
export const DEFAULT_TRANSITION_SETTINGS: TransitionSettings = {
  auto: 'off',
  crossfadeSeconds: 6,
  manual: 'off',
  shortCrossfadeMs: 300,
  pauseFade: true,
  pauseFadeMs: 500,
  seekFade: false,
  seekFadeMs: 100,
};

type NumberKey = 'crossfadeSeconds' | 'shortCrossfadeMs' | 'pauseFadeMs' | 'seekFadeMs';

export const TRANSITION_RANGES: Record<NumberKey, { min: number; max: number; step: number }> = {
  crossfadeSeconds: { min: 1, max: 12, step: 0.5 },
  shortCrossfadeMs: { min: 100, max: 1000, step: 50 },
  pauseFadeMs: { min: 100, max: 2000, step: 50 },
  seekFadeMs: { min: 20, max: 500, step: 10 },
};

const AUTO: readonly AutoCrossfade[] = ['off', 'all', 'albums', 'shuffle'];
const MANUAL: readonly ManualCrossfade[] = ['off', 'short', 'full'];

function inRange(key: NumberKey, value: unknown): number {
  const { min, max, step } = TRANSITION_RANGES[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_TRANSITION_SETTINGS[key];
  return Math.min(max, Math.max(min, Math.round(value / step) * step));
}

/** Stored settings, from any version or a hand-edited file, as something playback can trust. */
export function parseTransitions(raw: unknown): TransitionSettings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<string, unknown>>;
  const d = DEFAULT_TRANSITION_SETTINGS;
  return {
    auto: AUTO.includes(r.auto as AutoCrossfade) ? (r.auto as AutoCrossfade) : d.auto,
    crossfadeSeconds: inRange('crossfadeSeconds', r.crossfadeSeconds),
    manual: MANUAL.includes(r.manual as ManualCrossfade) ? (r.manual as ManualCrossfade) : d.manual,
    shortCrossfadeMs: inRange('shortCrossfadeMs', r.shortCrossfadeMs),
    pauseFade: typeof r.pauseFade === 'boolean' ? r.pauseFade : d.pauseFade,
    pauseFadeMs: inRange('pauseFadeMs', r.pauseFadeMs),
    seekFade: typeof r.seekFade === 'boolean' ? r.seekFade : d.seekFade,
    seekFadeMs: inRange('seekFadeMs', r.seekFadeMs),
  };
}
