import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Card,
  Chip,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Typography,
  styled,
  useMediaQuery,
} from '@mui/material';
import type { PaletteMode } from '@mui/material';
import { motion, useReducedMotion } from 'motion/react';
import { Icon, type IconifyIcon } from '@iconify/react';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import systemModeIcon from '@iconify/icons-fluent/dark-theme-24-regular';
import lightModeIcon from '@iconify/icons-fluent/weather-sunny-24-regular';
import darkModeIcon from '@iconify/icons-fluent/weather-moon-24-regular';
import pickedIcon from '@iconify/icons-fluent/checkmark-circle-20-filled';
import restoreIcon from '@iconify/icons-fluent/archive-20-regular';
import chevronRightIcon from '@iconify/icons-fluent/chevron-right-20-regular';
import appearanceIcon from '@iconify/icons-fluent/color-24-regular';
import musicIcon from '@iconify/icons-fluent/music-note-2-24-regular';
import onlineIcon from '@iconify/icons-fluent/globe-24-regular';
import playbackIcon from '@iconify/icons-fluent/speaker-2-24-regular';
import folderSyncIcon from '@iconify/icons-fluent/folder-sync-24-regular';
import lyricsIcon from '@iconify/icons-fluent/text-quote-24-regular';
import artistIcon from '@iconify/icons-fluent/mic-24-regular';
import scrobbleIcon from '@iconify/icons-fluent/cloud-sync-24-regular';
import crossfadeIcon from '@iconify/icons-fluent/arrow-swap-24-regular';
import timerIcon from '@iconify/icons-fluent/timer-24-regular';
import gaugeIcon from '@iconify/icons-fluent/gauge-24-regular';
import shuffleIcon from '@iconify/icons-fluent/arrow-shuffle-24-regular';
import closeWindowIcon from '@iconify/icons-fluent/dismiss-square-24-regular';
import DiscordIcon from 'svg-react-loader?name=DiscordIcon!../../assets/svgs/discord-logo.svg';
import peekUpSmile from '../../assets/mascot/rei-peek-up-smile.png';
import XeroLogoMark from '../components/XeroLogoMark';
import AppDialog from '../components/AppDialog';
import FloatingScrollbar from '../components/FloatingScrollbar';
import MusicSourcesSection from '../components/MusicSourcesSection';
import XTSwitch from '../components/XTSwitch';
import { useIpc } from '../state/ipc';
import { store } from '../utils/store';
import { moodScan } from '../utils/moodScan';
import { refreshSmartShuffle } from '../utils/smartShuffle';
import { useBackupDialog } from '../utils/useBackupDialog';
import {
  completeOnboarding,
  getAllThemes,
  getArtistImageFetchingEnabled,
  getCloseToTray,
  getDiscordEnabled,
  getLrclibLookup,
  getNormalization,
  getSettings,
  getThemeMode,
  getTransitionSettings,
  getWatchFolders,
  setArtistImageFetchingEnabled,
  setCloseToTray,
  setDiscordEnabled,
  setLrclibLookup,
  setMoodAnalysisEnabled,
  setNormalization,
  setSmartRecommendationsEnabled,
  setSmartShuffleEnabled,
  setTransitionSettings,
  setWatchFolders,
} from '../utils/LocStoreUtil';
import type { ThemeMode } from '../../config/app_settings';
import { surfacesFor, type AppTheme } from '../../config/theme';
import { TRANSITION_RANGES, type TransitionSettings } from '../../config/transitions';
import type { ScrobblerStatus } from '../../main/modules/Scrobbler';
import OnlineTagsSettings from './settings/OnlineTagsSettings';
import PlaybackHistorySettings from './settings/PlaybackHistorySettings';
import ScrobblingSettings from './settings/ScrobblingSettings';
import { NORMALIZATION_CHOICES } from './settings/PlaybackPage';
import { AUTO_CHOICES } from './settings/TransitionsPage';
import { ChoiceSelect, SettingsRow, SliderSubRow } from './settings/SettingsList';
import { DRILL, DRILL_X } from './settings/settingsSx';
import { setupSummary, type SetupExtras } from './onboardingSummary';

interface OnboardingProps {
  onFinish: () => void;
}

const ORDER = ['greeting', 'appearance', 'music', 'online', 'playback', 'done'] as const;
type StepId = (typeof ORDER)[number];

