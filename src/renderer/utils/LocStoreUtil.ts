import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  QueueState,
  ThemeMode,
  ThemeSettings,
  PlaybackSettings,
  PlaybackRepeatMode,
  Normalization,
  LibrarySettings,
  ViewSettings,
  FolderViewSettings,
  FolderViewKey,
  TitleBarStyle,
  LrclibLookup,
  clampWindowScale,
  DEFAULT_CAST_VOLUME,
  type LeftMenuSettings,
} from '../../config/app_settings';
import {
  AMETHYST,
  AppTheme,
  BUILT_IN_THEMES,
  isBuiltInTheme,
  parseTheme,
} from '../../config/theme';
import {
  DEFAULT_SURROUND_SETTINGS,
  SURROUND_OUTPUT_ID,
  SurroundDevice,
  SurroundSettings,
} from '../../config/surround';
import {
  DEFAULT_EQUALIZER_SETTINGS,
  EQ_BANDS,
  EqualizerSettings,
  TEMPO_MAX,
  TEMPO_MIN,
} from '../../config/equalizer';
import { parseTransitions, type TransitionSettings } from '../../config/transitions';
import { volumeGain, volumePosition } from './deckMix';
import type { SavedPosition } from './listenPoints';

const QUEUE_STATE_KEY = 'queueState';
const { ipcRenderer } = window.require('electron');

function readQueueState(): QueueState | null {
  try {
    const raw = localStorage.getItem(QUEUE_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as QueueState;
  } catch {
    return null;
  }
}

function writeQueueState(state: QueueState | null): void {
  if (state === null) {
    localStorage.removeItem(QUEUE_STATE_KEY);
  } else {
    localStorage.setItem(QUEUE_STATE_KEY, JSON.stringify(state));
  }
}

export function resetApp(): void {
  ipcRenderer.sendSync('write-app-settings-sync', DEFAULT_APP_SETTINGS);
  writeQueueState(null);
}

export function getOnboardingComplete(): boolean {
  try {
    return ipcRenderer.sendSync('get-onboarding-status') === true;
  } catch {
    // On error, skip onboarding rather than trapping the user in it.
    return true;
  }
}

export function completeOnboarding(meta?: { skipped?: boolean }): void {
  try {
    ipcRenderer.sendSync('complete-onboarding', meta ?? {});
  } catch {
    /* ignore */
  }
}

export function resetOnboarding(): void {
  try {
    ipcRenderer.sendSync('reset-onboarding');
  } catch {
    /* ignore */
  }
}

function parseSettingsObject(raw: unknown): AppSettings {
  if (!raw) return DEFAULT_APP_SETTINGS;

  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      return DEFAULT_APP_SETTINGS;
    }
  }

  if (typeof raw !== 'object' || raw === null) {
    return DEFAULT_APP_SETTINGS;
  }

  const parsed = raw as Partial<AppSettings>;
  return {
    ...DEFAULT_APP_SETTINGS,
    ...parsed,
    theme: {
      ...DEFAULT_APP_SETTINGS.theme,
      ...(parsed.theme ?? {}),
    },
    playback: {
      ...DEFAULT_APP_SETTINGS.playback,
      ...(parsed.playback ?? {}),
    },
    library: {
      ...DEFAULT_APP_SETTINGS.library,
      ...(parsed.library ?? {}),
    },
    views: {
      folders: {
        ...DEFAULT_APP_SETTINGS.views.folders,
        ...(parsed.views?.folders ?? {}),
      },
      folderHierarchy: {
        ...DEFAULT_APP_SETTINGS.views.folderHierarchy,
        ...(parsed.views?.folderHierarchy ?? {}),
      },
    },
  };
}

export function getSettings(): AppSettings {
  const settings = ipcRenderer.sendSync('read-app-settings-sync');
  return parseSettingsObject(settings);
}

export function setSettings(settings: AppSettings): void {
  ipcRenderer.sendSync('write-app-settings-sync', settings);
}

