import React from 'react';
import { Button, Chip, MenuItem, Select } from '@mui/material';
import speakerIcon from '@iconify/icons-fluent/speaker-2-24-regular';
import ambionIcon from '@iconify/icons-fluent/sound-source-24-regular';
import perDeviceIcon from '@iconify/icons-fluent/speaker-settings-24-regular';
import headphonesIcon from '@iconify/icons-fluent/headphones-24-regular';
import crossfadeIcon from '@iconify/icons-fluent/arrow-swap-24-regular';
import gaugeIcon from '@iconify/icons-fluent/gauge-24-regular';
import targetIcon from '@iconify/icons-fluent/target-24-regular';
import preampIcon from '@iconify/icons-fluent/data-bar-vertical-24-regular';
import recentIcon from '@iconify/icons-fluent/history-dismiss-24-regular';
import XTSwitch from '../../components/XTSwitch';
import AmbionHelp from '../../components/AmbionHelp';
import SurroundSyncDialog from '../../components/SurroundSyncDialog';
import {
  getAudioOutputDeviceId,
  getAvoidRecentInShuffle,
  getLoudnessTarget,
  getNormalization,
  getPauseOnAudioOutputChange,
  getPerDeviceVolumeEnabled,
  getSurroundBeta,
  getUntaggedGain,
  isSurroundAvailable,
  setAudioOutputDeviceId,
  setAvoidRecentInShuffle,
  setLoudnessTarget,
  setNormalization,
  setPauseOnAudioOutputChange,
  setPerDeviceVolumeEnabled,
  setSurroundBeta,
  setUntaggedGain,
  UNTAGGED_GAIN_RANGE,
} from '../../utils/LocStoreUtil';
import type { Normalization } from '../../../config/app_settings';
import { AMBION_OUTPUT_LABEL, SURROUND_OUTPUT_ID } from '../../../config/surround';
import {
  ChoiceSelect,
  SettingsGroup,
  SettingsNavCard,
  SettingsRow,
  SettingsSubRow,
  SliderSubRow,
  type Choice,
} from './SettingsList';
import { SETTINGS_PAGES } from './settingsTree';

export const NORMALIZATION_CHOICES: Choice<Normalization>[] = [
  { value: 'off', label: 'Off' },
  { value: 'track', label: 'Track', detail: 'Every song at the same loudness' },
  {
    value: 'album',
    label: 'Album',
    detail: "Keeps an album's quiet and loud songs as mastered",
  },
  { value: 'auto', label: 'Auto', detail: 'Album when you play an album in order, else Track' },
];

const decibels = (v: number) => (v === 0 ? '0 dB' : `−${Math.abs(v)} dB`);

const TARGET_CHOICES: Choice<string>[] = [
  { value: '-14', label: 'Loud', detail: "-14 LUFS. Some quiet songs can't be raised this far" },
  { value: '-16', label: 'Normal', detail: '-16 LUFS' },
  {
    value: '-18',
    label: 'Quiet',
    detail: '-18 LUFS, the ReplayGain standard. Nearly every song can reach it',
  },
];