const SETUP_STEPS = [
  { id: 'appearance', label: 'Appearance', icon: appearanceIcon },
  { id: 'music', label: 'Music', icon: musicIcon },
  { id: 'online', label: 'Online', icon: onlineIcon },
  { id: 'playback', label: 'Playback', icon: playbackIcon },
] as const;

const THEME_MODES: { mode: ThemeMode; label: string; icon: IconifyIcon }[] = [
  { mode: 0, label: 'System', icon: systemModeIcon },
  { mode: 1, label: 'Light', icon: lightModeIcon },
  { mode: 2, label: 'Dark', icon: darkModeIcon },
];

const COLUMN = { width: '100%', maxWidth: 760, mx: 'auto' } as const;

/** The heading takes focus, so a screen reader reads out the new step. */
function StepPage({
  title,
  text,
  children,
}: {
  title: string;
  text: React.ReactNode;
  children: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <Box sx={COLUMN}>
      <Typography
        ref={heading}
        tabIndex={-1}
        variant="h4"
        component="h1"
        sx={{ fontWeight: 600, outline: 'none' }}
      >
        {title}
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 3 }}>
        {text}
      </Typography>
      {children}
    </Box>
  );
}

// Rows with options are bold with a gap below, for Settings. Here all rows match.
const rowGroupSx = {
  '& > li': { mb: 0 },
  '& > li > .MuiListItemText-root .MuiListItemText-primary': { fontWeight: 600 },
  '& .MuiCollapse-wrapperInner > ul': { mb: 1.5 },
};

function RowGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <Box sx={{ mb: 3 }}>
      {title && (
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1 }}>
          {title}
        </Typography>
      )}
      <Card variant="outlined" sx={{ bgcolor: 'surfaces.elevated' }}>
        <List sx={rowGroupSx}>{children}</List>
      </Card>
    </Box>
  );
}

function SwitchRow({
  icon,
  title,
  description,
  get,
  set,
}: {
  icon: IconifyIcon | React.ReactElement;
  title: React.ReactNode;
  description: string;
  get: () => boolean;
  set: (_on: boolean) => void;
}) {
  const id = React.useId();
  const [on, setOn] = useState(get);
  return (
    <SettingsRow
      icon={icon}
      titleId={id}
      title={title}
      description={description}
      control={
        <XTSwitch
          checked={on}
          inputProps={{ 'aria-labelledby': id }}
          onChange={e => {
            setOn(e.target.checked);
            set(e.target.checked);
          }}
        />
      }
    />
  );
}

/** The input covers the card, so arrow keys and screen readers work as usual. */
const PickCard = styled('label')(({ theme }) => {
  const { primary, surfaces, action } = theme.palette;
  return {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: theme.shape.borderRadius,
    border: `1px solid ${surfaces.glassBorder}`,
    backgroundColor: surfaces.elevated,
    transition: 'border-color 150ms, box-shadow 150ms',
    '& input': {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      margin: 0,
      opacity: 0,
      cursor: 'pointer',
    },
    '&:hover:not(:has(:disabled))': { backgroundImage: `linear-gradient(${action.hover} 0 0)` },
    '&:has(:checked)': { borderColor: primary.main, boxShadow: `0 0 0 1px ${primary.main}` },
    '&:has(:focus-visible)': { outline: `2px solid ${primary.main}`, outlineOffset: 3 },
    '&:has(:disabled) input': { cursor: 'default' },
    '&:has(:disabled:not(:checked))': { opacity: 0.4 },
    '& .picked': { color: primary.main, visibility: 'hidden', flexShrink: 0 },
    '&:has(:checked) .picked': { visibility: 'visible' },
  };
});

