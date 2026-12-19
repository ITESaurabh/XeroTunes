import { AMETHYST, AppTheme } from './theme';
import { DEFAULT_SURROUND_SETTINGS, type SurroundSettings } from './surround';
import { DEFAULT_EQUALIZER_SETTINGS, type EqualizerSettings } from './equalizer';
import { DEFAULT_TRANSITION_SETTINGS, type TransitionSettings } from './transitions';

export type ThemeMode = 0 | 1 | 2;
export type TitleBarStyle =
  'default' | 'native' | 'hidden' | 'mac' | 'mac-fake' | 'linux-gnome' | 'linux-kde' | 'windows';
export type ThemePaletteVariant = 'default' | 'soft' | 'highContrast';
export type PlaybackRepeatMode = 'off' | 'all' | 'one';
/** Album falls back to the track's gain when the file has no album tag. */
/** 'auto' takes album gain while an album plays in order, track gain otherwise. */
export type Normalization = 'off' | 'track' | 'album' | 'auto';
export type ViewMode = 'list' | 'grid';
/** 'ask' until the lyrics panel's first-time prompt is answered. */
export type LrclibLookup = 'ask' | 'on' | 'off';
export type GridSize = 'small' | 'medium' | 'large';

export interface QueueState {
  queue: unknown[];
  queueIndex: number;
  track: unknown;
  queueSource?: string | null;
}

export interface ThemeSettings {
  mode: ThemeMode;
  titleBarStyle: TitleBarStyle;
  paletteVariant: ThemePaletteVariant;
  activeTheme: string;
  customThemes: AppTheme[];
  /** Accessibility: keep the overlay scrollbar on screen instead of auto-hiding it. */
  alwaysShowScrollbar: boolean;
  disableAnimations: boolean;
  rippleEffect: boolean;
}

export interface PlaybackSettings {
  volumeLevel: number;
  shuffle: boolean;
  repeatMode: PlaybackRepeatMode;
  pauseOnAudioOutputChange: boolean;
  /** MediaDevices deviceId for the output sink; 'default' follows the system default. */
  audioOutputDeviceId: string;
  perDeviceVolume: boolean;
  deviceVolumeLevels: Record<string, number>;
  /** Per-cast-device volume (0-100), kept separate from local output volumes. */
  castVolumeLevels: Record<string, number>;
  /** Surround is a beta; off hides it and plays as if it were never set up. */
  surroundBeta: boolean;
  surround: SurroundSettings;
  equalizer: EqualizerSettings;
  tempo: number;
  sleepFadeOut: boolean;
  transitions: TransitionSettings;
  normalization: Normalization;
  /** LUFS that ReplayGain aims at. -18 is ReplayGain's own reference; higher plays louder. */
  loudnessTarget: number;
  /** dB for local songs with no ReplayGain tags and no Quality Check. Never above 0. */
  untaggedGainDb: number;
  /** Shuffle puts songs played in the last day after the rest; it doesn't drop them. */
  avoidRecentInShuffle: boolean;
}

/** Cast receivers run loud, so a device seen for the first time starts low. */
export const DEFAULT_CAST_VOLUME = 10;

export interface LibrarySettings {
  multiArtistSeparators: string[];
  multiArtistExceptions: string[];
  downloadFolder: string;
  /** Off by default: on Linux each subfolder takes an inotify watch, which a big library runs out of. */
  watchFolders: boolean;
}

/** Ids from MENU_ITEMS in renderer/components/menuItems.ts, separators included. */
export interface LeftMenuSettings {
  /** Empty keeps the default order. */
  order: string[];
  hidden: string[];
}

export interface FolderViewSettings {
  viewMode: ViewMode;
  gridSize: GridSize;
}

export interface ViewSettings {
  folders: FolderViewSettings;
  folderHierarchy: FolderViewSettings;
}

export type FolderViewKey = 'folders' | 'folderHierarchy';

