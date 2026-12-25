/**
 * The Settings tree: each page, where it sits, and the settings on it. The cards and the
 * breadcrumb read it, and settings search will, so a setting listed here can be found
 * without its page being open. settingsTree.check.ts fails when a row's title is missing
 * from here, or listed here but no longer shown.
 */

export type SettingsPageId =
  | 'playback'
  | 'transitions'
  | 'appearance'
  | 'smart'
  | 'display'
  | 'leftmenu'
  | 'streams'
  | 'artists'
  | 'notifications'
  | 'scrobbling'
  | 'online'
  | 'security';

export interface SettingsPage {
  title: string;
  /** What's on the page, shown on the card that opens it. */
  summary: string;
  parent?: SettingsPageId;
  /** Each setting's title as the page shows it. */
  settings: string[];
}

/** Settings on the main page itself. */
export const ROOT_SETTINGS: string[] = [
  'Rescan Media',
  'Full Rescan',
  'Music Sources',
  'Watch music folders',
  'Duplicate tracks',
  'Backup',
  'Factory Reset',
  'Check for updates',
];

// Key order is card order on the main page.
export const SETTINGS_PAGES: Record<SettingsPageId, SettingsPage> = {
  playback: {
    title: 'Playback',
    summary: 'Output device, Ambion surround, crossfade and fades, ReplayGain, shuffle',
    settings: [
      'Output device',
      'Ambion',
      'Remember volume per device',
      'Pause on audio output change',
      'Crossfade and fades',
      'ReplayGain',
      'Target loudness',
      'Preamp for songs without ReplayGain info',
      'Avoid recently played',
    ],
  },
  transitions: {
    title: 'Crossfade and fades',
    summary: 'smooth crossfade track transition, and fade on play, pause and seek',
    parent: 'playback',
    settings: [
      'Auto track change',
      'Manual track change',
      'Crossfade length',
      'Fade on play and pause',
      'Fade on seek',
      'Fade length',
      'Restore defaults',
    ],
  },
  appearance: {
    title: 'Appearance',
    summary: 'Theme, colour theme, title bar style',
    settings: ['Theme', 'Colour Theme', 'Title Bar Style'],
  },
  smart: {
    title: 'Smart Recommendations',
    summary: 'Mood Analysis, Smart Shuffle, listening history',
    settings: [
      'Mood Analysis',
      'Include lyrics for analysis',
      'Smart Recommendations',
      'Smart Shuffle',
      'Listening history',
    ],
  },
  display: {
    title: 'Display',
    summary:
      'Start in Vinyl Mode, last screen, close to tray, window scaling, left menu, accessibility',
    settings: [
      'Start in Vinyl Mode',
      'Open on the last screen',
      'Close to tray',
      'Window Scaling',
      'Always show scrollbars',
      'Turn off animations',
      'Ripple effect',
    ],
  },
  leftmenu: {
    title: 'Left menu customization',
    summary: 'Add, remove and reorder the left menu items',
    parent: 'display',
    settings: ['Restore defaults'],
  },
  artists: {
    title: 'Artist Name Handling',
    summary: 'Separators and exceptions for songs with several artists',
    settings: ['Artist Name Handling', 'Separators', 'Exceptions'],
  },
  notifications: {
    title: 'Notifications',
    summary: 'Now Playing overlay',
    settings: ['Now Playing Overlay'],
  },
  scrobbling: {
    title: 'Scrobbling',
    summary: 'Last.fm, Libre.fm, ListenBrainz, GNU FM',
    // A row per provider, named by its label in Scrobbler.ts.
    settings: ['Last.fm', 'Libre.fm', 'ListenBrainz', 'GNU FM Server'],
  },
  online: {
    title: 'Online Lookups',
    summary: 'Lyrics from LRCLIB, tags from MusicBrainz, artist images',
    settings: [
      'Online lyrics',
      'Clear saved lyrics',
      'Tags from MusicBrainz',
      'Covers from Cover Art Archive',
      'Identify songs by sound',
      'Fetch artist images',
      'Retry artists with no match',
    ],
  },
  security: {
    title: 'Privacy & Security',
    summary: 'Private mode, Playback History, encrypt saved sign-ins',
    settings: [
      'Private mode',
      'Playback History',
      'Keep history for',
      'Clear missing songs from history',
      'Encrypt saved sign-ins',
    ],
  },
  streams: {
    title: 'Streams',
    summary: 'How long recently played streams are kept',
    settings: ['Keep recently played for'],
  },
};
