import React, { useContext } from 'react';
import {
  alpha,
  Alert,
  Container,
  Button,
  Accordion,
  Fade,
  AccordionSummary,
  CircularProgress,
  Typography,
  AccordionDetails,
  List,
  ListSubheader,
  Collapse,
  ListItem,
  ListItemIcon,
  ListItemText,
  Box,
  Stack,
  Select,
  MenuItem,
  Chip,
  Tooltip,
  Checkbox,
  FormControlLabel,
  TextField,
  Divider,
  useTheme,
  Card,
  ButtonBase,
  type Theme,
} from '@mui/material';
import { Icon, type IconifyIcon } from '@iconify/react';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PageToolbar from '../components/PageToolbar';
import XTSwitch from '../components/XTSwitch';
import MusicSourcesSection from '../components/MusicSourcesSection';
import SyncProgressPanel from '../components/SyncProgressPanel';
import windowPlayIcon from '@iconify/icons-fluent/window-play-20-regular';
import vinylIcon from '@iconify/icons-fluent/record-24-regular';
import speakerIcon from '@iconify/icons-fluent/speaker-2-24-regular';
import syncIcon from '@iconify/icons-fluent/arrow-sync-24-regular';
import zoomIcon from '@iconify/icons-fluent/zoom-in-24-regular';
import windowIcon from '@iconify/icons-fluent/window-24-regular';
import closeWindowIcon from '@iconify/icons-fluent/dismiss-square-24-regular';
import leftMenuIcon from '@iconify/icons-fluent/panel-left-24-regular';
import accessibilityIcon from '@iconify/icons-fluent/accessibility-24-regular';
import FloatingScrollbar from '../components/FloatingScrollbar';
import streamIcon from '@iconify/icons-fluent/live-24-regular';
import checkmarkCircleIcon from '@iconify/icons-fluent/checkmark-circle-16-filled';
import windowHeaderIcon from '@iconify/icons-fluent/window-header-vertical-20-regular';
import minimizeIcon from '@iconify/icons-fluent/minimize-16-regular';
import maximizeIcon from '@iconify/icons-fluent/maximize-16-regular';
import closeIcon from '@iconify/icons-fluent/dismiss-16-regular';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-16-regular';
import chevronUpIcon from '@iconify/icons-fluent/chevron-up-16-regular';
import artistIcon from '@iconify/icons-fluent/mic-24-regular';
import scrobbleIcon from '@iconify/icons-fluent/cloud-sync-24-regular';
import duplicateIcon from '@iconify/icons-fluent/document-copy-24-regular';
import warningIcon from '@iconify/icons-fluent/warning-24-regular';
import archiveIcon from '@iconify/icons-fluent/archive-24-regular';
import darkThemeIcon from '@iconify/icons-fluent/dark-theme-24-regular';
import colorIcon from '@iconify/icons-fluent/color-24-regular';
import addIcon from '@iconify/icons-fluent/add-24-regular';
import sparkleIcon from '@iconify/icons-fluent/sparkle-24-regular';
import shuffleIcon from '@iconify/icons-fluent/arrow-shuffle-24-regular';
import moodIcon from '@iconify/icons-fluent/headphones-sound-wave-24-regular';
import lyricsIcon from '@iconify/icons-fluent/text-quote-24-regular';
import historyIcon from '@iconify/icons-fluent/history-24-regular';
import lockIcon from '@iconify/icons-fluent/lock-closed-24-regular';
import incognitoIcon from '@iconify/icons-fluent/incognito-24-regular';
import keepForIcon from '@iconify/icons-fluent/calendar-clock-24-regular';
import crossfadeIcon from '@iconify/icons-fluent/arrow-swap-24-regular';
import desktopIcon from '@iconify/icons-fluent/desktop-24-regular';
import alertIcon from '@iconify/icons-fluent/alert-24-regular';
import folderSyncIcon from '@iconify/icons-fluent/folder-sync-24-regular';
import globeIcon from '@iconify/icons-fluent/globe-24-regular';
import deleteIcon from '@iconify/icons-fluent/delete-24-regular';
import peekUpSmile from '../../assets/mascot/rei-peek-up-smile.png';
import GnomeCloseIcon from 'svg-react-loader?name=GnomeCloseIcon!../../assets/icons/gnome-close.svg';
import GnomeMinimizeIcon from 'svg-react-loader?name=GnomeMinimizeIcon!../../assets/icons/gnome-minimize.svg';
import GnomeResizeIcon from 'svg-react-loader?name=GnomeResizeIcon!../../assets/icons/gnome-resize.svg';
import { useIpc } from '../state/ipc';
import { setPrivateMode, usePrivateMode } from '../utils/privateMode';
import { store } from '../utils/store';
import { motion, useReducedMotion } from 'motion/react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import TransitionsPage from './settings/TransitionsPage';
import LeftMenuPage from './settings/LeftMenuPage';
import PlaybackPage from './settings/PlaybackPage';
import { SettingsGroup, SettingsNavCard, SettingsSubRow } from './settings/SettingsList';
import { SETTINGS_PAGES, type SettingsPageId } from './settings/settingsTree';
import {
  featureGroupSx,
  insetSurface,
  QUIET_SWITCH,
  subheaderSx,
  subOptionsSx,
} from './settings/settingsSx';
import crumbChevronIcon from '@iconify/icons-fluent/chevron-right-16-filled';
import {
  getOverlayEnabled,
  setOverlayEnabled,
  getStartInVinylMode,
  setStartInVinylMode,
  getRememberWindow,
  setRememberWindow,
  getCloseToTray,
  setCloseToTray,
  onCloseToTrayChange,
  WINDOW_SCALE_EVENT,
  getArtistImageFetchingEnabled,
  getLrclibLookup,
  setLrclibLookup,
  getMoodAnalysisEnabled,
  setMoodAnalysisEnabled,
  getMoodUseLyrics,
  setMoodUseLyrics,
  getMoodMultiThread,
  setMoodMultiThread,
  getSmartRecommendationsEnabled,
  setSmartRecommendationsEnabled,
  getSmartShuffleEnabled,
  setSmartShuffleEnabled,
  getStreamHistoryDays,
  setStreamHistoryDays,
  setArtistImageFetchingEnabled,
  getWindowScale,
  setWindowScale,
  getTitleBarStyle,
  getMultiArtistSeparators,
  setMultiArtistSeparators,
  getMultiArtistExceptions,
  setMultiArtistExceptions,
  getWatchFolders,
  setWatchFolders,
  getPlaybackHistoryEnabled,
  setPlaybackHistoryEnabled,
  getPlaybackHistoryDays,
  setPlaybackHistoryDays,
  getThemeMode,
  getAllThemes,
  saveCustomTheme,
  deleteCustomTheme,
  uniqueThemeName,
} from '../utils/LocStoreUtil';
import BackupDialog from '../components/BackupDialog';
import ChangelogDialog from '../components/ChangelogDialog';
import LicensesDialog from '../components/LicensesDialog';
import type { BackupCounts, BackupPart } from '../../config/backupParts';

// Stable, so the closed dialog doesn't see new counts on every render.
const NO_COUNTS: BackupCounts = {};
import { MOOD_WORKERS, moodScan, useMoodScan } from '../utils/moodScan';
import { forgetListeningHistory, refreshSmartShuffle } from '../utils/smartShuffle';
import {
  STREAM_HISTORY_DAY_OPTIONS,
  PLAYBACK_HISTORY_DAY_OPTIONS,
  WINDOW_SCALE_OPTIONS,
  TitleBarStyle,
  ThemeMode,
} from '../../config/app_settings';
import { AMETHYST, AppTheme, isBuiltInTheme, parseTheme } from '../../config/theme';
import ThemeEditorDialog from '../components/ThemeEditorDialog';
import FactoryResetDialog from '../components/FactoryResetDialog';
import DuplicateTracksDialog from '../components/DuplicateTracksDialog';
import OnlineTagsSettings from './settings/OnlineTagsSettings';
import XeroLogoMark from '../components/XeroLogoMark';
import { checkForUpdate, useUpdateStatus } from '../utils/useUpdateStatus';
import { gnomeCircleBgFor, gnomeIconFilterFor } from '../components/Titlebar';
import { useConfirm, ConfirmOptions } from '../utils/useConfirm';
import { APP_DISPLAY_NAME, OS_MAC, OS_WINDOWS, SITE_URL } from '../../config/constants';
import type {
  ScrobblerStatus,
  ScrobbleProvider,
  ProviderStatus,
} from '../../main/modules/Scrobbler';
import type {
  SignInProtectionResult,
  SignInProtectionStatus,
} from '../../main/modules/SignInProtection';
import os from 'os';

interface AppInfo {
  name: string;
  version: string;
  channel: string;
  license: string;
  repo: string;
  electron: string;
  chrome: string;
  node: string;
  platform: string;
  dataDir: string;
}

const MotionContainer = motion.create(Container);

// Pages a Settings card drills into, as in Windows Settings; the title becomes a breadcrumb.
type SubpageId = SettingsPageId;

/** Pages with a component of their own. The rest are sections of this file, in `sectionPages`. */
const PAGE_COMPONENTS: Partial<
  Record<SubpageId, React.ComponentType<{ open: (_id: SubpageId) => void }>>
> = { playback: PlaybackPage, transitions: TransitionsPage, leftmenu: LeftMenuPage };
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_LABELS: Record<number, string> = {
  30: '1 month',
  90: '3 months',
  180: '6 months',
  365: '1 year',
  0: 'Forever',
};
const keepLabel = (days: number) => KEEP_LABELS[days] ?? `${days} days`;

const PAGE_ICONS: Record<SubpageId, IconifyIcon> = {
  playback: speakerIcon,
  transitions: crossfadeIcon,
  appearance: colorIcon,
  smart: sparkleIcon,
  display: desktopIcon,
  leftmenu: leftMenuIcon,
  streams: streamIcon,
  artists: artistIcon,
  notifications: alertIcon,
  scrobbling: scrobbleIcon,
  online: globeIcon,
  security: lockIcon,
};
const TOP_PAGES = (Object.keys(SETTINGS_PAGES) as SubpageId[]).filter(
  id => !SETTINGS_PAGES[id].parent
);
const isSubpage = (id: string | null): id is SubpageId =>
  !!id && Object.prototype.hasOwnProperty.call(SETTINGS_PAGES, id);
const trailOf = (id: SubpageId | null): SubpageId[] =>
  id ? [...trailOf(SETTINGS_PAGES[id].parent ?? null), id] : [];