export function updateSettings(update: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const nextSettings: AppSettings = {
    ...current,
    ...update,
    theme: {
      ...current.theme,
      ...(update.theme ?? {}),
    },
    playback: {
      ...current.playback,
      ...(update.playback ?? {}),
    },
    library: {
      ...current.library,
      ...(update.library ?? {}),
    },
    views: {
      folders: {
        ...current.views.folders,
        ...(update.views?.folders ?? {}),
      },
      folderHierarchy: {
        ...current.views.folderHierarchy,
        ...(update.views?.folderHierarchy ?? {}),
      },
    },
  };
  setSettings(nextSettings);
  return nextSettings;
}

export function setThemeMode(themeMode: ThemeMode): void {
  updateSettings({ theme: { ...getSettings().theme, mode: themeMode } });
}

export function setThemeSettings(update: Partial<ThemeSettings>): ThemeSettings {
  const currentTheme = getSettings().theme;
  const nextTheme = { ...currentTheme, ...update };
  updateSettings({ theme: nextTheme });
  return nextTheme;
}

export function setTheme(themeMode: ThemeMode): void {
  setThemeMode(themeMode);
}

export function getThemeMode(): ThemeMode {
  return getSettings().theme.mode;
}

export function getThemeSettings(): ThemeSettings {
  return getSettings().theme;
}

export function getPlaybackSettings(): PlaybackSettings {
  return getSettings().playback;
}

/**
 * Slider position for the current output device, or the shared one when perDeviceVolume is
 * off. Saved as the linear gain in percent, as before the slider had a curve, so a saved
 * volume plays as loud as it did and older builds still read it.
 */
export function getVolumeLevel(): number {
  const playback = getPlaybackSettings();
  let saved = playback.volumeLevel;
  if (playback.perDeviceVolume) {
    const perDevice = playback.deviceVolumeLevels?.[playback.audioOutputDeviceId];
    saved = typeof perDevice === 'number' ? perDevice : DEFAULT_APP_SETTINGS.playback.volumeLevel;
  }
  return Math.round(volumePosition(saved / 100));
}

export function setVolumeLevel(position: number): void {
  const val = Math.round(volumeGain(position) * 1e6) / 1e4;
  const playback = getPlaybackSettings();
  if (playback.perDeviceVolume) {
    updateSettings({
      playback: {
        ...playback,
        deviceVolumeLevels: {
          ...playback.deviceVolumeLevels,
          [playback.audioOutputDeviceId]: val,
        },
      },
    });
  } else {
    updateSettings({ playback: { ...playback, volumeLevel: val } });
  }
}

export function getCastVolumeLevel(deviceId: string): number {
  const levels = getPlaybackSettings().castVolumeLevels ?? {};
  const val = levels[deviceId];
  return typeof val === 'number' ? val : DEFAULT_CAST_VOLUME;
}

export function setCastVolumeLevel(deviceId: string, val: number): void {
  const playback = getPlaybackSettings();
  updateSettings({
    playback: {
      ...playback,
      castVolumeLevels: { ...(playback.castVolumeLevels ?? {}), [deviceId]: val },
    },
  });
}

export function getPerDeviceVolumeEnabled(): boolean {
  return getPlaybackSettings().perDeviceVolume;
}

export function setPerDeviceVolumeEnabled(enabled: boolean): void {
  updateSettings({ playback: { ...getPlaybackSettings(), perDeviceVolume: enabled } });
}

export function getPlaybackShuffle(): boolean {
  return getPlaybackSettings().shuffle;
}

export function setPlaybackShuffle(shuffle: boolean): void {
  updateSettings({ playback: { ...getPlaybackSettings(), shuffle } });
}

export function getPlaybackRepeatMode(): PlaybackRepeatMode {
  return getPlaybackSettings().repeatMode;
}

export function setPlaybackRepeatMode(repeatMode: PlaybackRepeatMode): void {
  updateSettings({ playback: { ...getPlaybackSettings(), repeatMode } });
}

export function getPauseOnAudioOutputChange(): boolean {
  return getPlaybackSettings().pauseOnAudioOutputChange;
}

