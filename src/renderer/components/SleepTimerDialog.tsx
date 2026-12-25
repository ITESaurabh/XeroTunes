import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  Collapse,
  FormControlLabel,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, styled } from '@mui/material/styles';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon, type IconifyIcon } from '@iconify/react';
import pause24Regular from '@iconify/icons-fluent/pause-24-regular';
import dismissCircle24Regular from '@iconify/icons-fluent/dismiss-circle-24-regular';
import weatherMoon24Regular from '@iconify/icons-fluent/weather-moon-24-regular';
import signOut24Regular from '@iconify/icons-fluent/sign-out-24-regular';
import power24Regular from '@iconify/icons-fluent/power-24-regular';
import AppDialog from './AppDialog';
import XTKnob from './XTKnob';
import XTSwitch from './XTSwitch';
import {
  SLEEP_FADE_MS,
  POWER_COUNTDOWN_MS,
  SLEEP_MINUTES,
  sleepReadout,
  sleepVerb,
  type SleepAction,
  type SleepTimer,
} from '../utils/sleepTimer';
import { canForcePower, supportedPowerActions } from '../../main/utils/powerCommand';

type Mode = SleepTimer['kind'];

interface SleepTimerDialogProps {
  open: boolean;
  onClose: () => void;
  timer: SleepTimer | null;
  onSelect: (timer: SleepTimer | null) => void;
  fadeOut: boolean;
  onFadeOutChange: (fadeOut: boolean) => void;
  /** A live stream never ends, so the end-of-song options can't fire. */
  isLive: boolean;
  action: SleepAction;
  onActionChange: (action: SleepAction) => void;
  force: boolean;
  onForceChange: (force: boolean) => void;
  /** The playing deck, for the time left in the song. */
  audioRef: React.RefObject<HTMLAudioElement | null>;
  songsLeft: number;
}

const DIAL_MIN = 5;
const DIAL_MAX = 120;
const DIAL_STEP = 5;
const DIAL_SIZE = 200;
const DEFAULT_MINUTES = 30;

const ModeTabs = styled(ToggleButtonGroup)(({ theme }) => ({
  alignSelf: 'stretch',
  padding: 3,
  borderRadius: 99,
  backgroundColor: theme.palette.surfaces.well,
  '& .MuiToggleButton-root': {
    flex: 1,
    height: 44,
    padding: '0 12px',
    border: 'none',
    borderRadius: '99px !important',
    textTransform: 'none',
    fontSize: '0.95rem',
    color: theme.palette.text.secondary,
    '&.Mui-selected': {
      backgroundColor: theme.palette.primary.main,
      color: theme.palette.primary.contrastText,
      '&:hover': { backgroundColor: theme.palette.primary.main },
    },
  },
}));

const ActionTile = styled(ButtonBase, {
  shouldForwardProp: prop => prop !== 'selected',
})<{ selected: boolean }>(({ theme, selected }) => ({
  flexDirection: 'column',
  gap: 6,
  minHeight: 72,
  padding: '10px 4px',
  borderRadius: 12,
  fontSize: '0.75rem',
  fontWeight: 600,
  lineHeight: 1.2,
  textAlign: 'center',
  border: `1px solid ${selected ? alpha(theme.palette.primary.main, 0.6) : 'transparent'}`,
  backgroundColor: selected ? alpha(theme.palette.primary.main, 0.16) : theme.palette.surfaces.well,
  color: selected ? theme.palette.primary.main : theme.palette.text.secondary,
  transition: 'background-color 150ms, color 150ms, border-color 150ms, transform 100ms',
  '&:active': { transform: 'scale(0.97)' },
  '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
}));

const COUNTDOWN = `after a ${POWER_COUNTDOWN_MS / 1000}-second countdown you can cancel`;

const ACTION_META: Record<SleepAction, { label: string; icon: IconifyIcon; hint: string }> = {
  pause: { label: 'Pause', icon: pause24Regular, hint: 'Pauses playback' },
  quit: {
    label: 'Close app',
    icon: dismissCircle24Regular,
    hint: 'Closes XeroTunes',
  },
  sleep: {
    label: 'Sleep',
    icon: weatherMoon24Regular,
    hint: `Puts the device to sleep ${COUNTDOWN}`,
  },
  signout: {
    label: 'Sign out',
    icon: signOut24Regular,
    hint: `Signs you out of the device ${COUNTDOWN}`,
  },
  shutdown: {
    label: 'Shut down',
    icon: power24Regular,
    hint: `Shuts down the device ${COUNTDOWN}`,
  },
};

const ACTIONS: SleepAction[] = ['pause', 'quit', ...supportedPowerActions(process.platform)];