// Windows 11 Settings' drill-in: the page swaps at once and the new one slides in from the
// side it is entered from, on Fluent's decelerate curve.
const DRILL = { duration: 0.3, ease: [0.1, 0.9, 0.2, 1] as const };
const DRILL_X = 40;
// The list and every sub-page share one width, so a drill-in lands where the list was.
const PAGE_WIDTH = 'xl';

const crumbSx = {
  font: 'inherit',
  color: 'text.secondary',
  borderRadius: 1,
  transition: 'color 150ms',
  // 44px to tap without making the title row any taller, which would shift the page.
  '&::before': { content: '""', position: 'absolute', inset: '-8px -4px' },
  '&:hover': { color: 'text.primary' },
  '&.Mui-focusVisible': {
    outline: (theme: Theme) => `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
  },
  '&.Mui-disabled': { color: 'text.primary' },
} as const;

interface TitlebarStyleOption {
  value: TitleBarStyle;
  label: string;
  description: string;
  macOnly?: boolean;
}

const TITLEBAR_STYLE_OPTIONS: TitlebarStyleOption[] = [
  {
    value: 'default',
    label: 'System Default',
    description: 'Automatically picks style based on OS',
  },
  {
    value: 'mac',
    label: 'macOS',
    description: 'Native macOS traffic lights',
    macOnly: true,
  },
  {
    value: 'mac-fake',
    label: 'macOS (fake)',
    description: 'macOS-style traffic lights on any OS',
  },
  {
    value: 'windows',
    label: 'Windows',
    description: 'Windows-style minimize / maximize / close',
  },
  {
    value: 'linux-gnome',
    label: 'GNOME',
    description: 'GNOME Adwaita style window controls',
  },
  {
    value: 'linux-kde',
    label: 'KDE Plasma',
    description: 'KDE Breeze style window controls',
  },
];

interface TitlebarPreviewProps {
  style: TitleBarStyle;
}

const TitlebarPreview: React.FC<TitlebarPreviewProps> = ({ style }) => {
  const theme = useTheme();
  const bg = theme.palette.background.default;
  const iconColor = theme.palette.text.secondary;

  const circleSx = (bgColor: string, hoverFilter: string, size = 12) => ({
    borderRadius: '50%',
    width: size,
    height: size,
    bgcolor: bgColor,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'filter 0.1s',
    '&:hover': { filter: hoverFilter },
  });

  const flatBtnSx = (hoverBg: string) => ({
    width: 30,
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    transition: 'background-color 0.1s ease-in-out',
    '&:hover': { bgcolor: hoverBg },
  });

  switch (style) {
    case 'mac':
    case 'mac-fake':
      return (
        <Box
          sx={{
            height: 28,
            bgcolor: bg,
            display: 'flex',
            alignItems: 'center',
            pl: '10px',
            gap: '5px',
          }}
        >
          <Box sx={circleSx('#ff5f56', 'brightness(0.85)')}>
            <Icon icon={closeIcon} height={7} color="rgba(0,0,0,0.4)" />
          </Box>
          <Box sx={circleSx('#ffbd2e', 'brightness(0.85)')}>
            <Icon icon={minimizeIcon} height={7} color="rgba(0,0,0,0.4)" />
          </Box>
          <Box sx={circleSx('#27c93f', 'brightness(0.85)')} />
        </Box>
      );

    case 'windows':
      return (
        <Box sx={{ height: 28, bgcolor: bg, display: 'flex', alignItems: 'center' }}>
          <Box sx={{ flex: 1 }} />
          <Box sx={flatBtnSx(alpha(theme.palette.text.primary, 0.05))}>
            <Icon icon={minimizeIcon} height={10} color={iconColor} />
          </Box>
          <Box sx={flatBtnSx(alpha(theme.palette.text.primary, 0.05))}>
            <Icon icon={maximizeIcon} height={10} color={iconColor} />
          </Box>
          <Box sx={flatBtnSx('error.main')}>
            <Icon icon={closeIcon} height={10} color={iconColor} />
          </Box>
        </Box>
      );

    case 'linux-gnome':
      return (
        <Box
          sx={{
            height: 28,
            bgcolor: bg,
            display: 'flex',
            alignItems: 'center',
            pl: '10px',
            gap: '5px',
          }}
        >
          <Box sx={{ flex: 1 }} />
          <Box sx={circleSx(gnomeCircleBgFor(theme), 'brightness(1.4)', 13)}>
            <GnomeMinimizeIcon
              width={15}
              height={10}
              viewBox="0 0 16 16"
              style={{ filter: gnomeIconFilterFor(theme) }}
            />
          </Box>
          <Box sx={circleSx(gnomeCircleBgFor(theme), 'brightness(1.4)', 13)}>
            <GnomeResizeIcon
              width={8}
              height={8}
              viewBox="0 0 16 16"
              style={{ filter: gnomeIconFilterFor(theme) }}
            />
          </Box>
          <Box sx={circleSx(gnomeCircleBgFor(theme), 'brightness(1.25)', 13)} mr={1}>
            <GnomeCloseIcon
              width={12}
              height={10}
              viewBox="0 0 15 16"
              style={{ filter: gnomeIconFilterFor(theme) }}
            />
          </Box>
        </Box>
      );

    case 'linux-kde':
      return (
        <Box sx={{ height: 28, bgcolor: bg, display: 'flex', alignItems: 'center' }}>
          <Box sx={{ flex: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '2px', pr: '8px' }}>
            {([chevronDownIcon, chevronUpIcon, closeIcon] as const).map((icon, i) => (
              <Box
                key={i}
                sx={{
                  width: 22,
                  height: 16,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  transition: 'background-color 0.1s ease-in-out',
                  '&:hover':
                    i === 2
                      ? { bgcolor: 'error.main' }
                      : { bgcolor: theme => alpha(theme.palette.text.primary, 0.12) },
                }}
              >
                <Icon icon={icon} height={9} color={iconColor} />
              </Box>
            ))}
          </Box>
        </Box>
      );

    case 'default':
    default:
      return (
        <Box sx={{ height: 28, bgcolor: bg, display: 'flex', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', pl: '8px', gap: '4px', opacity: 0.4 }}>
            {(['#ff5f56', '#ffbd2e', '#27c93f'] as const).map((c, i) => (
              <Box key={i} sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: c }} />
            ))}
          </Box>
          <Box sx={{ flex: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', opacity: 0.4 }}>
            {([minimizeIcon, maximizeIcon] as const).map((icon, i) => (
              <Box
                key={i}
                sx={{
                  width: 26,
                  height: 28,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon icon={icon} height={9} color={iconColor} />
              </Box>
            ))}
            <Box
              sx={{
                width: 26,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: theme => alpha(theme.palette.error.main, 0.55),
              }}
            >
              <Icon icon={closeIcon} height={9} color={theme.palette.error.contrastText} />
            </Box>
          </Box>
        </Box>
      );
  }
};

interface TitlebarStyleCardProps {
  option: TitlebarStyleOption;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}

const TitlebarStyleCard: React.FC<TitlebarStyleCardProps> = ({
  option,
  selected,
  disabled,
  onClick,
}) => {
  const card = (
    <Box
      onClick={disabled ? undefined : onClick}
      sx={{
        borderRadius: 1,
        border: '2px solid',
        borderColor: selected ? 'primary.main' : theme => alpha(theme.palette.text.primary, 0.08),
        overflow: 'hidden',
        cursor: disabled ? 'not-allowed' : 'default',
        opacity: disabled ? 0.38 : 1,
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        position: 'relative',
        userSelect: 'none',
        '&:hover': disabled
          ? {}
          : {
              borderColor: selected ? 'primary.main' : 'primary.light',
              boxShadow: theme => `0 0 0 1px ${theme.palette.primary.light}22`,
            },
      }}
    >
      {/* Titlebar preview */}
      <Box sx={{ height: 28, overflow: 'hidden' }}>
        <TitlebarPreview style={option.value} />
      </Box>

      {/* Fake window content area */}
      <Box
        sx={{
          height: 18,
          bgcolor: 'surfaces.elevated',
          display: 'flex',
          alignItems: 'center',
          px: 1,
          gap: 0.5,
        }}
      >
        <Box
          sx={{
            flex: 1,
            height: 3,
            borderRadius: 1,
            bgcolor: theme => alpha(theme.palette.text.primary, 0.07),
          }}
        />
        <Box
          sx={{
            width: '30%',
            height: 3,
            borderRadius: 1,
            bgcolor: theme => alpha(theme.palette.text.primary, 0.04),
          }}
        />
      </Box>

      {/* Label row */}
      <Box
        sx={{
          px: 1,
          pt: 0.75,
          pb: 0.75,
          bgcolor: 'background.paper',
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          flexWrap: 'wrap',
        }}
      >
        <Typography variant="caption" fontWeight={selected ? 600 : 400} fontSize="0.7rem" noWrap>
          {option.label}
        </Typography>
        {option.macOnly && (
          <Chip
            label="macOS"
            size="small"
            color="secondary"
            variant="outlined"
            sx={{
              height: 14,
              fontSize: '0.55rem',
              '& .MuiChip-label': { px: 0.6, py: 0 },
            }}
          />
        )}
      </Box>

      {/* Selected checkmark */}
      {selected && (
        <Box
          sx={{
            position: 'absolute',
            top: 4,
            right: 4,
            color: 'primary.main',
            lineHeight: 0,
          }}
        >
          <Icon icon={checkmarkCircleIcon} height={16} />
        </Box>
      )}
    </Box>
  );

  if (disabled) {
    return (
      <Tooltip title="Only available on macOS" placement="top" arrow>
        <span style={{ display: 'block' }}>{card}</span>
      </Tooltip>
    );
  }

  return card;
};

interface ChipListEditorProps {
  values: string[];
  onChange: (_next: string[]) => void;
  placeholder: string;
  ariaLabel: string;
  /**
   * When provided, removing a chip first asks for confirmation using the
   * returned options (native dialog). Return value built per-item so the
   * message can name the value being removed.
   */
  removeConfirm?: (_value: string) => ConfirmOptions;
}

const ChipListEditor: React.FC<ChipListEditorProps> = ({
  values,
  onChange,
  placeholder,
  ariaLabel,
  removeConfirm,
}) => {
  const [input, setInput] = React.useState('');
  const confirm = useConfirm();

  const addValue = (): void => {
    const value = input.trim();
    if (!value) return;
    // De-dupe case-insensitively to match how the scanner compares names.
    if (!values.some(existing => existing.toLowerCase() === value.toLowerCase())) {
      onChange([...values, value]);
    }
    setInput('');
  };

  const removeValue = async (target: string): Promise<void> => {
    if (removeConfirm && !(await confirm(removeConfirm(target)))) return;
    onChange(values.filter(v => v !== target));
  };

  return (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1 }}>
        {values.length === 0 ? (
          <Typography variant="caption" color="text.secondary">
            None
          </Typography>
        ) : (
          values.map(v => (
            <Chip key={v} label={v} onDelete={() => void removeValue(v)} size="small" />
          ))
        )}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <TextField
          size="small"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addValue();
            }
          }}
          placeholder={placeholder}
          inputProps={{ 'aria-label': ariaLabel }}
          sx={{ flex: 1, maxWidth: 420 }}
        />
        <Button
          onClick={addValue}
          variant="outlined"
          size="small"
          startIcon={<Icon icon={addIcon} height="1rem" />}
          disabled={!input.trim()}
        >
          Add
        </Button>
      </Box>
    </Box>
  );
};

const SCROBBLER_BLURBS: Record<ScrobbleProvider, string> = {
  lastfm: 'Send plays to your Last.fm profile',
  librefm: 'The free, open Last.fm alternative',
  listenbrainz: 'Paste the user token from listenbrainz.org/settings',
  gnufm: 'Any self-hosted GNU FM instance',
  'listenbrainz-custom': 'Your own ListenBrainz server',
};

interface ScrobblerRowProps {
  status: ProviderStatus;
  busy: boolean;
  awaitingApproval: boolean;
  actionError: string | null;
  onToggle: (enabled: boolean) => void;
  onDisconnect: () => void;
  onStartWebAuth: (baseUrl: string) => void;
  onFinishWebAuth: () => void;
  onConnectToken: (token: string, baseUrl: string) => void;
  /** Private mode is on: the switch shows off, and the saved choice comes back after. */
  paused: boolean;
}

const ScrobblerRow: React.FC<ScrobblerRowProps> = ({
  status,
  busy,
  awaitingApproval,
  actionError,
  onToggle,
  onDisconnect,
  onStartWebAuth,
  onFinishWebAuth,
  onConnectToken,
  paused,
}) => {
  const [baseUrl, setBaseUrl] = React.useState(status.baseUrl ?? '');
  const [token, setToken] = React.useState('');
  const tokenAuth = status.protocol === 'listenbrainz';

  const secondary = !status.configured
    ? 'This build ships without Last.fm API credentials'
    : status.connected
      ? `Connected as ${status.username ?? 'your account'}${
          status.pending ? ` - ${status.pending} waiting to send` : ''
        }${paused ? ' - Paused in private mode' : ''}`
      : awaitingApproval
        ? `Approve ${APP_DISPLAY_NAME} in your browser, then finish here`
        : SCROBBLER_BLURBS[status.provider];

  const connectDisabled =
    busy ||
    !status.configured ||
    (status.selfHosted && !baseUrl.trim()) ||
    (tokenAuth && !token.trim());

  return (
    <ListItem sx={{ flexWrap: 'wrap', rowGap: 1 }}>
      <ListItemIcon>
        <Icon icon={scrobbleIcon} width={'2rem'} />
      </ListItemIcon>
      <ListItemText primary={status.label} secondary={secondary} />
      <Stack direction="row" spacing={1} alignItems="center" sx={{ ml: 'auto', mr: 0.5 }}>
        {status.connected ? (
          <>
            <XTSwitch
              checked={status.enabled && !paused}
              disabled={paused}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onToggle(e.target.checked)}
            />
            <Button size="small" variant="outlined" disabled={busy} onClick={onDisconnect}>
              Disconnect
            </Button>
          </>
        ) : (
          <>
            {status.selfHosted && (
              <TextField
                size="small"
                placeholder="https://fm.example.org"
                value={baseUrl}
                onChange={e => setBaseUrl(e.target.value)}
                sx={{ width: 220 }}
              />
            )}
            {tokenAuth && (
              <TextField
                size="small"
                type="password"
                placeholder="User token"
                value={token}
                onChange={e => setToken(e.target.value)}
                sx={{ width: 180 }}
              />
            )}
            <Button
              size="small"
              variant={awaitingApproval ? 'contained' : 'outlined'}
              disableElevation
              disabled={connectDisabled}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
              onClick={() => {
                if (tokenAuth) {
                  onConnectToken(token, baseUrl);
                  setToken('');
                } else if (awaitingApproval) {
                  onFinishWebAuth();
                } else {
                  onStartWebAuth(baseUrl);
                }
              }}
            >
              {awaitingApproval ? "I've approved" : 'Connect'}
            </Button>
          </>
        )}
      </Stack>
      {(actionError ?? status.lastError) && (
        <Alert severity="error" variant="outlined" sx={{ width: '100%' }}>
          {actionError ?? status.lastError}
        </Alert>
      )}
    </ListItem>
  );
};

const Settings: React.FC = () => {
  const [resetExpanded, setResetExpanded] = React.useState<boolean>(false);
  const [overlayEnabled, setOverlayEnabledState] = React.useState<boolean>(getOverlayEnabled);
  const [startInVinyl, setStartInVinyl] = React.useState<boolean>(getStartInVinylMode);
  const [rememberWindow, setRememberWindowState] = React.useState<boolean>(getRememberWindow);
  const [closeToTray, setCloseToTrayState] = React.useState<boolean>(getCloseToTray);
  React.useEffect(() => onCloseToTrayChange(setCloseToTrayState), []);
  const [watchFolders, setWatchFoldersState] = React.useState<boolean>(getWatchFolders);
  const privateMode = usePrivateMode();
  const [playbackHistory, setPlaybackHistoryState] =
    React.useState<boolean>(getPlaybackHistoryEnabled);
  const [playbackHistoryDays, setPlaybackHistoryDaysState] =
    React.useState<number>(getPlaybackHistoryDays);
  const [artistImageFetchEnabled, setArtistImageFetchEnabledState] = React.useState<boolean>(
    getArtistImageFetchingEnabled()
  );
  const [lrclibOn, setLrclibOn] = React.useState<boolean>(() => getLrclibLookup() === 'on');
  const [moodEnabled, setMoodEnabledState] = React.useState<boolean>(getMoodAnalysisEnabled);
  const [moodLyrics, setMoodLyricsState] = React.useState<boolean>(getMoodUseLyrics);
  const [moodMultiThread, setMoodMultiThreadState] = React.useState<boolean>(getMoodMultiThread);
  const mood = useMoodScan();
  const showMultiThread =
    moodEnabled && (mood.status === 'running' || mood.status === 'downloading') && MOOD_WORKERS > 1;
  const [smartRec, setSmartRecState] = React.useState<boolean>(getSmartRecommendationsEnabled);
  const [smartShuffle, setSmartShuffleState] = React.useState<boolean>(getSmartShuffleEnabled);
  const [listeningHistory, setListeningHistory] = React.useState(0);
  const [missedArtists, setMissedArtists] = React.useState<number>(0);
  const [retryingArtists, setRetryingArtists] = React.useState<boolean>(false);
  const [lrclibCached, setLrclibCached] = React.useState<number>(0);
  const [scrobbler, setScrobbler] = React.useState<ScrobblerStatus | null>(null);
  const [scrobblerBusy, setScrobblerBusy] = React.useState<ScrobbleProvider | null>(null);
  const [scrobblerError, setScrobblerError] = React.useState<{
    provider: ScrobbleProvider;
    message: string;
  } | null>(null);
  const [awaitingApproval, setAwaitingApproval] = React.useState<ScrobbleProvider | null>(null);
  const [signInProtection, setSignInProtection] = React.useState<SignInProtectionStatus | null>(
    null
  );
  const [signInProtectionBusy, setSignInProtectionBusy] = React.useState(false);
  const [signInProtectionNote, setSignInProtectionNote] = React.useState<string | null>(null);
  const [windowScale, setWindowScaleState] = React.useState<number>(getWindowScale());
  const [streamHistoryDays, setStreamHistoryDaysState] =
    React.useState<number>(getStreamHistoryDays());
  const [titleBarStyle, setTitleBarStyleState] = React.useState<TitleBarStyle>(getTitleBarStyle());
  const [themeMode, setThemeModeState] = React.useState<ThemeMode>(getThemeMode());
  const [artistSeparators, setArtistSeparatorsState] =
    React.useState<string[]>(getMultiArtistSeparators);
  const [artistExceptions, setArtistExceptionsState] =
    React.useState<string[]>(getMultiArtistExceptions);
  const [artistRulesDirty, setArtistRulesDirty] = React.useState(false);
  const [themes, setThemes] = React.useState<AppTheme[]>(getAllThemes);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [duplicatesOpen, setDuplicatesOpen] = React.useState(false);
  const [appInfo, setAppInfo] = React.useState<AppInfo | null>(null);
  const update = useUpdateStatus();
  const [themeMessage, setThemeMessage] = React.useState<{ text: string; error?: boolean } | null>(
    null
  );
  const { invokeEventToMainProcess, sendEventToMainProcess } = useIpc();
  const confirm = useConfirm();
  // A shorter range deletes for good, so it asks first, naming how many go.
  const handlePlaybackHistoryDays = async (next: number) => {
    const shorter = next > 0 && (playbackHistoryDays === 0 || next < playbackHistoryDays);
    if (shorter) {
      const older = (await invokeEventToMainProcess('count-play-history-before', {
        before: Date.now() - next * DAY_MS,
      }).catch(() => 0)) as number;
      if (older > 0) {
        const ok = await confirm({
          title: 'Delete older Playback History?',
          message: `Delete ${older === 1 ? '1 song' : `${older} songs`} played more than ${keepLabel(next)} ago?`,
          detail: 'Songs played since then are kept.',
          confirmLabel: 'Delete',
          destructive: true,
        });
        if (!ok) return;
      }
    }
    setPlaybackHistoryDaysState(next);
    setPlaybackHistoryDays(next);
    if (shorter)
      void invokeEventToMainProcess('prune-play-history', undefined).catch(() => undefined);
  };
  const { state, dispatch } = useContext(store);
  const settingsScrollRef = React.useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const requestedPage = searchParams.get('page');
  const subpage = isSubpage(requestedPage) ? requestedPage : null;
  const trail = trailOf(subpage);
  const drillX = useReducedMotion() ? 0 : DRILL_X;
  // A page reached by going up comes in from the left.
  const lastDepth = React.useRef(trail.length);
  const enteredFromDeeper = trail.length < lastDepth.current;
  React.useEffect(() => {
    lastDepth.current = trail.length;
  }, [trail.length]);
  // Where the list was, so coming back from a sub-page lands on the card that opened it.
  const rootScrollTop = React.useRef(0);
  React.useLayoutEffect(() => {
    const el = settingsScrollRef.current;
    if (el) el.scrollTop = subpage ? 0 : rootScrollTop.current;
  }, [subpage]);
  // Each drill-in counts the ones before it, so going up pops back through them rather
  // than pushing, and the title bar's back button doesn't lead back down.
  const pushes = (location.state as { settingsPushes?: number } | null)?.settingsPushes ?? 0;
  const openSubpage = (id: SubpageId) => {
    if (!subpage) rootScrollTop.current = settingsScrollRef.current?.scrollTop ?? 0;
    navigate({ search: `?page=${id}` }, { state: { settingsPushes: pushes + 1 } });
  };
  const goUpTo = (id: SubpageId | null) => {
    const steps = trail.length - trailOf(id).length;
    if (steps <= 0) return;
    if (pushes >= steps) navigate(-steps);
    else navigate({ search: id ? `?page=${id}` : '' }, { replace: true });
  };
  const SubpageView = subpage ? PAGE_COMPONENTS[subpage] : undefined;
  const { isScanningLibrary, scanMode } = state;
  const basicScanning = isScanningLibrary && scanMode === 'basic';
  const fullScanning = isScanningLibrary && scanMode === 'full';
  const [changelogOpen, setChangelogOpen] = React.useState(false);
  const [licensesOpen, setLicensesOpen] = React.useState(false);
  const [backupBusy, setBackupBusy] = React.useState(false);
  const [backupOpen, setBackupOpen] = React.useState(false);
  const [backupDialog, setBackupDialog] = React.useState<{
    mode: 'backup' | 'restore';
    counts: BackupCounts;
    file?: string;
    createdAt?: number;
    unsupported?: number;
  } | null>(null);

  // Main shows the file pickers and every result or error itself.
  const openBackupDialog = async (mode: 'backup' | 'restore') => {
    setBackupBusy(true);
    try {
      if (mode === 'backup') {
        const counts = (await invokeEventToMainProcess(
          'backup-summary',
          undefined
        )) as BackupCounts;
        setBackupDialog({ mode, counts });
        setBackupOpen(true);
      } else {
        const pick = (await invokeEventToMainProcess('restore-pick', undefined)) as {
          file?: string;
          counts?: BackupCounts;
          createdAt?: number;
          unsupported?: number;
        };
        if (pick?.file && pick.counts) {
          setBackupDialog({
            mode,
            counts: pick.counts,
            file: pick.file,
            createdAt: pick.createdAt,
            unsupported: pick.unsupported,
          });
          setBackupOpen(true);
        }
      }
    } catch (err) {
      console.error('Backup dialog failed to open:', err);
    } finally {
      setBackupBusy(false);
    }
  };
  const confirmBackupDialog = async (parts: BackupPart[]) => {
    const current = backupDialog;
    setBackupOpen(false);
    if (!current) return;
    setBackupBusy(true);
    // A successful restore relaunches the app from main, so this only returns otherwise.
    await invokeEventToMainProcess(
      current.mode === 'backup' ? 'backup-library' : 'restore-library',
      { parts, file: current.file }
    ).catch(() => undefined);
    setBackupBusy(false);
  };
  const applyingArtistRules = isScanningLibrary && scanMode === 'artists';
  const theme = useTheme();
  const currOs = os.type();

  const signInProtectionHint =
    signInProtection && !signInProtection.available && !signInProtection.enabled
      ? 'Unavailable: no system keyring, such as GNOME Keyring or KWallet, was found on this computer.'
      : currOs === OS_MAC
        ? 'Server and scrobbling sign-ins are encrypted with a key kept in your macOS Keychain. macOS may ask for your login password to allow it, including after an update.'
        : currOs === OS_WINDOWS
          ? "Server and scrobbling sign-ins are encrypted with your Windows account, so another account or a copied disk can't read them."
          : 'Server and scrobbling sign-ins are encrypted with a key kept in your system keyring.';

  const handleSignInProtection = async (on: boolean): Promise<void> => {
    if (on && currOs === OS_MAC) {
      const ok = await confirm({
        title: 'Encrypt saved sign-ins',
        message: 'macOS may ask for your login password',
        detail:
          'The encryption key is kept in your Keychain. If macOS asks, enter your login password and choose Always Allow. It can ask again after an update.',
        confirmLabel: 'Continue',
      });
      if (!ok) return;
    }
    setSignInProtectionBusy(true);
    setSignInProtectionNote(null);
    try {
      const result = (await invokeEventToMainProcess('set-sign-in-protection', {
        enabled: on,
      })) as SignInProtectionResult;
      setSignInProtection({ enabled: result.enabled, available: result.available });
      const n = result.locked;
      if (!result.success) {
        setSignInProtectionNote(result.error ?? 'The setting could not be changed.');
      } else if (n) {
        setSignInProtectionNote(
          `${n === 1 ? '1 sign-in' : `${n} sign-ins`} couldn't be decrypted, so ${n === 1 ? 'it stays' : 'they stay'} encrypted. Sign in again under Music Sources or Scrobbling to replace ${n === 1 ? 'it' : 'them'}.`
        );
      }
    } catch (err) {
      setSignInProtectionNote(String(err));
    } finally {
      setSignInProtectionBusy(false);
    }
  };

  React.useEffect(() => {
    dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: false });
    return () => {
      dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
    };
  }, [dispatch]);

  React.useEffect(() => {
    invokeEventToMainProcess('lrclib-cache-count')
      .then((count: unknown) => setLrclibCached(Number(count) || 0))
      .catch(() => undefined);
  }, [invokeEventToMainProcess]);

  React.useEffect(() => {
    invokeEventToMainProcess('get-missed-artist-count')
      .then((count: unknown) => setMissedArtists(Number(count) || 0))
      .catch(() => undefined);
  }, [invokeEventToMainProcess]);

  React.useEffect(() => {
    invokeEventToMainProcess('listening-history-count')
      .then((count: unknown) => setListeningHistory(Number(count) || 0))
      .catch(() => undefined);
  }, [invokeEventToMainProcess]);

  React.useEffect(() => {
    invokeEventToMainProcess('get-app-info')
      .then((info: unknown) => setAppInfo(info as AppInfo))
      .catch(() => undefined);
  }, [invokeEventToMainProcess]);

  React.useEffect(() => {
    invokeEventToMainProcess('get-sign-in-protection')
      .then((p: unknown) => setSignInProtection(p as SignInProtectionStatus))
      .catch(() => undefined);
    // Submissions fail in the background with no event to listen for.
    const refresh = () => {
      invokeEventToMainProcess('scrobbler-status')
        .then((s: unknown) => setScrobbler(s as ScrobblerStatus))
        .catch(() => undefined);
    };
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [invokeEventToMainProcess]);

  const runScrobblerAction = React.useCallback(
    async (provider: ScrobbleProvider, action: () => Promise<unknown>) => {
      setScrobblerBusy(provider);
      setScrobblerError(null);
      try {
        const result = await action();
        if (result) setScrobbler(result as ScrobblerStatus);
      } catch (err) {
        // ipcRenderer.invoke wraps the thrown message in its own boilerplate.
        const msg = err instanceof Error ? err.message : String(err);
        setScrobblerError({
          provider,
          message: msg.replace(/^Error invoking remote method '[^']*':\s*(Error:\s*)?/, ''),
        });
      } finally {
        setScrobblerBusy(null);
      }
    },
    []
  );

  const handleResetExpansion = (): void => {
    setResetExpanded(prevExpanded => !prevExpanded);
  };

  const handleThemeModeChange = (mode: ThemeMode): void => {
    setThemeModeState(mode);
    // Dispatch applies the theme live and persists it via the reducer.
    dispatch({ type: 'SET_THEME_MODE', payload: mode });
  };

  const builtIn = isBuiltInTheme(state.appTheme.name);
  const lockedMode = state.appTheme.only;

  const applyTheme = (theme: AppTheme, message: string): void => {
    setThemes(saveCustomTheme(theme));
    dispatch({ type: 'SET_APP_THEME', payload: theme });
    setThemeMessage({ text: message });
  };

  const handleDuplicateTheme = (): void => {
    const copy = { ...state.appTheme, name: uniqueThemeName(`${state.appTheme.name} copy`) };
    applyTheme(copy, `Created "${copy.name}" — customise it below.`);
    setEditorOpen(true);
  };

  const handleSaveTheme = (edited: AppTheme): void => {
    // A rename leaves the old entry behind, so drop it before saving the new name.
    if (edited.name !== state.appTheme.name) deleteCustomTheme(state.appTheme.name);
    applyTheme(edited, `Saved "${edited.name}".`);
    setEditorOpen(false);
  };

  const handleDeleteTheme = async (): Promise<void> => {
    const name = state.appTheme.name;
    const ok = await confirm({
      title: 'Delete theme',
      message: `Delete "${name}"?`,
      detail: 'This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    setThemes(deleteCustomTheme(name));
    dispatch({ type: 'SET_APP_THEME', payload: AMETHYST });
    setThemeMessage({ text: `Deleted "${name}".` });
  };

  const handleExportTheme = (): void => {
    invokeEventToMainProcess('export-theme', { theme: state.appTheme })
      .then((res: unknown) => {
        const result = res as { success: boolean; canceled?: boolean; error?: string };
        if (result.canceled) return;
        setThemeMessage(
          result.success
            ? { text: `Exported "${state.appTheme.name}".` }
            : { text: result.error ?? 'Export failed.', error: true }
        );
      })
      .catch((err: unknown) => setThemeMessage({ text: String(err), error: true }));
  };

  const handleImportTheme = (): void => {
    invokeEventToMainProcess('import-theme')
      .then((res: unknown) => {
        const result = res as {
          success: boolean;
          canceled?: boolean;
          error?: string;
          theme?: unknown;
        };
        if (result.canceled) return;
        if (!result.success) {
          setThemeMessage({ text: result.error ?? 'Import failed.', error: true });
          return;
        }
        const parsed = parseTheme(result.theme);
        if ('error' in parsed) {
          setThemeMessage({ text: `Invalid theme file: ${parsed.error}`, error: true });
          return;
        }
        const imported = { ...parsed.theme, name: uniqueThemeName(parsed.theme.name) };
        applyTheme(imported, `Imported "${imported.name}".`);
      })
      .catch((err: unknown) => setThemeMessage({ text: String(err), error: true }));
  };

  // The View menu changes the scale too, so follow it instead of only reading
  // the stored value on mount.
  React.useEffect(() => {
    const onScale = (event: Event): void => {
      setWindowScaleState((event as CustomEvent).detail as number);
    };
    window.addEventListener(WINDOW_SCALE_EVENT, onScale);
    return () => window.removeEventListener(WINDOW_SCALE_EVENT, onScale);
  }, []);

  const handleSeparatorsChange = (next: string[]): void => {
    setArtistSeparatorsState(next);
    setMultiArtistSeparators(next);
    setArtistRulesDirty(true);
  };

  const handleExceptionsChange = (next: string[]): void => {
    setArtistExceptionsState(next);
    setMultiArtistExceptions(next);
    setArtistRulesDirty(true);
  };

  const handleApplyArtistRules = (): void => {
    setArtistRulesDirty(false);
    invokeEventToMainProcess('reapply-artist-rules')
      .then((res: unknown) => {
        // Refused before it started: no folders, or a scan already running.
        if (!(res as { success?: boolean })?.success) setArtistRulesDirty(true);
      })
      .catch((err: unknown) => {
        console.error('Error re-applying artist rules:', err);
        setArtistRulesDirty(true);
      });
  };

  // Sections that open as sub-pages. They stay here, beside the state they share.
  const sectionPages: Partial<Record<SubpageId, () => React.ReactNode>> = {
    appearance: () => (
      <List>
        <ListItem
          sx={{
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'stretch', sm: 'center' },
            gap: { xs: 1, sm: 0 },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', flex: 1, width: '100%' }}>
            <ListItemIcon>
              <Icon icon={darkThemeIcon} width={'2rem'} />
            </ListItemIcon>
            <ListItemText
              id="select-theme-mode"
              primary="Theme"
              secondary={
                lockedMode
                  ? `${state.appTheme.name} only comes in ${lockedMode}`
                  : 'Choose light, dark, or follow the system'
              }
            />
          </Box>
          <Select
            size="small"
            disabled={!!lockedMode}
            value={lockedMode ? (lockedMode === 'dark' ? 2 : 1) : themeMode}
            onChange={e => handleThemeModeChange(Number(e.target.value) as ThemeMode)}
            sx={{ minWidth: 130, mr: { xs: 0, sm: 0.5 }, width: { xs: '100%', sm: 'auto' } }}
          >
            <MenuItem value={0}>System</MenuItem>
            <MenuItem value={1}>Light</MenuItem>
            <MenuItem value={2}>Dark</MenuItem>
          </Select>
        </ListItem>
        <ListItem sx={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, width: '100%' }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <Icon icon={colorIcon} width="1.5rem" />
            </ListItemIcon>
            <ListItemText
              primary="Colour Theme"
              secondary="Duplicate a theme to customise it, or import one you've been sent"
              secondaryTypographyProps={{ fontSize: '0.75rem' }}
            />
          </Box>

          <Stack
            direction="row"
            spacing={1}
            sx={{ flexWrap: 'wrap', gap: 1, pl: 4.5, alignItems: 'center' }}
          >
            <Select
              size="small"
              value={state.appTheme.name}
              onChange={e => {
                const next = themes.find(t => t.name === e.target.value);
                if (next) dispatch({ type: 'SET_APP_THEME', payload: next });
              }}
              sx={{ minWidth: 180 }}
            >
              {themes.map(t => (
                <MenuItem key={t.name} value={t.name}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        bgcolor: t[theme.palette.mode].primary,
                        border: th => `1px solid ${th.palette.divider}`,
                      }}
                    />
                    <span>{t.name}</span>
                  </Stack>
                </MenuItem>
              ))}
            </Select>

            <Button size="small" onClick={handleDuplicateTheme}>
              Duplicate
            </Button>
            <Tooltip title={builtIn ? 'Built-in themes cannot be edited — duplicate it' : ''}>
              <span>
                <Button size="small" disabled={builtIn} onClick={() => setEditorOpen(true)}>
                  Customise
                </Button>
              </span>
            </Tooltip>
            <Button size="small" onClick={handleExportTheme}>
              Export
            </Button>
            <Button size="small" onClick={handleImportTheme}>
              Import
            </Button>
            <Tooltip title={builtIn ? 'Built-in themes cannot be deleted' : ''}>
              <span>
                <Button size="small" color="error" disabled={builtIn} onClick={handleDeleteTheme}>
                  Delete
                </Button>
              </span>
            </Tooltip>
          </Stack>

          {themeMessage && (
            <Typography
              variant="caption"
              color={themeMessage.error ? 'error' : 'text.secondary'}
              sx={{ pl: 4.5, mt: 1 }}
            >
              {themeMessage.text}
            </Typography>
          )}
        </ListItem>
        <ListItem sx={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, width: '100%' }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <Icon icon={windowHeaderIcon} width="1.5rem" />
            </ListItemIcon>
            <ListItemText
              primary="Title Bar Style"
              secondary="Choose how the window controls are displayed"
              secondaryTypographyProps={{ fontSize: '0.75rem' }}
            />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
              gap: 1.5,
              width: '100%',
            }}
          >
            {TITLEBAR_STYLE_OPTIONS.map(option => {
              const isDisabled = !!option.macOnly && currOs !== OS_MAC;
              return (
                <TitlebarStyleCard
                  key={option.value}
                  option={option}
                  selected={titleBarStyle === option.value}
                  disabled={isDisabled}
                  onClick={() => {
                    setTitleBarStyleState(option.value);
                    dispatch({ type: 'SET_TITLEBAR_STYLE', payload: option.value });
                  }}
                />
              );
            })}
          </Box>

          {titleBarStyle !== 'default' && titleBarStyle !== state.titleBarStyle && (
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              Applied - changes take effect immediately.
            </Typography>
          )}
        </ListItem>
      </List>
    ),
    smart: () => (
      <List>
        <Box component="li" sx={featureGroupSx}>
          <List disablePadding>
            <ListItem>
              <ListItemIcon>
                <Icon icon={moodIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                id="switch-list-label-mood"
                primary="Mood Analysis"
                secondary={
                  !moodEnabled
                    ? 'Deep analysis of the soundtrack to create a detailed local mood database. Require 4MB Download of ML models from essentia.upf.edu (non-commercial licence).'
                    : mood.status === 'downloading'
                      ? 'Downloading the models…'
                      : mood.status === 'failed'
                        ? `Stopped: ${mood.error}`
                        : mood.status === 'running'
                          ? `Analysed ${mood.done} of ${mood.total} tracks`
                          : mood.total === 0
                            ? 'No local tracks to analyse'
                            : mood.errored
                              ? `${mood.total - mood.errored} of ${mood.total} tracks analysed, ${mood.errored} skipped (unreadable, silent or over 30 minutes)`
                              : `All ${mood.total} tracks analysed`
                }
              />
              {/* Only worth choosing while a scan runs: afterwards new tracks come a few at a
                      time. Shown from the model download on, so the first scan can start fast;
                      ticking it mid-scan restarts the scan with more workers, losing nothing. */}
              {showMultiThread && (
                <Tooltip
                  enterTouchDelay={0}
                  title="Analyse several tracks at once. The scan finishes sooner but uses more processor and memory, so the computer can feel slow until it ends."
                >
                  <FormControlLabel
                    label="Multi-threaded scan"
                    sx={{ mr: 2, minHeight: 44 }}
                    control={
                      <Checkbox
                        checked={moodMultiThread}
                        onChange={e => {
                          setMoodMultiThreadState(e.target.checked);
                          setMoodMultiThread(e.target.checked);
                          void moodScan.sync();
                        }}
                      />
                    }
                  />
                </Tooltip>
              )}
              <XTSwitch
                checked={moodEnabled}
                className={moodEnabled && !showMultiThread ? QUIET_SWITCH : undefined}
                onChange={e => {
                  setMoodEnabledState(e.target.checked);
                  setMoodAnalysisEnabled(e.target.checked);
                  refreshSmartShuffle();
                  void moodScan.sync();
                }}
                inputProps={{ 'aria-labelledby': 'switch-list-label-mood' }}
                sx={{
                  mr: 0.5,
                }}
              />
            </ListItem>
            <Collapse in={moodEnabled} unmountOnExit>
              <List disablePadding sx={subOptionsSx}>
                <ListItem>
                  <ListItemIcon>
                    <Icon icon={lyricsIcon} width={'1.5rem'} />
                  </ListItemIcon>
                  <ListItemText
                    id="switch-list-label-mood-lyrics"
                    primary="Include lyrics for analysis"
                    secondary="Track's embedded lyrics or .lrc file can help improve the analysis quality. English only..."
                  />
                  <XTSwitch
                    checked={moodLyrics}
                    disabled={!moodEnabled}
                    onChange={e => {
                      setMoodLyricsState(e.target.checked);
                      setMoodUseLyrics(e.target.checked);
                      refreshSmartShuffle();
                    }}
                    inputProps={{ 'aria-labelledby': 'switch-list-label-mood-lyrics' }}
                    sx={{
                      mr: 0.5,
                    }}
                  />
                </ListItem>
              </List>
            </Collapse>
          </List>
        </Box>
        <Box component="li" sx={featureGroupSx}>
          <List disablePadding>
            <ListItem>
              <ListItemIcon>
                <Icon icon={sparkleIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                id="switch-list-label-smart-rec"
                primary={
                  <>
                    Smart Recommendations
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
                secondary={
                  moodEnabled
                    ? 'Intelligent features powered by Local ML Models.'
                    : 'Needs Mood Analysis turned on'
                }
              />
              <XTSwitch
                checked={smartRec && moodEnabled}
                className={smartRec && moodEnabled ? QUIET_SWITCH : undefined}
                disabled={!moodEnabled}
                onChange={e => {
                  setSmartRecState(e.target.checked);
                  setSmartRecommendationsEnabled(e.target.checked);
                  refreshSmartShuffle();
                }}
                inputProps={{ 'aria-labelledby': 'switch-list-label-smart-rec' }}
                sx={{
                  mr: 0.5,
                }}
              />
            </ListItem>
            <Collapse in={smartRec && moodEnabled} unmountOnExit>
              <List disablePadding sx={subOptionsSx}>
                <ListItem>
                  <ListItemIcon>
                    <Icon icon={shuffleIcon} width={'1.5rem'} />
                  </ListItemIcon>
                  <ListItemText
                    id="switch-list-label-smart-shuffle"
                    primary="Smart Shuffle"
                    secondary="Smartly curate your queue based on your listening behaviour."
                  />
                  <XTSwitch
                    checked={smartShuffle && smartRec && moodEnabled}
                    disabled={!moodEnabled || !smartRec}
                    onChange={e => {
                      setSmartShuffleState(e.target.checked);
                      setSmartShuffleEnabled(e.target.checked);
                      refreshSmartShuffle();
                    }}
                    inputProps={{ 'aria-labelledby': 'switch-list-label-smart-shuffle' }}
                    sx={{
                      mr: 0.5,
                    }}
                  />
                </ListItem>
                <ListItem>
                  <ListItemIcon>
                    <Icon icon={historyIcon} width={'1.5rem'} />
                  </ListItemIcon>
                  <ListItemText
                    primary="Listening history"
                    secondary={
                      listeningHistory > 0
                        ? `${listeningHistory === 1 ? '1 listen or skip' : `${listeningHistory} listens and skips`} remembered on this computer for recommendation engine.`
                        : 'Nothing yet. Tracks you listen to and skip are remembered on this computer for 6 months'
                    }
                  />
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={listeningHistory === 0}
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Clear listening history',
                        message: 'Clear the listening history used for recommendations?',
                        detail: 'Recommendations start over from nothing. This cannot be undone.',
                        confirmLabel: 'Clear',
                        destructive: true,
                      });
                      if (!ok) return;
                      invokeEventToMainProcess('clear-listening-history')
                        .then(() => {
                          forgetListeningHistory();
                          setListeningHistory(0);
                        })
                        .catch(() => undefined);
                    }}
                  >
                    Clear
                  </Button>
                </ListItem>
              </List>
            </Collapse>
          </List>
        </Box>
      </List>
    ),
    display: () => (
      <List>
        <ListItem>
          <ListItemIcon>
            <Icon icon={vinylIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-start-in-vinyl"
            primary="Start in Vinyl Mode"
            secondary="Open on the turntable instead of the library"
          />
          <XTSwitch
            checked={startInVinyl}
            onChange={e => {
              setStartInVinyl(e.target.checked);
              setStartInVinylMode(e.target.checked);
            }}
            sx={{
              mr: 0.5,
            }}
          />
        </ListItem>
        <ListItem>
          <ListItemIcon>
            <Icon icon={windowIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-remember-window"
            primary="Open on the last screen"
            secondary="Open on the screen the app was closed on, maximised if it was"
          />
          <XTSwitch
            checked={rememberWindow}
            onChange={e => {
              setRememberWindowState(e.target.checked);
              setRememberWindow(e.target.checked);
            }}
            inputProps={{ 'aria-labelledby': 'switch-list-label-remember-window' }}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
        {/* macOS keeps the app running in the Dock when its window closes. */}
        {currOs !== OS_MAC && (
          <ListItem>
            <ListItemIcon>
              <Icon icon={closeWindowIcon} width={'2rem'} />
            </ListItemIcon>
            <ListItemText
              id="switch-list-label-close-to-tray"
              primary="Close to tray"
              secondary="The close button hides the window to the tray and the music keeps playing"
            />
            <XTSwitch
              checked={closeToTray}
              onChange={e => {
                setCloseToTrayState(e.target.checked);
                setCloseToTray(e.target.checked);
              }}
              inputProps={{ 'aria-labelledby': 'switch-list-label-close-to-tray' }}
              sx={{ mr: 0.5 }}
            />
          </ListItem>
        )}
        <ListItem>
          <ListItemIcon>
            <Icon icon={zoomIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="select-window-scale"
            primary="Window Scaling"
            secondary="Zoom factor applied to the entire app window"
          />
          <Select
            size="small"
            value={
              WINDOW_SCALE_OPTIONS.includes(windowScale)
                ? windowScale
                : (WINDOW_SCALE_OPTIONS.find(o => Math.abs(o - windowScale) < 0.001) ?? 1)
            }
            onChange={e => {
              const next = Number(e.target.value);
              const applied = setWindowScale(next);
              setWindowScaleState(applied);
            }}
            sx={{ minWidth: 110, mr: 0.5 }}
          >
            {WINDOW_SCALE_OPTIONS.map(opt => (
              <MenuItem key={opt} value={opt}>
                {Math.round(opt * 100)}%
              </MenuItem>
            ))}
          </Select>
        </ListItem>
        <SettingsNavCard
          icon={leftMenuIcon}
          title={SETTINGS_PAGES.leftmenu.title}
          description={SETTINGS_PAGES.leftmenu.summary}
          onClick={() => openSubpage('leftmenu')}
        />
        <ListSubheader color="inherit" sx={subheaderSx}>
          Accessibility
        </ListSubheader>
        <ListItem>
          <ListItemIcon>
            <Icon icon={accessibilityIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-always-show-scrollbar"
            primary="Always show scrollbars"
            secondary="Keep the scrollbar on screen and expanded instead of letting it fade out when you stop scrolling"
          />
          <XTSwitch
            checked={state.alwaysShowScrollbar}
            onChange={e =>
              dispatch({ type: 'SET_ALWAYS_SHOW_SCROLLBAR', payload: e.target.checked })
            }
            sx={{
              mr: 0.5,
            }}
          />
        </ListItem>
        <ListItem>
          <ListItemIcon>
            <Icon icon={accessibilityIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-disable-animations"
            primary="Turn off animations"
            secondary="Menus, dialogs and pages open without fading or sliding"
          />
          <XTSwitch
            checked={state.disableAnimations}
            onChange={e => dispatch({ type: 'SET_DISABLE_ANIMATIONS', payload: e.target.checked })}
            inputProps={{ 'aria-labelledby': 'switch-list-label-disable-animations' }}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
        <ListItem>
          <ListItemIcon>
            <Icon icon={accessibilityIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-ripple-effect"
            primary="Ripple effect"
            secondary="A Material Ui v2 compliant effect, might be expensive for low spec devices"
          />
          <XTSwitch
            checked={state.rippleEffect}
            onChange={e => dispatch({ type: 'SET_RIPPLE_EFFECT', payload: e.target.checked })}
            inputProps={{ 'aria-labelledby': 'switch-list-label-ripple-effect' }}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
      </List>
    ),
    streams: () => (
      <List>
        <ListItem>
          <ListItemIcon>
            <Icon icon={streamIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="select-stream-history"
            primary="Keep recently played for"
            secondary="Bookmarked songs will be kept forever, rest will vanish."
          />
          <Select
            size="small"
            value={streamHistoryDays}
            onChange={e => {
              const next = Number(e.target.value);
              setStreamHistoryDaysState(next);
              setStreamHistoryDays(next);
            }}
            sx={{ minWidth: 110, mr: 0.5 }}
          >
            {STREAM_HISTORY_DAY_OPTIONS.map(opt => (
              <MenuItem key={opt} value={opt}>
                {opt} day{opt === 1 ? '' : 's'}
              </MenuItem>
            ))}
          </Select>
        </ListItem>
      </List>
    ),
    artists: () => (
      <List>
        <ListItem sx={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, width: '100%' }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <Icon icon={artistIcon} width="1.5rem" />
            </ListItemIcon>
            <ListItemText
              primary="Artist Name Handling"
              secondary="Control how multi-artist tags are split into separate artists. Edit the rules, then apply them to your library."
              secondaryTypographyProps={{ fontSize: '0.75rem' }}
            />
          </Box>

          <Box sx={{ pl: { xs: 0, sm: 6 }, width: '100%' }}>
            <Typography variant="subtitle2" sx={{ mb: 0.25 }}>
              Separators
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Characters used to split a tag into multiple artists (e.g. &quot;,&quot; and
              &quot;&amp;&quot;).
            </Typography>
            <ChipListEditor
              values={artistSeparators}
              onChange={handleSeparatorsChange}
              placeholder="Add a separator"
              ariaLabel="Add multi-artist separator"
              removeConfirm={value => ({
                title: 'Remove separator?',
                message: `Remove "${value}" from the multi-artist separators?`,
                detail:
                  'Artist tags will no longer be split on this character once you apply the rules.',
                confirmLabel: 'Remove',
                destructive: true,
              })}
            />

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle2" sx={{ mb: 0.25 }}>
              Exceptions
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Names kept intact even when they contain a separator (e.g. &quot;AC/DC&quot;).
            </Typography>
            <ChipListEditor
              values={artistExceptions}
              onChange={handleExceptionsChange}
              placeholder="Add an exception"
              ariaLabel="Add multi-artist exception"
              removeConfirm={value => ({
                title: 'Remove exception?',
                message: `Remove "${value}" from the artist name exceptions?`,
                detail: 'Tags matching this name will be split again once you apply the rules.',
                confirmLabel: 'Remove',
                destructive: true,
              })}
            />

            <Divider sx={{ my: 2 }} />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', sm: 'center' }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
                {applyingArtistRules
                  ? 'Re-splitting your library under the new rules…'
                  : artistRulesDirty
                    ? 'Your library still uses the previous rules.'
                    : 'Re-splits every track from its stored tags — no files are re-read, no album art is rebuilt.'}
              </Typography>
              <Button
                startIcon={
                  applyingArtistRules ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <Icon icon={syncIcon} height={'1.25rem'} />
                  )
                }
                variant={artistRulesDirty ? 'contained' : 'outlined'}
                size="small"
                disableElevation
                disabled={isScanningLibrary}
                onClick={handleApplyArtistRules}
                sx={{ flexShrink: 0 }}
              >
                {applyingArtistRules ? 'Applying…' : 'Apply to Library'}
              </Button>
            </Stack>
          </Box>
        </ListItem>
      </List>
    ),
    notifications: () => (
      <List>
        <ListItem>
          <ListItemIcon>
            <Icon icon={windowPlayIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-wifi"
            primary="Now Playing Overlay"
            secondary="Shows above other apps"
          />
          <XTSwitch
            checked={overlayEnabled}
            onChange={e => {
              setOverlayEnabledState(e.target.checked);
              setOverlayEnabled(e.target.checked);
            }}
            sx={{
              mr: 0.5,
            }}
          />
        </ListItem>
      </List>
    ),
    scrobbling: () => (
      <List>
        {(scrobbler ?? []).map(s => (
          <ScrobblerRow
            key={s.provider}
            status={s}
            busy={scrobblerBusy === s.provider}
            awaitingApproval={awaitingApproval === s.provider}
            paused={privateMode}
            actionError={scrobblerError?.provider === s.provider ? scrobblerError.message : null}
            onToggle={enabled =>
              runScrobblerAction(s.provider, () =>
                invokeEventToMainProcess('scrobbler-set-enabled', {
                  provider: s.provider,
                  enabled,
                })
              )
            }
            onDisconnect={async () => {
              const ok = await confirm({
                title: 'Disconnect',
                message: `Disconnect from ${s.label}?`,
                detail:
                  'Your saved sign-in is removed. Listens stop being sent until you connect again.',
                confirmLabel: 'Disconnect',
                destructive: true,
              });
              if (!ok) return;
              void runScrobblerAction(s.provider, () =>
                invokeEventToMainProcess('scrobbler-disconnect', { provider: s.provider })
              );
            }}
            onStartWebAuth={baseUrl =>
              runScrobblerAction(s.provider, async () => {
                await invokeEventToMainProcess('scrobbler-auth-start', {
                  provider: s.provider,
                  baseUrl,
                });
                setAwaitingApproval(s.provider);
                return null;
              })
            }
            onFinishWebAuth={() =>
              runScrobblerAction(s.provider, async () => {
                const status = await invokeEventToMainProcess('scrobbler-auth-finish', {
                  provider: s.provider,
                });
                setAwaitingApproval(null);
                return status;
              })
            }
            onConnectToken={(token, baseUrl) =>
              runScrobblerAction(s.provider, () =>
                invokeEventToMainProcess('scrobbler-connect-token', {
                  provider: s.provider,
                  token,
                  baseUrl,
                })
              )
            }
          />
        ))}
      </List>
    ),
    online: () => (
      <List>
        <Box component="li" sx={featureGroupSx}>
          <List disablePadding>
            <ListItem>
              <ListItemIcon>
                <Icon icon={lyricsIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                id="switch-list-label-lrclib"
                primary="Online lyrics"
                secondary={
                  privateMode
                    ? 'Paused while Private mode is on'
                    : 'Find missing lyrics via LRCLIB. Shares song title, artist, album and length.'
                }
              />
              <XTSwitch
                checked={lrclibOn && !privateMode}
                disabled={privateMode}
                onChange={e => {
                  setLrclibOn(e.target.checked);
                  setLrclibLookup(e.target.checked ? 'on' : 'off');
                }}
                inputProps={{ 'aria-labelledby': 'switch-list-label-lrclib' }}
                sx={{ mr: 0.5 }}
              />
            </ListItem>
            {/* Shown with the switch off too, so lyrics kept earlier can still be cleared. */}
            <List disablePadding sx={subOptionsSx}>
              <ListItem>
                <ListItemIcon>
                  <Icon icon={deleteIcon} width={'1.5rem'} />
                </ListItemIcon>
                <ListItemText
                  primary="Clear saved lyrics"
                  secondary={
                    lrclibCached > 0
                      ? `Lyrics for ${lrclibCached} song${lrclibCached === 1 ? '' : 's'} saved from LRCLIB`
                      : 'No lyrics saved from LRCLIB'
                  }
                />
                <Button
                  variant="outlined"
                  size="small"
                  disabled={lrclibCached === 0}
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Clear saved lyrics',
                      message: `Clear lyrics saved from LRCLIB for ${lrclibCached} song${lrclibCached === 1 ? '' : 's'}?`,
                      detail:
                        'They are looked up again the next time you open lyrics for each song.',
                      confirmLabel: 'Clear',
                      destructive: true,
                    });
                    if (!ok) return;
                    invokeEventToMainProcess('lrclib-cache-clear')
                      .then(() => setLrclibCached(0))
                      .catch(() => undefined);
                  }}
                  sx={{ mr: 0.5, flexShrink: 0 }}
                >
                  Clear
                </Button>
              </ListItem>
            </List>
          </List>
        </Box>
        <OnlineTagsSettings />
        <Box component="li" sx={featureGroupSx}>
          <List disablePadding>
            <ListItem>
              <ListItemIcon>
                <Icon icon={artistIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                id="switch-list-label-artist-images"
                primary="Fetch artist images"
                secondary="Automatically load artist profile images in lists"
              />
              <XTSwitch
                checked={artistImageFetchEnabled}
                onChange={e => {
                  setArtistImageFetchEnabledState(e.target.checked);
                  setArtistImageFetchingEnabled(e.target.checked);
                }}
                inputProps={{ 'aria-labelledby': 'switch-list-label-artist-images' }}
                sx={{ mr: 0.5 }}
              />
            </ListItem>
            <Collapse in={artistImageFetchEnabled} unmountOnExit>
              <List disablePadding sx={subOptionsSx}>
                <ListItem>
                  <ListItemIcon>
                    <Icon icon={syncIcon} width={'1.5rem'} />
                  </ListItemIcon>
                  <ListItemText
                    primary="Retry artists with no match"
                    secondary={
                      missedArtists > 0
                        ? `${missedArtists} artist${missedArtists === 1 ? '' : 's'} came back empty and won't be looked up again on their own`
                        : 'No artists are waiting on a retry'
                    }
                  />
                  <Button
                    startIcon={
                      retryingArtists ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <Icon icon={syncIcon} height={'1.25rem'} />
                      )
                    }
                    variant="outlined"
                    size="small"
                    disabled={retryingArtists || missedArtists === 0}
                    onClick={() => {
                      setRetryingArtists(true);
                      invokeEventToMainProcess('retry-missed-artists')
                        .then(() => setMissedArtists(0))
                        .catch(() => undefined)
                        .finally(() => setRetryingArtists(false));
                    }}
                    sx={{ mr: 0.5, flexShrink: 0 }}
                  >
                    Retry
                  </Button>
                </ListItem>
              </List>
            </Collapse>
          </List>
        </Box>
      </List>
    ),
    security: () => (
      <List>
        <ListItem>
          <ListItemIcon>
            <Icon icon={incognitoIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            primary="Private mode"
            secondary="Pauses scrobbling, Discord Presence, Playback History, play counts and online lyrics until you turn it off or close the app"
          />
          <XTSwitch
            checked={privateMode}
            onChange={e => setPrivateMode(e.target.checked)}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
        <Box component="li" sx={featureGroupSx}>
          <List disablePadding>
            <ListItem>
              <ListItemIcon>
                <Icon icon={historyIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                id="switch-list-label-playback-history"
                primary="Playback History"
                secondary="Keep a list of the songs you play and skip. Smart playlists and other features that look back at what you played need it."
              />
              {/* Open works with it off too, so a list kept earlier can still be seen and cleared. */}
              <Button
                variant="outlined"
                size="small"
                onClick={() => void navigate('/main_window/history')}
                sx={{ mr: 2, flexShrink: 0 }}
              >
                Open
              </Button>
              <XTSwitch
                checked={playbackHistory}
                onChange={e => {
                  setPlaybackHistoryState(e.target.checked);
                  setPlaybackHistoryEnabled(e.target.checked);
                }}
                inputProps={{ 'aria-labelledby': 'switch-list-label-playback-history' }}
                sx={{ mr: 0.5 }}
              />
            </ListItem>
            <Collapse in={playbackHistory} unmountOnExit>
              <List disablePadding sx={subOptionsSx}>
                <SettingsSubRow
                  icon={keepForIcon}
                  label="Keep history for"
                  labelId="select-playback-history-days"
                >
                  <Select
                    size="small"
                    value={playbackHistoryDays}
                    onChange={e => void handlePlaybackHistoryDays(Number(e.target.value))}
                    inputProps={{ 'aria-labelledby': 'select-playback-history-days' }}
                    sx={{ minWidth: 120 }}
                  >
                    {PLAYBACK_HISTORY_DAY_OPTIONS.map(days => (
                      <MenuItem key={days} value={days}>
                        {keepLabel(days)}
                      </MenuItem>
                    ))}
                  </Select>
                </SettingsSubRow>
              </List>
            </Collapse>
          </List>
        </Box>
        <ListItem>
          <ListItemIcon>
            <Icon icon={lockIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText primary="Encrypt saved sign-ins" secondary={signInProtectionHint} />
          <XTSwitch
            checked={!!signInProtection?.enabled}
            disabled={
              !signInProtection ||
              signInProtectionBusy ||
              (!signInProtection.available && !signInProtection.enabled)
            }
            onChange={e => void handleSignInProtection(e.target.checked)}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
        {signInProtectionNote && (
          <ListItem>
            <Typography variant="caption" color="warning.main">
              {signInProtectionNote}
            </Typography>
          </ListItem>
        )}
      </List>
    ),
  };

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -20, opacity: 0 }}
      transition={{ duration: 0.3 }}
      style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      <PageToolbar
        title={
          // "Settings" is always the first crumb, so it never moves as pages open. The row is
          // as tall as an IconButton, so a page that puts one in the toolbar doesn't grow the bar.
          <Box
            component="span"
            sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minHeight: 40 }}
          >
            {[null, ...trail].map((id, i, crumbs) => {
              const current = i === crumbs.length - 1;
              return (
                <motion.span
                  key={id ?? 'settings'}
                  initial={id ? { x: drillX, opacity: 0 } : false}
                  animate={{ x: 0, opacity: 1 }}
                  transition={DRILL}
                  style={{ display: 'inline-flex', alignItems: 'center' }}
                >
                  {/* The 16px glyph, drawn heavier for small sizes, holds up beside the title. */}
                  {id && (
                    <Box
                      component="span"
                      sx={{ display: 'inline-flex', color: 'text.secondary', mx: '0.5em' }}
                    >
                      <Icon icon={crumbChevronIcon} width="0.65em" />
                    </Box>
                  )}
                  <ButtonBase
                    disableRipple
                    disabled={current}
                    aria-current={current ? 'page' : undefined}
                    onClick={() => goUpTo(id)}
                    sx={crumbSx}
                  >
                    {id ? SETTINGS_PAGES[id].title : 'Settings'}
                  </ButtonBase>
                </motion.span>
              );
            })}
          </Box>
        }
      />
      <FloatingScrollbar targetRef={settingsScrollRef} />
      <Box
        ref={settingsScrollRef}
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}
      >
        {/* Stays mounted under a sub-page, so its sections keep their state. */}
        <MotionContainer
          maxWidth={PAGE_WIDTH}
          initial={false}
          animate={subpage ? 'hidden' : 'shown'}
          variants={{
            shown: { x: 0, opacity: 1, transition: DRILL },
            hidden: { x: -drillX, opacity: 0, transition: { duration: 0 } },
          }}
          // Hidden in the commit that mounts the sub-page, so it can't linger a frame.
          sx={{ display: subpage ? 'none' : undefined }}
        >
          <List
            subheader={
              <ListSubheader color="inherit" sx={subheaderSx}>
                Library
              </ListSubheader>
            }
          >
            <ListItem component={Stack} direction="row" spacing={2}>
              <Button
                startIcon={
                  basicScanning ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <Icon icon={syncIcon} height={'1.5rem'} />
                  )
                }
                variant="outlined"
                color="primary"
                fullWidth
                disabled={isScanningLibrary}
                onClick={() => {
                  invokeEventToMainProcess('scan-media', undefined)
                    .then((data: unknown) => {
                      console.log('Media scan completed:', data);
                    })
                    .catch((err: unknown) => {
                      console.error('Error rescanning media:', err);
                    });
                }}
              >
                {basicScanning ? 'Scanning…' : 'Rescan Media'}
              </Button>
              <Button
                startIcon={
                  fullScanning ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : (
                    <Icon icon={syncIcon} height={'1.5rem'} />
                  )
                }
                variant="outlined"
                color="warning"
                fullWidth
                disabled={isScanningLibrary}
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Full rescan the library?',
                    message: 'This rebuilds the entire library from scratch.',
                    detail:
                      "All track's metadata and album thumbnails will be rebuilt, and the “Recently Added” list will be reset. This can take a while for large libraries.",
                    confirmLabel: 'Yes, Just do it!',
                    destructive: true,
                  });
                  if (!ok) return;
                  invokeEventToMainProcess('full-rescan', undefined)
                    .then((data: unknown) => {
                      console.log('Full rescan completed:', data);
                    })
                    .catch((err: unknown) => {
                      console.error('Error during full rescan:', err);
                    });
                }}
              >
                {fullScanning ? 'Scanning…' : 'Full Rescan'}
              </Button>
            </ListItem>
            <SyncProgressPanel />
            <MusicSourcesSection />
            <ListItem>
              <ListItemIcon>
                <Icon icon={folderSyncIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                primary="Watch music folders"
                secondary="keeps and eye on the source for any changes. but its bit taxing on the compute."
              />
              <XTSwitch
                checked={watchFolders}
                onChange={e => {
                  setWatchFoldersState(e.target.checked);
                  setWatchFolders(e.target.checked);
                }}
                sx={{ mr: 0.5 }}
              />
            </ListItem>
            <ListItem>
              <ListItemIcon>
                <Icon icon={duplicateIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                primary="Duplicate tracks"
                secondary="Find duplicate tracks and drop the extra copies"
              />
              <Button
                variant="outlined"
                size="small"
                disabled={isScanningLibrary}
                onClick={() => setDuplicatesOpen(true)}
                sx={{ mr: 0.5, flexShrink: 0 }}
              >
                Find
              </Button>
            </ListItem>
          </List>

          <SettingsGroup>
            {TOP_PAGES.map(id => (
              <SettingsNavCard
                key={id}
                icon={PAGE_ICONS[id]}
                title={SETTINGS_PAGES[id].title}
                description={SETTINGS_PAGES[id].summary}
                onClick={() => openSubpage(id)}
              />
            ))}
          </SettingsGroup>

          <List
            subheader={
              <ListSubheader color="inherit" sx={subheaderSx}>
                Advanced Options
              </ListSubheader>
            }
          >
            <ListItem>
              <ListItemIcon>
                <Icon icon={archiveIcon} width={'2rem'} />
              </ListItemIcon>
              <ListItemText
                primary="Backup"
                secondary="Settings, playlists, favourites, play history and more, in one file"
              />
              <Stack direction="row" spacing={1} sx={{ mr: 0.5, flexShrink: 0 }}>
                <Button
                  variant="outlined"
                  size="small"
                  disabled={isScanningLibrary || backupBusy}
                  onClick={() => openBackupDialog('backup')}
                >
                  Back Up
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  disabled={isScanningLibrary || backupBusy}
                  onClick={() => openBackupDialog('restore')}
                >
                  Restore
                </Button>
              </Stack>
            </ListItem>
            <ListItem disableGutters>
              <Accordion
                expanded={resetExpanded}
                slots={{ transition: Fade }}
                slotProps={{ transition: { timeout: 400 } }}
                sx={{
                  '& .MuiAccordion-region': { height: resetExpanded ? 'auto' : 0 },
                  '& .MuiAccordionDetails-root': { display: resetExpanded ? 'block' : 'none' },
                  backgroundColor: 'background.default',
                  width: '100%',
                }}
              >
                <AccordionSummary
                  expandIcon={<ExpandMoreIcon onClick={handleResetExpansion} />}
                  aria-controls="factory-reset-content"
                  id="factory-reset-header"
                >
                  <Box
                    component={Stack}
                    onClick={handleResetExpansion}
                    alignItems={'center'}
                    direction={'row'}
                    width={'100%'}
                  >
                    <ListItemIcon sx={{ mr: -2 }}>
                      <Icon icon={warningIcon} height={'1.5rem'} />
                    </ListItemIcon>
                    <ListItemText primary="Factory Reset" />
                  </Box>
                </AccordionSummary>
                <AccordionDetails>
                  <Stack spacing={1.5} alignItems="flex-start">
                    <Typography variant="body2" color="text.secondary">
                      Wipe your library, settings, themes, cached art and recommendation data,
                      individually or all at once. Music files on disk are never touched.
                    </Typography>
                    <Button
                      variant="contained"
                      color="error"
                      disableElevation
                      disabled={isScanningLibrary}
                      onClick={() => setResetOpen(true)}
                    >
                      Factory Reset…
                    </Button>
                  </Stack>
                </AccordionDetails>
              </Accordion>
            </ListItem>
          </List>

          <List
            subheader={
              <ListSubheader color="inherit" sx={subheaderSx}>
                About
              </ListSubheader>
            }
          >
            <Box sx={{ position: 'relative', mb: 1 }}>
              <Box
                component="img"
                src={peekUpSmile}
                alt=""
                sx={{
                  position: 'absolute',
                  right: 40,
                  bottom: '100%',
                  mb: '-20px',
                  transform: 'rotate(-3deg)',
                  height: 97,
                  zIndex: 2,
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
              <Card
                variant="outlined"
                sx={{
                  py: 1,
                  position: 'relative',
                  zIndex: 3,
                  bgcolor: insetSurface,
                }}
              >
                <ListItem sx={{ alignItems: 'flex-start', gap: 2 }}>
                  <XeroLogoMark width={56} height={56} style={{ flexShrink: 0, marginTop: 4 }} />
                  <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                    <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
                      {appInfo?.name ?? APP_DISPLAY_NAME}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Version {appInfo?.version ?? '—'}
                      {appInfo?.channel === 'beta' && ' · Beta channel'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      An open source cross-platform music player, licensed{' '}
                      {appInfo?.license ?? 'GPL-3.0'}.
                    </Typography>
                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ pt: 0.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() =>
                          appInfo?.repo &&
                          sendEventToMainProcess('open-external', { url: SITE_URL })
                        }
                      >
                        Website
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={() => sendEventToMainProcess('open-help')}
                      >
                        Help
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={() =>
                          appInfo?.repo &&
                          sendEventToMainProcess('open-external', { url: appInfo.repo })
                        }
                      >
                        GitHub
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={() => setChangelogOpen(true)}
                      >
                        Changelog
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="inherit"
                        onClick={() => setLicensesOpen(true)}
                      >
                        Licenses
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="info"
                        onClick={() =>
                          invokeEventToMainProcess('open-dir', { variant: 'appdata' }).catch(
                            () => undefined
                          )
                        }
                      >
                        Data folder
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        // During an update the title bar pill is the control.
                        disabled={['checking', 'downloading', 'ready'].includes(update.state)}
                        onClick={checkForUpdate}
                      >
                        {update.state === 'checking' ? 'Checking…' : 'Check for updates'}
                      </Button>
                    </Stack>
                  </Stack>
                </ListItem>
                <ListItem sx={{ pt: 0, mt: 1 }}>
                  <Stack sx={{ width: '100%' }}>
                    <Divider sx={{ mb: 1 }} />
                    {[
                      ['Electron', appInfo?.electron],
                      ['Chromium', appInfo?.chrome],
                      ['Node', appInfo?.node],
                      ['System', appInfo?.platform],
                      ['Library data', appInfo?.dataDir],
                    ].map(([label, value]) => (
                      <Stack key={label} direction="row" spacing={2} sx={{ py: 0.25 }}>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ width: 110, flexShrink: 0 }}
                        >
                          {label}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}
                        >
                          {value ?? '—'}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </ListItem>
              </Card>
            </Box>
          </List>
        </MotionContainer>
        {subpage && (
          <MotionContainer
            key={subpage}
            maxWidth={PAGE_WIDTH}
            initial={{ x: enteredFromDeeper ? -drillX : drillX, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={DRILL}
          >
            {SubpageView ? <SubpageView open={openSubpage} /> : sectionPages[subpage]?.()}
          </MotionContainer>
        )}
      </Box>

      <FactoryResetDialog open={resetOpen} onClose={() => setResetOpen(false)} />
      <ChangelogDialog
        open={changelogOpen}
        onClose={() => setChangelogOpen(false)}
        stableOnly={appInfo?.channel === 'stable'}
      />
      <LicensesDialog open={licensesOpen} onClose={() => setLicensesOpen(false)} />
      <BackupDialog
        open={backupOpen}
        mode={backupDialog?.mode ?? 'backup'}
        counts={backupDialog?.counts ?? NO_COUNTS}
        createdAt={backupDialog?.createdAt}
        unsupported={backupDialog?.unsupported}
        onClose={() => setBackupOpen(false)}
        onConfirm={confirmBackupDialog}
      />

      <DuplicateTracksDialog open={duplicatesOpen} onClose={() => setDuplicatesOpen(false)} />

      <ThemeEditorDialog
        open={editorOpen}
        theme={state.appTheme}
        takenNames={themes.filter(t => t.name !== state.appTheme.name).map(t => t.name)}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveTheme}
      />
    </motion.div>
  );
};

export default Settings;