export function setPauseOnAudioOutputChange(enabled: boolean): void {
  updateSettings({ playback: { ...getPlaybackSettings(), pauseOnAudioOutputChange: enabled } });
}

export function getAvoidRecentInShuffle(): boolean {
  return getPlaybackSettings().avoidRecentInShuffle;
}

export function setAvoidRecentInShuffle(enabled: boolean): void {
  updateSettings({ playback: { ...getPlaybackSettings(), avoidRecentInShuffle: enabled } });
}

export function getSleepFadeOut(): boolean {
  return getPlaybackSettings().sleepFadeOut;
}

export function setSleepFadeOut(enabled: boolean): void {
  updateSettings({ playback: { ...getPlaybackSettings(), sleepFadeOut: enabled } });
}

/** No detail; PlayBar re-reads transitions and normalisation. */
export const PLAYBACK_MIX_EVENT = 'xt-playback-mix-change';

export function getTransitionSettings(): TransitionSettings {
  return parseTransitions(getPlaybackSettings().transitions);
}

export function setTransitionSettings(transitions: TransitionSettings): void {
  updateSettings({ playback: { ...getPlaybackSettings(), transitions } });
  window.dispatchEvent(new Event(PLAYBACK_MIX_EVENT));
}

export function getNormalization(): Normalization {
  const n = getPlaybackSettings().normalization;
  return n === 'track' || n === 'album' || n === 'auto' ? n : 'off';
}

export function setNormalization(normalization: Normalization): void {
  updateSettings({ playback: { ...getPlaybackSettings(), normalization } });
  window.dispatchEvent(new Event(PLAYBACK_MIX_EVENT));
}

const LOUDNESS_TARGETS: readonly number[] = [-18, -16, -14];

export function getLoudnessTarget(): number {
  const t = getPlaybackSettings().loudnessTarget;
  return LOUDNESS_TARGETS.includes(t) ? t : DEFAULT_APP_SETTINGS.playback.loudnessTarget;
}

export function setLoudnessTarget(loudnessTarget: number): void {
  updateSettings({ playback: { ...getPlaybackSettings(), loudnessTarget } });
  window.dispatchEvent(new Event(PLAYBACK_MIX_EVENT));
}

// Nothing above 0: with no peak known, a boost could clip.
export const UNTAGGED_GAIN_RANGE = { min: -15, max: 0, step: 1 };

export function getUntaggedGain(): number {
  const v = getPlaybackSettings().untaggedGainDb;
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    return DEFAULT_APP_SETTINGS.playback.untaggedGainDb;
  }
  return Math.min(UNTAGGED_GAIN_RANGE.max, Math.max(UNTAGGED_GAIN_RANGE.min, v));
}

export function setUntaggedGain(untaggedGainDb: number): void {
  updateSettings({ playback: { ...getPlaybackSettings(), untaggedGainDb } });
  window.dispatchEvent(new Event(PLAYBACK_MIX_EVENT));
}

export const AUDIO_OUTPUT_DEVICE_EVENT = 'xt-audio-output-device-change';

export const CAST_STOP_EVENT = 'xt-cast-stop';

export const PLAYBACK_ERROR_EVENT = 'xt-playback-error';

// Transport lives in PlayBar; controls rendered elsewhere (vinyl mode) reach it through these.
export const PLAYBACK_TOGGLE_EVENT = 'xt-playback-toggle';

/** detail: volume 0-100 */
export const VOLUME_CHANGE_EVENT = 'xt-volume-change';

/** detail: { position, duration } seconds, once a second while playing. */
export const PLAYBACK_TICK_EVENT = 'xt-playback-tick';

/**
 * A hand on the deck. 'prime' decodes `uri` for scratching ahead of time;
 * 'hold' lifts the sound off the element; 'move' drags the record by `seconds`
 * of groove at `rate` × normal speed (negative = backwards); 'scrub' drops the
 * needle at `fraction` of the track; 'release' lets go and playback resumes
 * from wherever the groove ended up.
 */