function ThemePreview({ theme, mode }: { theme: AppTheme; mode: PaletteMode }) {
  const c = theme[theme.only ?? mode];
  const s = surfacesFor(c, theme.only ?? mode, theme.highContrast);
  return (
    <svg viewBox="0 0 220 112" aria-hidden style={{ display: 'block', width: '100%' }}>
      <rect width="220" height="112" fill={c.backgroundDefault} />
      <rect x="10" y="14" width="54" height="10" rx="5" fill={c.primary} opacity="0.4" />
      <rect x="10" y="30" width="54" height="10" rx="5" fill={c.textPrimary} opacity="0.16" />
      <rect x="10" y="46" width="54" height="10" rx="5" fill={c.textPrimary} opacity="0.16" />
      <rect
        x="74.5"
        y="8.5"
        width="160"
        height="120"
        rx="7"
        fill={c.backgroundPaper}
        stroke={s.glassBorder}
      />
      <rect x="86" y="20" width="86" height="5" rx="2.5" fill={c.textPrimary} opacity="0.7" />
      <rect x="86" y="32" width="112" height="5" rx="2.5" fill={c.textPrimary} opacity="0.3" />
      <rect x="86" y="44" width="72" height="5" rx="2.5" fill={c.textPrimary} opacity="0.3" />
      <rect
        x="8.5"
        y="76.5"
        width="203"
        height="26"
        rx="13"
        fill={s.elevated}
        stroke={s.glassBorder}
      />
      <circle cx="22" cy="89.5" r="8" fill={c.primary} />
      <rect x="40" y="88" width="158" height="3" rx="1.5" fill={c.textPrimary} opacity="0.22" />
      <rect x="40" y="88" width="70" height="3" rx="1.5" fill={c.primary} />
    </svg>
  );
}

/** Reads the store here, not in Onboarding, because it changes on every scanned file. */
function ScanStatus({ waiting }: { waiting: boolean }) {
  const { state } = useContext(store);
  if (!waiting && !state.isScanningLibrary && !state.isSyncing) return null;
  const p = state.scanProgress;
  const total = p?.total ?? 0;
  return (
    <Box sx={{ width: { xs: '100%', sm: 200 }, order: { xs: -1, sm: 0 } }}>
      <LinearProgress
        aria-label="Scanning your music"
        variant={p && total > 0 ? 'determinate' : 'indeterminate'}
        value={p && total > 0 ? Math.min(100, (p.processed / total) * 100) : 0}
        sx={{ borderRadius: 1 }}
      />
      <Typography
        variant="caption"
        component="div"
        color="text.secondary"
        noWrap
        sx={{ mt: 0.5, fontVariantNumeric: 'tabular-nums' }}
      >
        {p && total > 0
          ? `${p.processed.toLocaleString()} of ${total.toLocaleString()}${p.source?.name ? ` from ${p.source.name}` : ' tracks'}`
          : 'Scanning your music…'}
      </Typography>
    </Box>
  );
}

function Greeting({ onStart, onSkip }: { onStart: () => void; onSkip: () => void }) {
  const { openBackupDialog, backupBusy, backupDialog } = useBackupDialog();
  return (
    <Stack alignItems="center" textAlign="center" sx={{ maxWidth: 540, m: 'auto' }}>
      <Box sx={{ mb: 4 }}>
        <XeroLogoMark style={{ width: 120, height: 120 }} />
      </Box>

      <Typography variant="subtitle1" sx={{ color: 'primary.main', fontWeight: 600, mb: 1.5 }}>
        Welcome to XeroTunes
      </Typography>
      <Typography variant="h1" sx={{ fontWeight: 700, lineHeight: 1.1, mb: 2 }}>
        let&apos;s tune the setup.
      </Typography>
      <Typography
        variant="h6"
        component="p"
        color="text.secondary"
        sx={{ fontWeight: 400, lineHeight: 1.6, maxWidth: 440, mb: 5 }}
      >
        Your look, your music, what goes online and how it plays. Skip any of it and change it
        later.
      </Typography>

      <Stack
        spacing={1.5}
        alignItems="center"
        sx={{ '& > button': { minWidth: 250, borderRadius: 10 } }}
      >
        <Button
          variant="contained"
          size="large"
          fullWidth
          endIcon={<ArrowForwardRounded />}
          onClick={onStart}
        >
          Let&apos;s roll
        </Button>
        <Button
          size="large"
          fullWidth
          startIcon={<Icon icon={restoreIcon} />}
          disabled={backupBusy}
          onClick={() => void openBackupDialog('restore')}
        >
          Restore a backup
        </Button>
        <Button variant="text" color="inherit" fullWidth onClick={onSkip}>
          Skip setup
        </Button>
      </Stack>
      {backupDialog}
    </Stack>
  );
}