const clockTime = (ms: number): string =>
  new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

const mmss = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const Readout: React.FC<{ value: React.ReactNode; unit: string; active: boolean }> = ({
  value,
  unit,
  active,
}) => (
  <Box sx={{ textAlign: 'center', lineHeight: 1 }}>
    <Typography
      component="div"
      sx={{
        fontSize: '3rem',
        fontWeight: 700,
        lineHeight: 1,
        fontVariantNumeric: 'tabular-nums',
        color: active ? 'primary.main' : 'text.primary',
        transition: 'color 200ms',
      }}
    >
      {value}
    </Typography>
    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
      {unit}
    </Typography>
  </Box>
);

const SleepTimerDialog: React.FC<SleepTimerDialogProps> = ({
  open,
  onClose,
  timer,
  onSelect,
  fadeOut,
  onFadeOutChange,
  isLive,
  action,
  onActionChange,
  force,
  onForceChange,
  audioRef,
  songsLeft,
}) => {
  const reduceMotion = useReducedMotion();
  const [idleMode, setIdleMode] = useState<Mode>('minutes');
  const [idleMinutes, setIdleMinutes] = useState(DEFAULT_MINUTES);
  const [dragMinutes, setDragMinutes] = useState<number | null>(null);
  // A tap with no turn still commits the knob's value, which mid-countdown is a fraction.
  const turnedRef = useRef(false);
  const [now, setNow] = useState(() => Date.now());

  // Only this dialog re-renders each second, and only while it's open.
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open]);

  const on = timer !== null;
  const mode: Mode = timer?.kind ?? idleMode;
  const start = (next: Mode, minutes = idleMinutes): void => {
    if (next === 'minutes') {
      // One timestamp for both, or the readout shows a minute too many until the next tick.
      const t = Date.now();
      setNow(t);
      setIdleMinutes(minutes);
      onSelect({ kind: 'minutes', minutes, endsAt: t + minutes * 60_000 });
    } else {
      onSelect({ kind: next });
    }
  };

  const audio = audioRef.current;
  const trackLeftMs =
    audio && Number.isFinite(audio.duration) && audio.duration > 0
      ? ((audio.duration - audio.currentTime) / (audio.playbackRate || 1)) * 1000
      : null;

  const minutesLeftMs = timer?.kind === 'minutes' ? timer.endsAt - now : null;
  const dialMs =
    dragMinutes != null ? dragMinutes * 60_000 : (minutesLeftMs ?? idleMinutes * 60_000);
  const readout = sleepReadout(dialMs);
  const dialValue =
    dragMinutes ??
    (minutesLeftMs != null
      ? Math.min(DIAL_MAX, Math.max(DIAL_MIN, minutesLeftMs / 60_000))
      : idleMinutes);

  const stopsAt =
    mode === 'minutes'
      ? now + dialMs
      : mode === 'track' && trackLeftMs != null
        ? now + trackLeftMs
        : null;
  const verb = sleepVerb(action);
  const status = !on
    ? mode === 'minutes'
      ? 'Turn the dial or pick a time to start'
      : mode === 'track'
        ? 'Switch on to stop after this song'
        : 'Switch on to stop after the last song'
    : stopsAt != null
      ? `${verb} at ${clockTime(stopsAt)}`
      : `${verb} after the last song`;

  const showForce =
    action !== 'pause' && action !== 'quit' && canForcePower(process.platform, action);
  const fade = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, scale: 0.96 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.96 },
        transition: { duration: 0.18 },
      };

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title="Sleep timer"
      maxWidth="xs"
      headerAction={
        <XTSwitch
          checked={on}
          onChange={(_, next) => (next ? start(mode) : onSelect(null))}
          inputProps={{ 'aria-label': 'Sleep timer on' }}
        />
      }
      actions={
        <Button variant="contained" onClick={onClose}>
          Close
        </Button>
      }
    >
      <Stack
        spacing={2.5}
        sx={{
          pt: 0.5,
          pb: 1,
          // Dimmed like the equalizer when off; still usable, and setting a time turns it on.
          opacity: on ? 1 : 0.45,
          transition: 'opacity 200ms',
        }}
      >
        <ModeTabs
          exclusive
          value={mode}
          onChange={(_, next: Mode | null) => {
            if (!next) return;
            setIdleMode(next);
            if (on) start(next);
          }}
          aria-label="Stop after"
        >
          <ToggleButton value="minutes">Timer</ToggleButton>
          <ToggleButton value="track" disabled={isLive}>
            End of song
          </ToggleButton>
          <ToggleButton value="queue" disabled={isLive}>
            End of queue
          </ToggleButton>
        </ModeTabs>

        <Stack alignItems="center" spacing={1.5}>
          <Box
            sx={{
              position: 'relative',
              height: DIAL_SIZE,
              width: '100%',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                {...fade}
                style={{ gridArea: '1 / 1', display: 'grid', placeItems: 'center' }}
              >
                {mode === 'minutes' ? (
                  <Box sx={{ position: 'relative', width: DIAL_SIZE, height: DIAL_SIZE }}>
                    <XTKnob
                      size={DIAL_SIZE}
                      dotRadius={44}
                      value={dialValue}
                      min={DIAL_MIN}
                      max={DIAL_MAX}
                      step={DIAL_STEP}
                      aria-label="Sleep timer minutes"
                      getAriaValueText={v => `${Math.round(v)} minutes`}
                      onChange={v => {
                        turnedRef.current = true;
                        setDragMinutes(v);
                      }}
                      onChangeCommitted={v => {
                        setDragMinutes(null);
                        if (!turnedRef.current) return;
                        turnedRef.current = false;
                        start('minutes', v);
                      }}
                    />
                    <Box
                      sx={{
                        position: 'absolute',
                        inset: 0,
                        display: 'grid',
                        placeItems: 'center',
                        pointerEvents: 'none',
                      }}
                    >
                      <Readout
                        value={readout.value}
                        unit={readout.unit === 'min' ? 'min' : 'sec'}
                        active={on}
                      />
                    </Box>
                  </Box>
                ) : mode === 'track' ? (
                  <Readout
                    value={trackLeftMs != null ? mmss(trackLeftMs) : '-'}
                    unit="left in this song"
                    active={on}
                  />
                ) : (
                  <Readout
                    value={songsLeft + 1}
                    unit={songsLeft === 0 ? 'song left' : 'songs left'}
                    active={on}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Box>

          <Typography
            variant="body2"
            color={on ? 'text.primary' : 'text.secondary'}
            sx={{ fontWeight: on ? 600 : 400, minHeight: 20 }}
          >
            {status}
          </Typography>

          {/* The Stack's gap moves inside (pt), so none is left behind when it's collapsed. */}
          <Collapse
            in={mode === 'minutes'}
            timeout={reduceMotion ? 0 : 'auto'}
            sx={{ width: '100%', mt: '0 !important' }}
          >
            <Box
              sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'center', pt: 1.5 }}
            >
              {SLEEP_MINUTES.map(minutes => {
                const picked = timer?.kind === 'minutes' && timer.minutes === minutes;
                return (
                  <Chip
                    key={minutes}
                    label={`${minutes} min`}
                    clickable
                    color={picked ? 'primary' : 'default'}
                    variant={picked ? 'filled' : 'outlined'}
                    onClick={() => start('minutes', minutes)}
                  />
                );
              })}
            </Box>
          </Collapse>
        </Stack>

        <Stack spacing={1.25}>
          <Typography variant="subtitle2">When it stops</Typography>
          <Box
            role="radiogroup"
            aria-label="When it stops"
            sx={{
              display: 'grid',
              gridTemplateColumns: `repeat(${ACTIONS.length}, minmax(0, 1fr))`,
              gap: 1,
            }}
          >
            {ACTIONS.map(value => (
              <Tooltip key={value} title={ACTION_META[value].hint} placement="top" arrow>
                <ActionTile
                  role="radio"
                  aria-checked={action === value}
                  selected={action === value}
                  onClick={() => onActionChange(value)}
                >
                  <Icon icon={ACTION_META[value].icon} width={24} />
                  {ACTION_META[value].label}
                </ActionTile>
              </Tooltip>
            ))}
          </Box>
        </Stack>

        <Stack spacing={1.5}>
          {showForce && (
            <FormControlLabel
              sx={{ m: 0, gap: 1.5 }}
              control={<XTSwitch checked={force} onChange={(_, next) => onForceChange(next)} />}
              label={
                <Box>
                  <Typography>Force</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Closes other apps without asking to save
                  </Typography>
                </Box>
              }
            />
          )}
          <FormControlLabel
            sx={{ m: 0, gap: 1.5 }}
            control={<XTSwitch checked={fadeOut} onChange={(_, next) => onFadeOutChange(next)} />}
            label={
              <Box>
                <Typography>Fade out</Typography>
                <Typography variant="body2" color="text.secondary">
                  {`Over the last ${SLEEP_FADE_MS / 1000} seconds`}
                </Typography>
              </Box>
            }
          />
        </Stack>
      </Stack>
    </AppDialog>
  );
};

export default SleepTimerDialog;