export const PLAYBACK_SCRATCH_EVENT = 'xt-playback-scratch';
export interface ScratchDetail {
  phase: 'prime' | 'hold' | 'move' | 'scrub' | 'release';
  uri?: string;
  seconds?: number;
  rate?: number;
  fraction?: number;
  /** On 'release': the arm was set down on the record (start) or lifted clear of it (stop). */
  play?: boolean;
}

/** detail: EqualizerSettings. Fired live while a slider drags; saved only by setEqualizerSettings. */
export const EQUALIZER_EVENT = 'xt-equalizer-change';

export function getEqualizerSettings(): EqualizerSettings {
  const eq = getPlaybackSettings().equalizer;
  // Spread over the defaults so settings saved before bass existed still load.
  return Array.isArray(eq?.gains) && eq.gains.length === EQ_BANDS.length
    ? { ...DEFAULT_EQUALIZER_SETTINGS, ...eq }
    : DEFAULT_EQUALIZER_SETTINGS;
}

export function previewEqualizer(equalizer: EqualizerSettings): void {
  window.dispatchEvent(new CustomEvent(EQUALIZER_EVENT, { detail: equalizer }));
}

export function setEqualizerSettings(equalizer: EqualizerSettings): void {
  updateSettings({ playback: { ...getPlaybackSettings(), equalizer } });
  previewEqualizer(equalizer);
}

/** detail: playback rate. Fired live while the slider drags; saved only by setTempo. */
export const TEMPO_EVENT = 'xt-tempo-change';

export function getTempo(): number {
  const t = getPlaybackSettings().tempo;
  return typeof t === 'number' && t >= TEMPO_MIN && t <= TEMPO_MAX ? t : 1;
}

export function previewTempo(tempo: number): void {
  window.dispatchEvent(new CustomEvent(TEMPO_EVENT, { detail: tempo }));
}

export function setTempo(tempo: number): void {
  updateSettings({ playback: { ...getPlaybackSettings(), tempo } });
  previewTempo(tempo);
}

export function getAudioOutputDeviceId(): string {
  const id = getPlaybackSettings().audioOutputDeviceId;
  return id === SURROUND_OUTPUT_ID && !isSurroundAvailable() ? 'default' : id;
}

export function setAudioOutputDeviceId(deviceId: string): void {
  updateSettings({ playback: { ...getPlaybackSettings(), audioOutputDeviceId: deviceId } });
  window.dispatchEvent(new CustomEvent(AUDIO_OUTPUT_DEVICE_EVENT, { detail: deviceId }));
}

export function getSurroundBeta(): boolean {
  return getPlaybackSettings().surroundBeta;
}

export function setSurroundBeta(enabled: boolean): void {
  const playback = getPlaybackSettings();
  updateSettings({ playback: { ...playback, surroundBeta: enabled } });
  // Sent even when unchanged: turning the beta on revives a saved surround output.
  const id = playback.audioOutputDeviceId;
  setAudioOutputDeviceId(!enabled && id === SURROUND_OUTPUT_ID ? 'default' : id);
}

export function isSurroundAvailable(): boolean {
  return getSurroundBeta() && getSurroundSettings().rear !== null;
}

export function getSurroundSettings(): SurroundSettings {
  const surround = getPlaybackSettings().surround;
  // Rejects settings written by earlier shapes of this object.
  return typeof surround.front === 'object' && typeof surround.preset === 'string'
    ? surround
    : DEFAULT_SURROUND_SETTINGS;
}

export const SURROUND_EVENT = 'xt-surround-change';

export function setSurroundSettings(surround: SurroundSettings): void {
  updateSettings({ playback: { ...getPlaybackSettings(), surround } });
  window.dispatchEvent(new Event(SURROUND_EVENT));
}

/**
 * Saved surround ids have stopped matching any output across a restart; the
 * cause wasn't found (the dev origin is fixed and the profile keeps its
 * device-id salt). A device whose id is gone but whose label matches exactly
 * one output moves to that output's id.
 */