function AppearanceStep() {
  const { state, dispatch } = useContext(store);
  const [themeMode, setThemeMode] = useState<ThemeMode>(getThemeMode);
  const [themes] = useState(getAllThemes);
  const systemIsDark = useMediaQuery('(prefers-color-scheme: dark)');

  const locked = state.appTheme.only;
  const shownMode = locked ? (locked === 'dark' ? 2 : 1) : themeMode;
  // A one-mode theme doesn't change the choice above, so the other previews keep to it.
  const previewMode = themeMode === 2 || (themeMode === 0 && systemIsDark) ? 'dark' : 'light';

  return (
    <StepPage
      title="Pick your vibe"
      text="Though you can also make your own theme in Settings later."
    >
      <Box
        role="radiogroup"
        aria-label="Theme"
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}
      >
        {THEME_MODES.map(({ mode, label, icon }) => (
          <PickCard
            key={mode}
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: 'center',
              justifyContent: 'center',
              gap: { xs: 0.5, sm: 1.5 },
              minHeight: 60,
              p: 1,
            }}
          >
            <input
              type="radio"
              name="theme-mode"
              checked={shownMode === mode}
              disabled={!!locked}
              onChange={() => {
                setThemeMode(mode);
                dispatch({ type: 'SET_THEME_MODE', payload: mode });
              }}
            />
            <Icon icon={icon} width="1.5rem" />
            <Typography component="span">{label}</Typography>
          </PickCard>
        ))}
      </Box>
      <Typography
        variant="body2"
        color="text.secondary"
        role="status"
        sx={{ mt: 1, minHeight: '1.5em' }}
      >
        {locked && `${state.appTheme.name} only comes in ${locked}.`}
      </Typography>

      <Typography
        id="onboarding-colour-theme"
        variant="subtitle1"
        component="h2"
        sx={{ fontWeight: 600, mt: 1.5, mb: 1 }}
      >
        Colour Theme
      </Typography>
      <Box
        role="radiogroup"
        aria-labelledby="onboarding-colour-theme"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' },
          gap: 1.5,
        }}
      >
        {themes.map(t => (
          <PickCard key={t.name}>
            <input
              type="radio"
              name="colour-theme"
              checked={state.appTheme.name === t.name}
              onChange={() => dispatch({ type: 'SET_APP_THEME', payload: t })}
            />
            <ThemePreview theme={t} mode={previewMode} />
            <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.75, minHeight: 44 }}>
              <Typography component="span" variant="body2" sx={{ flex: 1 }}>
                {t.name}
              </Typography>
              <Icon className="picked" icon={pickedIcon} width={20} />
            </Stack>
          </PickCard>
        ))}
      </Box>
    </StepPage>
  );
}

function MusicStep() {
  return (
    <StepPage
      title="Where's the good stuff?"
      text="Add folders from this device, connect a server, or both."
    >
      <MusicSourcesSection setup />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, mb: 3 }}>
        Subfolders are automatically included. Plays MP3, FLAC, WAV, AAC, OGG, Opus and M4A. Scanning starts when
        you continue.
      </Typography>
      <RowGroup>
        <SwitchRow
          icon={folderSyncIcon}
          title="Watch music folders"
          description="Rescans automatically when songs are added, edited or removed. Can be slow on network drives."
          get={getWatchFolders}
          set={setWatchFolders}
        />
      </RowGroup>
    </StepPage>
  );
}

function ScrobblingRow() {
  const { invokeEventToMainProcess } = useIpc();
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState<string[]>([]);

  // Read again on close, when the answer may have changed.
  useEffect(() => {
    if (open) return;
    invokeEventToMainProcess('scrobbler-status', undefined)
      .then(s => setConnected((s as ScrobblerStatus).filter(p => p.connected).map(p => p.label)))
      .catch(() => undefined);
  }, [open, invokeEventToMainProcess]);

  return (
    <>
      <SettingsRow
        icon={scrobbleIcon}
        title="Scrobbling"
        description={
          connected.length
            ? `Connected to ${connected.join(', ')}`
            : 'Send each song you play to Last.fm, Libre.fm, ListenBrainz or a GNU FM server.'
        }
        control={
          <Button onClick={() => setOpen(true)}>{connected.length ? 'Manage' : 'Connect'}</Button>
        }
      />
      <AppDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Scrobbling"
        maxWidth="md"
        actions={
          <Button variant="contained" onClick={() => setOpen(false)}>
            Close
          </Button>
        }
      >
        <ScrobblingSettings />
      </AppDialog>
    </>
  );
}