export default function PlaybackPage({ open }: { open: (_id: 'transitions') => void }) {
  const [outputDevices, setOutputDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [outputDeviceId, setOutputDeviceIdState] = React.useState(getAudioOutputDeviceId);
  const [surroundBeta, setSurroundBetaState] = React.useState(getSurroundBeta);
  const [surroundOpen, setSurroundOpen] = React.useState(false);
  const [normalization, setNormalizationState] = React.useState(getNormalization);
  const [loudnessTarget, setLoudnessTargetState] = React.useState(getLoudnessTarget);
  const [untaggedGain, setUntaggedGainState] = React.useState(getUntaggedGain);
  const [pauseOnOutputChange, setPauseOnOutputChangeState] = React.useState(
    getPauseOnAudioOutputChange
  );
  const [avoidRecent, setAvoidRecentState] = React.useState(getAvoidRecentInShuffle);
  const [perDeviceVolume, setPerDeviceVolumeState] = React.useState(getPerDeviceVolumeEnabled);

  React.useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    let cancelled = false;
    const refresh = async (): Promise<void> => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) setOutputDevices(devices.filter(d => d.kind === 'audiooutput'));
      } catch (err) {
        console.error('Error enumerating audio output devices:', err);
      }
    };
    void refresh();
    const onDeviceChange = () => void refresh();
    navigator.mediaDevices.addEventListener('devicechange', onDeviceChange);
    return () => {
      cancelled = true;
      navigator.mediaDevices.removeEventListener('devicechange', onDeviceChange);
    };
  }, []);

  const surroundReady = isSurroundAvailable();
  // Fall back to default when the saved device is gone, so the Select value stays in range.
  const outputDeviceValue =
    (outputDeviceId === SURROUND_OUTPUT_ID && surroundReady) ||
    outputDevices.some(d => d.deviceId === outputDeviceId)
      ? outputDeviceId
      : 'default';

  return (
    <>
      <SettingsGroup title="Output">
        <SettingsRow
          icon={speakerIcon}
          titleId="playback-output-device"
          title="Output device"
          description="Where playback audio is sent"
          control={
            <Select
              size="small"
              value={outputDeviceValue}
              inputProps={{ 'aria-labelledby': 'playback-output-device' }}
              onChange={e => {
                const deviceId = String(e.target.value);
                setOutputDeviceIdState(deviceId);
                setAudioOutputDeviceId(deviceId);
              }}
              sx={{ minWidth: 200, maxWidth: 320 }}
            >
              {surroundReady && (
                <MenuItem value={SURROUND_OUTPUT_ID}>{AMBION_OUTPUT_LABEL}</MenuItem>
              )}
              {outputDevices.length === 0 ? (
                <MenuItem value="default">System Default</MenuItem>
              ) : (
                outputDevices.map(device => (
                  <MenuItem key={device.deviceId} value={device.deviceId}>
                    {device.label ||
                      (device.deviceId === 'default'
                        ? 'System Default'
                        : `Output (${device.deviceId.slice(0, 8)})`)}
                  </MenuItem>
                ))
              )}
            </Select>
          }
        />
        <SettingsRow
          icon={ambionIcon}
          titleId="playback-ambion"
          title={
            <>
              Ambion
              <Chip
                component="span"
                label="Beta"
                size="small"
                color="primary"
                variant="outlined"
                sx={{ height: 20, ml: 1 }}
              />
              <AmbionHelp />
            </>
          }
          description="Surround sound from your spare speakers. Ideally behind you for best results"
          control={
            <>
              {surroundBeta && (
                <Button size="small" onClick={() => setSurroundOpen(true)}>
                  Set up
                </Button>
              )}
              <XTSwitch
                checked={surroundBeta}
                inputProps={{ 'aria-labelledby': 'playback-ambion' }}
                onChange={e => {
                  setSurroundBetaState(e.target.checked);
                  setSurroundBeta(e.target.checked);
                  setOutputDeviceIdState(getAudioOutputDeviceId());
                }}
              />
            </>
          }
        />
        <SettingsRow
          icon={perDeviceIcon}
          titleId="playback-per-device-volume"
          title="Remember volume per device"
          description="Keep track of volume for each output, so switching to headphones doesn't blast your ear from the last volume level"
          control={
            <XTSwitch
              checked={perDeviceVolume}
              inputProps={{ 'aria-labelledby': 'playback-per-device-volume' }}
              onChange={e => {
                setPerDeviceVolumeState(e.target.checked);
                setPerDeviceVolumeEnabled(e.target.checked);
              }}
            />
          }
        />
        <SettingsRow
          icon={headphonesIcon}
          titleId="playback-pause-on-output-change"
          title="Pause on audio output change"
          description="Pause when headphones are unplugged or a Bluetooth device disconnects"
          control={
            <XTSwitch
              checked={pauseOnOutputChange}
              inputProps={{ 'aria-labelledby': 'playback-pause-on-output-change' }}
              onChange={e => {
                setPauseOnOutputChangeState(e.target.checked);
                setPauseOnAudioOutputChange(e.target.checked);
              }}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title="Sound">
        <SettingsNavCard
          icon={crossfadeIcon}
          title={SETTINGS_PAGES.transitions.title}
          description={SETTINGS_PAGES.transitions.summary}
          onClick={() => open('transitions')}
        />
        <SettingsRow
          icon={gaugeIcon}
          titleId="playback-normalization"
          title="ReplayGain"
          description="Play songs at one loudness, from ReplayGain tags or the Quality Checker. Local files only; Not available with Ambion surround"
          control={
            <ChoiceSelect
              labelledBy="playback-normalization"
              value={normalization}
              choices={NORMALIZATION_CHOICES}
              onChange={next => {
                setNormalizationState(next);
                setNormalization(next);
              }}
            />
          }
          expanded={normalization !== 'off'}
        >
          <SettingsSubRow
            icon={targetIcon}
            label="Target loudness"
            labelId="playback-loudness-target"
          >
            <ChoiceSelect
              labelledBy="playback-loudness-target"
              value={String(loudnessTarget)}
              choices={TARGET_CHOICES}
              onChange={next => {
                setLoudnessTargetState(Number(next));
                setLoudnessTarget(Number(next));
              }}
            />
          </SettingsSubRow>
          <SliderSubRow
            icon={preampIcon}
            label="Preamp for songs without ReplayGain info"
            value={untaggedGain}
            range={UNTAGGED_GAIN_RANGE}
            format={decibels}
            onChange={setUntaggedGainState}
            onCommit={setUntaggedGain}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Shuffle">
        <SettingsRow
          icon={recentIcon}
          titleId="playback-avoid-recent"
          title="Avoid recently played"
          description="Songs you've heard in the last day play after the rest. Turn it off to let favourites come round again sooner."
          control={
            <XTSwitch
              checked={avoidRecent}
              inputProps={{ 'aria-labelledby': 'playback-avoid-recent' }}
              onChange={e => {
                setAvoidRecentState(e.target.checked);
                setAvoidRecentInShuffle(e.target.checked);
              }}
            />
          }
        />
      </SettingsGroup>

      <SurroundSyncDialog
        open={surroundOpen}
        onClose={() => {
          setSurroundOpen(false);
          // Finishing setup switches the output to surround.
          setOutputDeviceIdState(getAudioOutputDeviceId());
        }}
      />
    </>
  );
}