export function healSurroundDeviceIds(devices: MediaDeviceInfo[]): void {
  const outputs = devices.filter(d => d.kind === 'audiooutput');
  const heal = (d: SurroundDevice): SurroundDevice => {
    if (!d.label || outputs.some(o => o.deviceId === d.deviceId)) return d;
    const found = outputs.filter(o => o.label === d.label);
    return found.length === 1 ? { ...d, deviceId: found[0].deviceId } : d;
  };
  const s = getSurroundSettings();
  const front = heal(s.front);
  const rear = s.rear && heal(s.rear);
  if (front !== s.front || rear !== s.rear) setSurroundSettings({ ...s, front, rear });
}

export function getLibrarySettings(): LibrarySettings {
  return getSettings().library;
}

export function setLibrarySettings(update: Partial<LibrarySettings>): LibrarySettings {
  const current = getLibrarySettings();
  const next = { ...current, ...update };
  updateSettings({ library: next });
  return next;
}

export function getMultiArtistSeparators(): string[] {
  return getLibrarySettings().multiArtistSeparators;
}

export function setMultiArtistSeparators(separators: string[]): void {
  setLibrarySettings({ multiArtistSeparators: separators });
}

export function getMultiArtistExceptions(): string[] {
  return getLibrarySettings().multiArtistExceptions;
}

export function setMultiArtistExceptions(exceptions: string[]): void {
  setLibrarySettings({ multiArtistExceptions: exceptions });
}

export function getWatchFolders(): boolean {
  return getLibrarySettings().watchFolders;
}

export function setWatchFolders(enabled: boolean): void {
  setLibrarySettings({ watchFolders: enabled });
  ipcRenderer.send('sync-folder-watch');
}

export function setQueueState(
  queue: unknown[],
  queueIndex: number,
  track: unknown,
  queueSource?: string | null
): void {
  writeQueueState({ queue, queueIndex, track, queueSource: queueSource ?? null });
}

export function getQueueState(): QueueState | null {
  return readQueueState();
}

const POSITION_KEY = 'playbackPosition';

export function getSavedPosition(): SavedPosition | null {
  try {
    const v = JSON.parse(localStorage.getItem(POSITION_KEY) ?? 'null');
    return v && typeof v.uri === 'string' && Number.isFinite(v.at) ? v : null;
  } catch {
    return null;
  }
}

export function setSavedPosition(pos: SavedPosition): void {
  localStorage.setItem(POSITION_KEY, JSON.stringify(pos));
}

export function getOverlayEnabled(): boolean {
  return getSettings().overlayEnabled;
}

export function setOverlayEnabled(enabled: boolean): void {
  updateSettings({ overlayEnabled: enabled });
}

export function getStartInVinylMode(): boolean {
  return getSettings().startInVinylMode;
}

export function setStartInVinylMode(enabled: boolean): void {
  updateSettings({ startInVinylMode: enabled });
}

export function getRememberWindow(): boolean {
  return getSettings().rememberWindow;
}

export function setRememberWindow(enabled: boolean): void {
  updateSettings({ rememberWindow: enabled });
}

export const LEFT_MENU_EVENT = 'xt-left-menu-change';

const stringIds = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

export function getLeftMenu(): LeftMenuSettings {
  const v = getSettings().leftMenu;
  if (!v) return DEFAULT_APP_SETTINGS.leftMenu;
  return { order: stringIds(v.order), hidden: stringIds(v.hidden) };
}

export function setLeftMenu(leftMenu: LeftMenuSettings): void {
  updateSettings({ leftMenu });
  window.dispatchEvent(new Event(LEFT_MENU_EVENT));
}

export function getCloseToTray(): boolean {
  return getSettings().closeToTray === true;
}

export function setCloseToTray(enabled: boolean): void {
  updateSettings({ closeToTray: enabled });
}

/** Main sends this when the tray menu flips Close to tray. */
export function onCloseToTrayChange(listener: (enabled: boolean) => void): () => void {
  const handler = (_e: unknown, enabled: unknown) => listener(enabled === true);
  ipcRenderer.on('close-to-tray', handler);
  return () => ipcRenderer.removeListener('close-to-tray', handler);
}

export function getQueueShowPlayed(): boolean {
  return getSettings().queueShowPlayed;
}