function OnlineStep() {
  return (
    <StepPage
      title="What can go online?"
      text="Some quality of life online features you can choose from."
    >
      <RowGroup title="Look things up">
        <SwitchRow
          icon={lyricsIcon}
          title="Online lyrics"
          description="Find missing lyrics via LRCLIB."
          get={() => getLrclibLookup() === 'on'}
          set={on => setLrclibLookup(on ? 'on' : 'off')}
        />
        <OnlineTagsSettings />
        <SwitchRow
          icon={artistIcon}
          title="Fetch artist images"
          description="Load artist pictures via TheAudioDB."
          get={getArtistImageFetchingEnabled}
          set={setArtistImageFetchingEnabled}
        />
      </RowGroup>
      <RowGroup title="Share what you play">
        <ScrobblingRow />
        <SwitchRow
          icon={<DiscordIcon viewBox="0 0 24 24" className="icon-themed" width={32} height={32} />}
          title="Discord Presence"
          description="Show what's you're playing on your Discord profile. Discord needs to be installed and running."
          get={getDiscordEnabled}
          set={setDiscordEnabled}
        />
      </RowGroup>
    </StepPage>
  );
}

const smartShuffleOn = () => {
  const s = getSettings();
  return s.moodAnalysisEnabled && s.smartRecommendationsEnabled && s.smartShuffleEnabled;
};

/** Smart Shuffle does nothing without the other two, so one switch covers all three here. */
function setSmartShuffle(on: boolean) {
  setMoodAnalysisEnabled(on);
  setSmartRecommendationsEnabled(on);
  if (on) setSmartShuffleEnabled(true);
  refreshSmartShuffle();
  void moodScan.sync();
}

function PlaybackStep() {
  const [transitions, setTransitions] = useState(getTransitionSettings);
  const [normalization, setNormalizationState] = useState(getNormalization);
  const saveTransitions = (patch: Partial<TransitionSettings>) => {
    const next = { ...transitions, ...patch };
    setTransitions(next);
    setTransitionSettings(next);
  };

  return (
    <StepPage
      title="How should it play?"
      text="Playback is already gapless but if need you can enable these advance features."
    >
      <RowGroup title="Sound">
        <SettingsRow
          icon={crossfadeIcon}
          titleId="onboarding-crossfade"
          title="Crossfade"
          description="Blend the end of each song into the next."
          control={
            <ChoiceSelect
              labelledBy="onboarding-crossfade"
              value={transitions.auto}
              choices={AUTO_CHOICES}
              onChange={auto => saveTransitions({ auto })}
            />
          }
          expanded={transitions.auto !== 'off'}
        >
          <SliderSubRow
            icon={timerIcon}
            label="Crossfade length"
            value={transitions.crossfadeSeconds}
            range={TRANSITION_RANGES.crossfadeSeconds}
            format={s => `${s} s`}
            onChange={crossfadeSeconds => setTransitions(t => ({ ...t, crossfadeSeconds }))}
            onCommit={crossfadeSeconds => saveTransitions({ crossfadeSeconds })}
          />
        </SettingsRow>
        <SettingsRow
          icon={gaugeIcon}
          titleId="onboarding-replaygain"
          title="ReplayGain"
          description="Play songs at one loudness, from ReplayGain tags or the Quality Checker. Local files only."
          control={
            <ChoiceSelect
              labelledBy="onboarding-replaygain"
              value={normalization}
              choices={NORMALIZATION_CHOICES}
              onChange={next => {
                setNormalizationState(next);
                setNormalization(next);
              }}
            />
          }
        />
      </RowGroup>
      <RowGroup title="Listening">
        <SwitchRow
          icon={shuffleIcon}
          title={
            <>
              Smart Shuffle
              <Chip
                component="span"
                label="Beta"
                size="small"
                color="primary"
                variant="outlined"
                sx={{ height: 20, ml: 1 }}
              />
            </>
          }
          description="Intelligently build/update your queue based on the track you tend to stay more on that perticular mood of time. Also turns on Mood Analysis and Smart Recommendations. requires a 4 MB of machine learning models from essentia.upf.edu (non-commercial licence)."
          get={smartShuffleOn}
          set={setSmartShuffle}
        />
        <PlaybackHistorySettings />
        {/* macOS keeps the app running in the Dock when its window closes. */}
        {process.platform !== 'darwin' && (
          <SwitchRow
            icon={closeWindowIcon}
            title="Close to tray"
            description="The close button hides the window to the tray and the music keeps playing."
            get={getCloseToTray}
            set={setCloseToTray}
          />
        )}
      </RowGroup>
    </StepPage>
  );
}

