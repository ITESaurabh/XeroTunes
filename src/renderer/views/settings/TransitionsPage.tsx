import React from 'react';
import { createPortal } from 'react-dom';
import { Alert, Box, IconButton, Tooltip } from '@mui/material';
import { Icon } from '@iconify/react';
import crossfadeIcon from '@iconify/icons-fluent/arrow-swap-24-regular';
import skipIcon from '@iconify/icons-fluent/next-24-regular';
import playPauseIcon from '@iconify/icons-fluent/play-circle-24-regular';
import seekIcon from '@iconify/icons-fluent/fast-forward-24-regular';
import resetIcon from '@iconify/icons-fluent/arrow-reset-24-regular';
import timerIcon from '@iconify/icons-fluent/timer-24-regular';
import XTSwitch from '../../components/XTSwitch';
import { TABLE_ACTIONS_SLOT_ID } from '../../components/PageToolbar';
import { getTransitionSettings, setTransitionSettings } from '../../utils/LocStoreUtil';
import {
  DEFAULT_TRANSITION_SETTINGS,
  TRANSITION_RANGES,
  type AutoCrossfade,
  type ManualCrossfade,
  type TransitionSettings,
} from '../../../config/transitions';
import {
  ChoiceSelect,
  SettingsGroup,
  SettingsRow,
  SliderSubRow,
  type Choice,
} from './SettingsList';
import { QUIET_SWITCH } from './settingsSx';

export const AUTO_CHOICES: Choice<AutoCrossfade>[] = [
  { value: 'off', label: 'Off', detail: 'Songs join without a gap' },
  { value: 'all', label: 'All songs' },
  {
    value: 'albums',
    label: 'Not album tracks',
    detail: 'Keeps an album gapless, so a live album or a mix plays as one piece',
  },
  { value: 'shuffle', label: 'Shuffled only', detail: 'Only while shuffle is on' },
];

const MANUAL_CHOICES: Choice<ManualCrossfade>[] = [
  { value: 'off', label: 'Off', detail: 'Cut straight to the new song' },
  { value: 'short', label: 'Short', detail: 'A quick blend, as long as you set it' },
  { value: 'full', label: 'Full length', detail: 'As long as on auto track change' },
];

const seconds = (s: number) => `${s} s`;
const ms = (v: number) => `${v} ms`;

/** Settings › Playback › Crossfade and fades. */
export default function TransitionsPage() {
  const [t, setT] = React.useState<TransitionSettings>(getTransitionSettings);
  const save = (patch: Partial<TransitionSettings>) => {
    const next = { ...t, ...patch };
    setT(next);
    setTransitionSettings(next);
  };
  // A drag only redraws; the setting is written once, on release.
  const preview = (patch: Partial<TransitionSettings>) => setT(prev => ({ ...prev, ...patch }));
  const isDefault = JSON.stringify(t) === JSON.stringify(DEFAULT_TRANSITION_SETTINGS);
  // The title row belongs to Settings, so the button reaches it the way LibraryTable's do.
  const [actionsSlot, setActionsSlot] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => setActionsSlot(document.getElementById(TABLE_ACTIONS_SLOT_ID)), []);

  return (
    <Box sx={{ pb: 4 }}>
      {actionsSlot &&
        createPortal(
          <Tooltip title="Restore defaults">
            <span>
              <IconButton
                aria-label="Restore defaults"
                disabled={isDefault}
                onClick={() => save(DEFAULT_TRANSITION_SETTINGS)}
              >
                <Icon icon={resetIcon} width={24} />
              </IconButton>
            </span>
          </Tooltip>,
          actionsSlot
        )}
      <SettingsGroup title="Crossfade">
        <SettingsRow
          icon={crossfadeIcon}
          titleId="transitions-auto"
          title="Auto track change"
          description="Blend the end of each song into the next"
          control={
            <ChoiceSelect
              labelledBy="transitions-auto"
              value={t.auto}
              choices={AUTO_CHOICES}
              onChange={auto => save({ auto })}
            />
          }
          expanded={t.auto !== 'off' || t.manual === 'full'}
        >
          <SliderSubRow
            icon={timerIcon}
            label="Crossfade length"
            value={t.crossfadeSeconds}
            range={TRANSITION_RANGES.crossfadeSeconds}
            format={seconds}
            onChange={crossfadeSeconds => preview({ crossfadeSeconds })}
            onCommit={crossfadeSeconds => save({ crossfadeSeconds })}
          />
        </SettingsRow>
        <SettingsRow
          icon={skipIcon}
          titleId="transitions-manual"
          title="Manual track change"
          description="When you skip, or pick another song while one is playing"
          control={
            <ChoiceSelect
              labelledBy="transitions-manual"
              value={t.manual}
              choices={MANUAL_CHOICES}
              onChange={manual => save({ manual })}
            />
          }
          expanded={t.manual === 'short'}
        >
          <SliderSubRow
            icon={timerIcon}
            label="Crossfade length"
            value={t.shortCrossfadeMs}
            range={TRANSITION_RANGES.shortCrossfadeMs}
            format={ms}
            onChange={shortCrossfadeMs => preview({ shortCrossfadeMs })}
            onCommit={shortCrossfadeMs => save({ shortCrossfadeMs })}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Fades">
        <SettingsRow
          icon={playPauseIcon}
          titleId="transitions-pause-fade"
          title="Fade on play and pause"
          description="Ease the sound in and out instead of starting and stopping abruptly"
          control={
            <XTSwitch
              checked={t.pauseFade}
              className={t.pauseFade ? QUIET_SWITCH : undefined}
              onChange={e => save({ pauseFade: e.target.checked })}
              inputProps={{ 'aria-labelledby': 'transitions-pause-fade' }}
            />
          }
          expanded={t.pauseFade}
        >
          <SliderSubRow
            icon={timerIcon}
            label="Fade length"
            value={t.pauseFadeMs}
            range={TRANSITION_RANGES.pauseFadeMs}
            format={ms}
            onChange={pauseFadeMs => preview({ pauseFadeMs })}
            onCommit={pauseFadeMs => save({ pauseFadeMs })}
          />
        </SettingsRow>
        <SettingsRow
          icon={seekIcon}
          titleId="transitions-seek-fade"
          title="Fade on seek"
          description="Bring the sound back in gently after jumping to another point in a song"
          control={
            <XTSwitch
              checked={t.seekFade}
              className={t.seekFade ? QUIET_SWITCH : undefined}
              onChange={e => save({ seekFade: e.target.checked })}
              inputProps={{ 'aria-labelledby': 'transitions-seek-fade' }}
            />
          }
          expanded={t.seekFade}
        >
          <SliderSubRow
            icon={timerIcon}
            label="Fade length"
            value={t.seekFadeMs}
            range={TRANSITION_RANGES.seekFadeMs}
            format={ms}
            onChange={seekFadeMs => preview({ seekFadeMs })}
            onCommit={seekFadeMs => save({ seekFadeMs })}
          />
        </SettingsRow>
      </SettingsGroup>

      <Alert severity="info" sx={{ mt: 2 }}>
        Crossfades and the seek fade are not supported for Casting and Ambion surround.
      </Alert>
    </Box>
  );
}