export function setQueueShowPlayed(enabled: boolean): void {
  updateSettings({ queueShowPlayed: enabled });
}

export function getShowTotalTime(): boolean {
  return getSettings().showTotalTime;
}

export function setShowTotalTime(enabled: boolean): void {
  updateSettings({ showTotalTime: enabled });
}

export function getDiscordEnabled(): boolean {
  return getSettings().discordPresenceEnabled;
}

export function setDiscordEnabled(enabled: boolean): void {
  updateSettings({ discordPresenceEnabled: enabled });
}

export function getArtistImageFetchingEnabled(): boolean {
  return getSettings().artistImageFetchingEnabled;
}

export function setArtistImageFetchingEnabled(enabled: boolean): void {
  updateSettings({ artistImageFetchingEnabled: enabled });
}

export function getLrclibLookup(): LrclibLookup {
  return getSettings().lrclibLookup;
}

export function setLrclibLookup(value: LrclibLookup): void {
  updateSettings({ lrclibLookup: value });
}

export function getMusicBrainzLookup(): boolean {
  return getSettings().musicBrainzLookup;
}

export function setMusicBrainzLookup(enabled: boolean): void {
  updateSettings({ musicBrainzLookup: enabled });
}

export function getCoverArtLookup(): boolean {
  return getSettings().coverArtLookup;
}

export function setCoverArtLookup(enabled: boolean): void {
  updateSettings({ coverArtLookup: enabled });
}

export function getTagManagerWrites(): { moreTags: boolean; musicBrainzIds: boolean } {
  const s = getSettings();
  return { moreTags: s.tagManagerMoreTags, musicBrainzIds: s.tagManagerMusicBrainzIds };
}

export function setTagManagerWrites(
  update: Partial<Pick<AppSettings, 'tagManagerMoreTags' | 'tagManagerMusicBrainzIds'>>
): void {
  updateSettings(update);
}

export function getMoodAnalysisEnabled(): boolean {
  return getSettings().moodAnalysisEnabled;
}

export function setMoodAnalysisEnabled(enabled: boolean): void {
  updateSettings({ moodAnalysisEnabled: enabled });
}

export function getMoodUseLyrics(): boolean {
  return getSettings().moodUseLyrics;
}

export function setMoodUseLyrics(enabled: boolean): void {
  updateSettings({ moodUseLyrics: enabled });
}

export function getMoodMultiThread(): boolean {
  return getSettings().moodMultiThread;
}

export function setMoodMultiThread(enabled: boolean): void {
  updateSettings({ moodMultiThread: enabled });
}

export function getSmartRecommendationsEnabled(): boolean {
  return getSettings().smartRecommendationsEnabled;
}

export function setSmartRecommendationsEnabled(enabled: boolean): void {
  updateSettings({ smartRecommendationsEnabled: enabled });
}

export function getSmartShuffleEnabled(): boolean {
  return getSettings().smartShuffleEnabled;
}

export function setSmartShuffleEnabled(enabled: boolean): void {
  updateSettings({ smartShuffleEnabled: enabled });
}

export function getPlaybackHistoryEnabled(): boolean {
  return getSettings().playbackHistoryEnabled;
}

export function setPlaybackHistoryEnabled(enabled: boolean): void {
  updateSettings({ playbackHistoryEnabled: enabled });
}

export function getPlaybackHistoryDays(): number {
  return getSettings().playbackHistoryDays;
}

export function setPlaybackHistoryDays(days: number): void {
  updateSettings({ playbackHistoryDays: days });
}

export function getStreamHistoryDays(): number {
  return getSettings().streamHistoryDays;
}

export function setStreamHistoryDays(days: number): void {
  updateSettings({ streamHistoryDays: days });
}

export const WINDOW_SCALE_EVENT = 'xt-window-scale';

export function getWindowScale(): number {
  return clampWindowScale(getSettings().windowScale);
}