function DoneStep({
  scanning,
  skipped,
  onJump,
}: {
  scanning: boolean;
  skipped: boolean;
  onJump: (_step: StepId) => void;
}) {
  const { invokeEventToMainProcess } = useIpc();
  const { state } = useContext(store);
  const [settings] = useState(getSettings);
  const [extras, setExtras] = useState<Omit<SetupExtras, 'lockedMode'>>({
    folders: 0,
    servers: 0,
    scrobblers: [],
  });

  useEffect(() => {
    Promise.all([
      invokeEventToMainProcess('get-music-folders', undefined),
      invokeEventToMainProcess('get-sources', undefined),
      invokeEventToMainProcess('scrobbler-status', undefined),
    ])
      .then(([folders, sources, scrobblers]) =>
        setExtras({
          folders: (folders as unknown[]).length,
          servers: (sources as unknown[]).length,
          scrobblers: (scrobblers as ScrobblerStatus).filter(p => p.connected).map(p => p.label),
        })
      )
      .catch(() => undefined);
  }, [invokeEventToMainProcess]);

  const summary = setupSummary(settings, { ...extras, lockedMode: state.appTheme.only });
  const tracks = state.libraryStats?.songs ?? 0;
  const ready = `${tracks.toLocaleString()} ${tracks === 1 ? 'track' : 'tracks'} ready to play.`;

  let title = "You're all set.";
  let text =
    tracks > 0 ? ready : 'Add music any time from Settings, or drop a folder on the window.';
  if (scanning) {
    title = skipped ? title : 'Building your library…';
    text = skipped
      ? 'The scan carries on in the background.'
      : 'You can go in as soon as the scan finishes.';
  }

  return (
    <StepPage title={title} text={text}>
      <Box sx={{ position: 'relative', mt: 12 }}>
        <Box
          component="img"
          src={peekUpSmile}
          alt=""
          sx={{
            position: 'absolute',
            right: 40,
            bottom: '100%',
            mb: '-25px',
            transform: 'rotate(-3deg)',
            height: 122,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        />
        {/* Positioned, so it covers the bottom of the picture. */}
        <Card variant="outlined" sx={{ position: 'relative', bgcolor: 'surfaces.elevated' }}>
          <List disablePadding>
            {SETUP_STEPS.map((s, i) => (
              <ListItem key={s.id} disablePadding divider={i < SETUP_STEPS.length - 1}>
                <ListItemButton onClick={() => onJump(s.id)}>
                  <ListItemIcon>
                    <Icon icon={s.icon} width="2rem" />
                  </ListItemIcon>
                  <ListItemText primary={s.label} secondary={summary[s.id]} />
                  <Icon
                    icon={chevronRightIcon}
                    width={20}
                    style={{ flexShrink: 0, opacity: 0.7 }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Card>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        You can customize all of it anytime from Settings!
      </Typography>
    </StepPage>
  );
}

const Onboarding: React.FC<OnboardingProps> = ({ onFinish }) => {
  const { invokeEventToMainProcess } = useIpc();
  const [step, setStep] = useState<StepId>('greeting');
  /** The side a step slides in from: 1 going forward, -1 going back. 0 to or from the greeting. */
  const [direction, setDirection] = useState(0);
  const reducedMotion = useReducedMotion();
  /** Where "Skip setup" was pressed; Back returns there. */
  const [skippedFrom, setSkippedFrom] = useState<StepId | null>(null);
  const skipped = skippedFrom !== null;
  const index = ORDER.indexOf(step);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Leaving Music again only rescans when the sources have changed.
  const [scans, setScans] = useState(0);
  const scanChain = useRef(Promise.resolve());
  const scannedKey = useRef('');
  const scanSources = useCallback(async () => {
    const [folders, sources] = (await Promise.all([
      invokeEventToMainProcess('get-music-folders', undefined),
      invokeEventToMainProcess('get-sources', undefined),
    ])) as { Id: number }[][];
    const key = [...folders.map(f => `f${f.Id}`), ...sources.map(s => `s${s.Id}`)].join();
    if (key === scannedKey.current) return;
    scannedKey.current = key;
    if (!key) return;
    const busy = async () =>
      ((await invokeEventToMainProcess('get-scan-status', undefined)) as { isScanning: boolean })
        .isScanning;
    // A dropped folder starts a scan of its own, and a second one is refused.
    while (await busy()) await new Promise(r => setTimeout(r, 400));
    // Resolves when the scan finishes, which enables the last page's button.
    await invokeEventToMainProcess('scan-media', undefined);
  }, [invokeEventToMainProcess]);

  const startScan = () => {
    setScans(n => n + 1);
    scanChain.current = scanChain.current
      .then(scanSources)
      .catch(() => undefined)
      .finally(() => setScans(n => n - 1));
  };

  const go = (next: StepId, skippedAt: StepId | null = null) => {
    if (step === 'music') startScan();
    setSkippedFrom(skippedAt);
    const target = ORDER.indexOf(next);
    setDirection(index === 0 || target === 0 ? 0 : Math.sign(target - index));
    setStep(next);
  };
  const skip = () => go('done', step);

  const finish = () => {
    completeOnboarding({ skipped });
    onFinish();
  };

  const stepperIndex = SETUP_STEPS.findIndex(s => s.id === step);
  const done = step === 'done';

  const renderStep = () => {
    switch (step) {
      case 'greeting':
        return <Greeting onStart={() => go('appearance')} onSkip={skip} />;
      case 'appearance':
        return <AppearanceStep />;
      case 'music':
        return <MusicStep />;
      case 'online':
        return <OnlineStep />;
      case 'playback':
        return <PlaybackStep />;
      case 'done':
        return <DoneStep scanning={scans > 0} skipped={skipped} onJump={go} />;
    }
  };

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        top: 32, // clear the titlebar
        bgcolor: 'background.default',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 5,
      }}
    >
      {stepperIndex >= 0 && (
        <Box sx={{ px: 3, pt: 3, pb: 1 }}>
          <Stepper activeStep={stepperIndex} alternativeLabel sx={{ maxWidth: 680, mx: 'auto' }}>
            {SETUP_STEPS.map(s => (
              <Step key={s.id}>
                <StepLabel>{s.label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </Box>
      )}

      {/* Keyed, so each step starts at the top with a scrollbar measured for it. */}
      <Box key={step} sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <Box
          ref={scrollRef}
          sx={{ height: '100%', overflowY: 'auto', overflowX: 'hidden', display: 'flex', p: 3 }}
        >
          <motion.div
            initial={{
              opacity: 0,
              ...(!reducedMotion && (direction ? { x: direction * DRILL_X } : { y: 16 })),
            }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={direction ? DRILL : { duration: 0.28 }}
            // Auto margins centre the greeting; centring the flex box would cut off its top.
            style={{ width: '100%', height: 'fit-content', margin: index === 0 ? 'auto' : 0 }}
          >
            {renderStep()}
          </motion.div>
        </Box>
        <FloatingScrollbar targetRef={scrollRef} />
      </Box>

      {index > 0 && (
        <Box sx={{ px: 3, py: 2 }}>
          <Stack
            direction="row"
            alignItems="center"
            sx={{ ...COLUMN, flexWrap: 'wrap', columnGap: 2, rowGap: 1.5 }}
          >
            <Button
              variant="text"
              color="inherit"
              startIcon={<ArrowBackRounded />}
              onClick={() => go(skippedFrom ?? ORDER[index - 1])}
            >
              Back
            </Button>
            {/* Keep Skip away from the primary CTA to avoid accidental exits. */}
            {!done && (
              <Button variant="text" color="inherit" onClick={skip} sx={{ opacity: 0.7 }}>
                Skip setup
              </Button>
            )}
            <Box sx={{ flex: 1 }} />
            <ScanStatus waiting={scans > 0} />
            <Button
              variant="contained"
              endIcon={<ArrowForwardRounded />}
              disabled={done && scans > 0 && !skipped}
              onClick={() => (done ? finish() : go(ORDER[index + 1]))}
            >
              {done ? 'Enter XeroTunes' : 'Continue'}
            </Button>
          </Stack>
        </Box>
      )}
    </Box>
  );
};

export default Onboarding;
