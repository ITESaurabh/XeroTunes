import type { AppSettings } from '../../config/app_settings';

/** What the summary names that isn't in the settings file. */
export interface SetupExtras {
  folders: number;
  servers: number;
  /** Connected services, by label. */
  scrobblers: string[];
  /** Set when the theme only comes in one mode. */
  lockedMode?: 'light' | 'dark';
}

const count = (n: number, noun: string) => n > 0 && `${n} ${noun}${n === 1 ? '' : 's'}`;
const list = (...parts: (string | false)[]) => parts.filter(Boolean).join(', ');

const MODES = ['follows the system', 'light', 'dark'] as const;

export function setupSummary(s: AppSettings, x: SetupExtras) {
  return {
    appearance: `${s.theme.activeTheme}, ${x.lockedMode ? `always ${x.lockedMode}` : MODES[s.theme.mode]}`,
    music: list(count(x.folders, 'folder'), count(x.servers, 'server')) || 'Nothing added yet',
    online:
      list(
        s.lrclibLookup === 'on' && 'Online lyrics',
        s.musicBrainzLookup && 'MusicBrainz tags',
        s.artistImageFetchingEnabled && 'Artist images',
        ...x.scrobblers,
        s.discordPresenceEnabled && 'Discord Presence'
      ) || 'Everything off',
    playback:
      list(
        s.playback.transitions.auto !== 'off' && 'Crossfade',
        s.playback.normalization !== 'off' && 'ReplayGain',
        s.moodAnalysisEnabled &&
          s.smartRecommendationsEnabled &&
          s.smartShuffleEnabled &&
          'Smart Shuffle',
        s.playbackHistoryEnabled && 'Playback History',
        s.closeToTray && 'Close to tray'
      ) || 'Gapless, everything else off',
  };
}