export function setWindowScale(scale: number): number {
  const safe = clampWindowScale(scale);
  updateSettings({ windowScale: safe });
  ipcRenderer
    .invoke('set-window-scale', { scale: safe })
    .catch((err: unknown) => console.warn('Failed to apply window scale:', err));
  // The View menu changes the scale too, so views showing it cannot just read
  // it once on mount.
  window.dispatchEvent(new CustomEvent(WINDOW_SCALE_EVENT, { detail: safe }));
  return safe;
}

export function getAlwaysShowScrollbar(): boolean {
  return getSettings().theme.alwaysShowScrollbar;
}

export function setAlwaysShowScrollbar(enabled: boolean): boolean {
  return setThemeSettings({ alwaysShowScrollbar: enabled }).alwaysShowScrollbar;
}

export function getDisableAnimations(): boolean {
  return getSettings().theme.disableAnimations;
}

export function setDisableAnimations(enabled: boolean): boolean {
  return setThemeSettings({ disableAnimations: enabled }).disableAnimations;
}

export function getRippleEffect(): boolean {
  return getSettings().theme.rippleEffect;
}

export function setRippleEffect(enabled: boolean): boolean {
  return setThemeSettings({ rippleEffect: enabled }).rippleEffect;
}

export function getTitleBarStyle(): TitleBarStyle {
  return getSettings().theme.titleBarStyle;
}

export function setTitleBarStyle(style: TitleBarStyle): TitleBarStyle {
  const next = setThemeSettings({ titleBarStyle: style });
  const showNative = style === 'mac' || style === 'default';
  ipcRenderer
    .invoke('set-traffic-light-visibility', { visible: showNative })
    .catch((err: unknown) => console.warn('Failed to set traffic light visibility:', err));
  return next.titleBarStyle;
}

/** Built-in first, then user themes. Stored themes are re-validated: the file is editable. */
export function getAllThemes(): AppTheme[] {
  const stored = getSettings().theme.customThemes;
  const valid = (Array.isArray(stored) ? stored : []).flatMap(raw => {
    const parsed = parseTheme(raw);
    if (!('theme' in parsed)) return [];
    // Named before a built-in took the name: rename it rather than hide it.
    const { theme } = parsed;
    return [isBuiltInTheme(theme.name) ? { ...theme, name: `${theme.name} (custom)` } : theme];
  });
  return [...BUILT_IN_THEMES, ...valid];
}

export function getActiveTheme(): AppTheme {
  const { activeTheme } = getSettings().theme;
  return getAllThemes().find(t => t.name === activeTheme) ?? AMETHYST;
}

export function setActiveTheme(name: string): AppTheme {
  setThemeSettings({ activeTheme: name });
  return getActiveTheme();
}

/** Upsert by name, so editing a theme replaces it rather than piling up duplicates. */
export function saveCustomTheme(theme: AppTheme): AppTheme[] {
  const others = getAllThemes().filter(t => !isBuiltInTheme(t.name) && t.name !== theme.name);
  setThemeSettings({ customThemes: [...others, theme] });
  return getAllThemes();
}

export function deleteCustomTheme(name: string): AppTheme[] {
  const others = getAllThemes().filter(t => !isBuiltInTheme(t.name) && t.name !== name);
  setThemeSettings({ customThemes: others });
  if (getSettings().theme.activeTheme === name) setActiveTheme(AMETHYST.name);
  return getAllThemes();
}

/** "Name", "Name (2)", "Name (3)". Used by duplicate and by imports that collide. */
export function uniqueThemeName(base: string): string {
  const taken = new Set(getAllThemes().map(t => t.name));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base} (${i})`;
    if (!taken.has(candidate)) return candidate;
  }
}

export function getViewSettings(): ViewSettings {
  return getSettings().views;
}

export function getFolderViewSettings(key: FolderViewKey): FolderViewSettings {
  return getViewSettings()[key];
}

export function setFolderViewSettings(
  key: FolderViewKey,
  update: Partial<FolderViewSettings>
): FolderViewSettings {
  const current = getViewSettings();
  const next: FolderViewSettings = { ...current[key], ...update };
  updateSettings({ views: { ...current, [key]: next } });
  return next;
}