export interface AppSettings {
  theme: ThemeSettings;
  playback: PlaybackSettings;
  library: LibrarySettings;
  views: ViewSettings;
  overlayEnabled: boolean;
  discordPresenceEnabled: boolean;
  artistImageFetchingEnabled: boolean;
  /** Looks up lyrics on LRCLIB for a song with no synced lyrics of its own. */
  lrclibLookup: LrclibLookup;
  /** Lets Tag Manager and Edit Tags look tags up on MusicBrainz. */
  musicBrainzLookup: boolean;
  /** Lets a MusicBrainz match bring its cover from the Cover Art Archive. */
  coverArtLookup: boolean;
  /** Tag Manager writes the tags past the main seven: genre, composer, label and so on. */
  tagManagerMoreTags: boolean;
  tagManagerMusicBrainzIds: boolean;
  /** Off by default: the background scan costs CPU and a model download. */
  moodAnalysisEnabled: boolean;
  /** Let a track's lyrics shift its mood toward bright or dark. */
  moodUseLyrics: boolean;
  /** Off by default: it loads the processor until the scan ends. */
  moodMultiThread: boolean;
  /** Master switch for the features that recommend from mood analysis, which must be on too. */
  smartRecommendationsEnabled: boolean;
  /** With recommendations on, shuffle follows what the listener stays on and skips. */
  smartShuffleEnabled: boolean;
  /** Opt-in. Features built on Playback History, like smart playlists, require it on. */
  playbackHistoryEnabled: boolean;
  /** 0 keeps it forever. */
  playbackHistoryDays: number;
  /** Days a station's recently-played entry survives unless it is bookmarked. */
  streamHistoryDays: number;
  windowScale: number;
  /** Reopen the main window on the screen it closed on, maximised if it was. */
  rememberWindow: boolean;
  /** Windows and Linux only; macOS never quits when its window closes. */
  closeToTray: boolean;
  leftMenu: LeftMenuSettings;
  startInVinylMode: boolean;
  queueShowPlayed: boolean;
  showTotalTime: boolean;
}

export const STREAM_HISTORY_DAY_OPTIONS: number[] = [1, 3, 7, 15, 30];

export const PLAYBACK_HISTORY_DAY_OPTIONS: number[] = [30, 90, 180, 365, 0];

export const WINDOW_SCALE_OPTIONS: number[] = [0.75, 0.85, 1, 1.15, 1.25, 1.5, 1.75, 2];
export const MIN_WINDOW_SCALE = 0.5;
export const MAX_WINDOW_SCALE = 3;

export function clampWindowScale(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 1;
  if (n < MIN_WINDOW_SCALE) return MIN_WINDOW_SCALE;
  if (n > MAX_WINDOW_SCALE) return MAX_WINDOW_SCALE;
  return n;
}

export type SettingsKey = keyof AppSettings;

/** Individually resettable pieces of app state. 'localState' is cleared renderer-side. */
export type ResetTarget =
  | 'localState'
  | 'settings'
  | 'themes'
  | 'database'
  | 'favourites'
  | 'firstrun'
  | 'albumArts'
  | 'artistArts'
  | 'recommendations';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: {
    mode: 0,
    titleBarStyle: 'default',
    paletteVariant: 'default',
    activeTheme: AMETHYST.name,
    customThemes: [],
    alwaysShowScrollbar: false,
    disableAnimations: false,
    // macOS controls have no ripple.
    rippleEffect: process.platform !== 'darwin',
  },
  playback: {
    volumeLevel: 30,
    shuffle: false,
    repeatMode: 'off',
    pauseOnAudioOutputChange: true,
    audioOutputDeviceId: 'default',
    perDeviceVolume: true,
    deviceVolumeLevels: {},
    castVolumeLevels: {},
    surroundBeta: false,
    surround: DEFAULT_SURROUND_SETTINGS,
    equalizer: DEFAULT_EQUALIZER_SETTINGS,
    tempo: 1,
    sleepFadeOut: true,
    transitions: DEFAULT_TRANSITION_SETTINGS,
    normalization: 'off',
    loudnessTarget: -16,
    untaggedGainDb: 0,
    avoidRecentInShuffle: true,
  },
  library: {
    multiArtistSeparators: [',', '&'],
    multiArtistExceptions: ['AC/DC', '+/-'],
    downloadFolder: '',
    watchFolders: false,
  },
  views: {
    folders: { viewMode: 'list', gridSize: 'medium' },
    folderHierarchy: { viewMode: 'list', gridSize: 'medium' },
  },
  overlayEnabled: true,
  discordPresenceEnabled: false,
  startInVinylMode: false,
  queueShowPlayed: false,
  showTotalTime: false,
  artistImageFetchingEnabled: true,
  lrclibLookup: 'ask',
  musicBrainzLookup: false,
  coverArtLookup: false,
  tagManagerMoreTags: true,
  tagManagerMusicBrainzIds: true,
  moodAnalysisEnabled: false,
  moodUseLyrics: true,
  moodMultiThread: false,
  smartRecommendationsEnabled: false,
  smartShuffleEnabled: true,
  playbackHistoryEnabled: false,
  playbackHistoryDays: 0,
  streamHistoryDays: 3,
  windowScale: 1,
  rememberWindow: true,
  closeToTray: false,
  leftMenu: { order: [], hidden: ['most-played', 'recently-played', 'never-played', 'history'] },
};
