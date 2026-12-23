import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { alpha, getOverlayAlpha, styled, useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import VolumeSlider from './VolumeSlider';
import {
  ControlButton,
  TransportIcon,
  TransportRow,
  VolumeIcon,
  VolumeLabel,
} from './PlayerControls';
import IconButton from '@mui/material/IconButton';
import ButtonBase from '@mui/material/ButtonBase';
import Stack from '@mui/material/Stack';

import {
  Card,
  Collapse,
  useMediaQuery,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Snackbar,
  Alert,
  Portal,
} from '@mui/material';
import Grid from '@mui/material/Unstable_Grid2/Grid2';
import type { Grid2TypeMap } from '@mui/material/Unstable_Grid2';
import type { OverridableComponent } from '@mui/material/OverridableComponent';
import { store, RepeatMode, nextQueueIndex } from '../utils/store';
import { toMediaSrc } from '../utils/misc';
import { useSurround } from '../utils/useSurround';
import SurroundMixerDialog from './SurroundMixerDialog';
import speakerSettings24Regular from '@iconify/icons-fluent/speaker-settings-24-regular';
import { SURROUND_OUTPUT_ID } from '../../config/surround';
import * as scratch from '../utils/scratchEngine';
import {
  getVolumeLevel,
  setVolumeLevel,
  getOverlayEnabled,
  getDiscordEnabled,
  setDiscordEnabled,
  getPauseOnAudioOutputChange,
  getAudioOutputDeviceId,
  getCastVolumeLevel,
  setCastVolumeLevel,
  AUDIO_OUTPUT_DEVICE_EVENT,
  CAST_STOP_EVENT,
  PLAYBACK_ERROR_EVENT,
  PLAYBACK_TOGGLE_EVENT,
  VOLUME_CHANGE_EVENT,
  PLAYBACK_TICK_EVENT,
  PLAYBACK_SCRATCH_EVENT,
  type ScratchDetail,
  EQUALIZER_EVENT,
  TEMPO_EVENT,
  getEqualizerSettings,
  getTempo,
  getSleepFadeOut,
  setSleepFadeOut,
  PLAYBACK_MIX_EVENT,
  getTransitionSettings,
  getLoudnessTarget,
  getNormalization,
  getUntaggedGain,
  getSavedPosition,
  setSavedPosition,
} from '../utils/LocStoreUtil';
import {
  applyEqualizer,
  crossfade,
  fadeDeck,
  resetDeckFade,
  setDeckLevel,
  setEqualizerSink,
  wireDeck,
} from '../utils/equalizerEngine';
import {
  autoFadeSeconds,
  gainMode,
  manualFadeSeconds,
  needsGraph,
  measuredLoudness,
  normalizationDb,
  replayGainOf,
  volumeGain,
  type LoudnessInfo,
} from '../utils/deckMix';
import { parseFile } from 'music-metadata';
import type { EqualizerSettings } from '../../config/equalizer';
import EqualizerDialog from './EqualizerDialog';
import TempoDialog from './TempoDialog';
import DiscordIcon from 'svg-react-loader?name=DiscordIcon!../../assets/svgs/discord-logo.svg';
import LyricNoteIcon from 'svg-react-loader?name=LyricNoteIcon!../../assets/svgs/lyric-note.svg';
import LyricNoteActiveIcon from 'svg-react-loader?name=LyricNoteActiveIcon!../../assets/svgs/lyric-note-active.svg';
import { Icon } from '@iconify/react';
import {
  setSmartShuffleChosen,
  useSmartShuffleChosen,
  useSmartShuffleEnabled,
} from '../utils/smartShuffle';
import repeatOne24Filled from '@iconify/icons-fluent/arrow-repeat-1-24-filled';
import repeatAll24Filled from '@iconify/icons-fluent/arrow-repeat-all-24-filled';
import repeatOff24Filled from '@iconify/icons-fluent/arrow-repeat-all-off-24-filled';
import info24Regular from '@iconify/icons-fluent/info-24-regular';
import edit24Regular from '@iconify/icons-fluent/edit-24-regular';
import copy24Regular from '@iconify/icons-fluent/copy-24-regular';
import moreHorizontal24Regular from '@iconify/icons-fluent/more-horizontal-24-regular';
import moreHorizontal24Filled from '@iconify/icons-fluent/more-horizontal-24-filled';
import options24Regular from '@iconify/icons-fluent/options-24-regular';
import topSpeed24Regular from '@iconify/icons-fluent/top-speed-24-regular';
import cast24Regular from '@iconify/icons-fluent/cast-24-regular';
import speaker224Regular from '@iconify/icons-fluent/speaker-2-24-regular';
import chevronRight20Regular from '@iconify/icons-fluent/chevron-right-20-regular';
import shuffle24Filled from '@iconify/icons-fluent/arrow-shuffle-24-filled';
import shuffleInactive24Filled from '@iconify/icons-fluent/arrow-shuffle-off-24-filled';
import sparkle16Filled from '@iconify/icons-fluent/sparkle-16-filled';
import arrowCircleDown24Filled from '@iconify/icons-fluent/arrow-between-down-24-regular';
import heart24Regular from '@iconify/icons-fluent/heart-24-regular';
import heart24Filled from '@iconify/icons-fluent/heart-24-filled';
import bookmark24Regular from '@iconify/icons-fluent/bookmark-24-regular';
import bookmark24Filled from '@iconify/icons-fluent/bookmark-24-filled';
import queue24Regular from '@iconify/icons-fluent/apps-list-24-regular';
import weatherMoon24Regular from '@iconify/icons-fluent/weather-moon-24-regular';
import {
  pastPlayCountPoint,
  pastScrobblePoint,
  previousRestarts,
  resumeAt,
} from '../utils/listenPoints';
import incognito24Regular from '@iconify/icons-fluent/incognito-24-regular';
import SleepTimerDialog from './SleepTimerDialog';
import { setPrivateMode, usePrivateMode } from '../utils/privateMode';
import { notePlayed } from '../utils/recentPlays';
import {
  sleepGain,
  sleepLabel,
  sleepLeftMs,
  stopsAtEnd,
  type SleepAction,
  type SleepTimer,
} from '../utils/sleepTimer';
import PowerCountdownDialog, { type PowerRequest } from './PowerCountdownDialog';
import { Image } from 'mui-image';
import { DEFAULT_AA, isTaggable } from '../../config/constants';
import { coverRadius } from '../styles/listSx';
const { ipcRenderer } = window.require('electron');
import { motion } from 'motion/react';
import { useNavigate, useLocation } from 'react-router';
import ImagePreviewDialog from './ImagePreviewDialog';
import SongInfoDialog from './SongInfoDialog';
import TagEditorDialog, { EditableTrack } from './TagEditorDialog';
import AudioOutputMenu from './AudioOutputMenu';
import CastDeviceMenu from './CastDeviceMenu';
import CopyInfoMenu from './CopyInfoMenu';
import type { CastDevice, CastLoadPayload, CastStatus } from '../../main/modules/Cast';
import Marquee from './Marquee';
import PlaybackProgress from './PlaybackProgress';
import LyricsPanel from './LyricsPanel';
import { useTrackLyrics } from '../utils/useTrackLyrics';
import { useKeyboardShortcuts, type KeyboardShortcut } from '../utils/useKeyboardShortcuts';

// ── Styled primitives ──────────────────────────────────────────────────────

const CoverImage = styled(Box)(({ theme }) => ({
  width: 140,
  height: 140,
  margin: 10,
  objectFit: 'cover',
  overflow: 'hidden',
  flexShrink: 0,
  borderRadius: coverRadius(theme),
  backgroundColor: alpha(theme.palette.surfaces.well, 0.08),
  '& > img': { width: '100%' },
  [theme.breakpoints.down('md')]: { width: 90, height: 90 },
}));

const CoverImageInteractive = styled(CoverImage, {
  shouldForwardProp: prop => prop !== 'hasArt',
})<{ hasArt: boolean }>(({ hasArt }) => ({
  cursor: hasArt ? 'zoom-in' : 'default',
  position: 'relative',
}));

const FavouriteButton = styled(IconButton, {
  shouldForwardProp: prop => prop !== 'isFavourite',
})<{ isFavourite: boolean }>(({ theme, isFavourite }) => ({
  position: 'absolute',
  top: 4,
  right: 4,
  padding: 4,
  zIndex: 1,
  color: isFavourite ? theme.palette.error.main : theme.palette.common.white,
  backgroundColor: alpha(theme.palette.common.black, 0.45),
  '&:hover': { backgroundColor: alpha(theme.palette.common.black, 0.65) },
}));

const QueueCounter = styled(ButtonBase, {
  shouldForwardProp: prop => prop !== 'active',
})<{ active: boolean }>(({ theme, active }) => ({
  display: 'flex',
  width: 'fit-content',
  gap: 4,
  marginBottom: 2,
  paddingBlock: 2,
  paddingRight: 8,
  fontSize: '0.75rem',
  fontWeight: 500,
  letterSpacing: 0.2,
  borderRadius: theme.shape.borderRadius,
  color: active
    ? theme.palette.primary.main
    : theme.palette.mode === 'light'
      ? theme.palette.text.secondary
      : alpha(theme.palette.text.primary, 0.38),
  '&:hover': { color: active ? theme.palette.primary.main : theme.palette.text.primary },
}));

const PlayBarRoot = styled(Box, {
  shouldForwardProp: prop => prop !== 'isPhone',
})<{ isPhone: boolean }>(({ isPhone }) => ({
  paddingLeft: isPhone ? 0 : '1.5rem',
  paddingRight: isPhone ? 0 : '1.5rem',
  flex: 1,
  position: 'relative',
}));

// Must match the Card's elevation below.
const CARD_OVERLAY = alpha('#fff', Number(getOverlayAlpha(3)));

const PlayerCard = styled(Grid, {
  shouldForwardProp: prop => prop !== 'isPhone',
})<{ isPhone: boolean }>(({ isPhone, theme }) => ({
  ...theme.mixins.acrylic,
  // Darker than menus and dialogs, which sit raised above the page.
  backgroundColor: theme.palette.surfaces.glass,
  // The noise layer replaces a dark Card's white elevation overlay, so add it back.
  ...(theme.palette.mode === 'dark' && {
    backgroundImage: `${String(theme.mixins.acrylic.backgroundImage)}, linear-gradient(${CARD_OVERLAY}, ${CARD_OVERLAY})`,
  }),
  width: '100%',
  ElectronCornerSmoothing: '100%',
  // The border alone is too faint in light mode to separate the bar from the page.
  boxShadow: theme.shadows[8],
  // On phones the root drops its side padding, so the card sits flush against the
  // window edge; rounded bottom corners would show the page through them.
  ...(isPhone && {
    borderRadius: `${theme.shape.borderRadius}px ${theme.shape.borderRadius}px 0 0`,
    borderBottom: 'none',
  }),
  // styled() drops the `component` prop from the types; this renders as a Card.
})) as OverridableComponent<Grid2TypeMap<{ isPhone: boolean }>>;

const LyricsCollapse = styled(Collapse)({
  width: '100%',
});

const TrackInfoRow = styled(Box)({
  display: 'flex',
  alignItems: 'center',
  height: '100%',
});

const TrackTextWrap = styled(Box)(({ theme }) => ({
  marginLeft: theme.spacing(0.5),
  minWidth: 0,
  overflow: 'auto',
  maxWidth: 'calc(50vw - 200px)',
  [theme.breakpoints.down('md')]: { maxWidth: 'calc(100vw - 130px)' },
}));

const TitleText = styled(Typography, {
  shouldForwardProp: prop => prop !== 'navigable',
})<{ navigable: boolean }>(({ theme, navigable }) => ({
  whiteSpace: 'nowrap',
  fontSize: '1.25rem',
  lineHeight: 1.5,
  '&:hover': navigable
    ? { textDecoration: 'underline', color: theme.palette.secondary.main }
    : undefined,
}));

const ArtistsText = styled(Typography)({
  display: 'inline-flex',
  flexWrap: 'nowrap',
  gap: 4,
  whiteSpace: 'nowrap',
});

const ArtistName = styled(Box)(({ theme }) => ({
  '&:hover': {
    opacity: 0.8,
    textDecoration: 'underline',
    color: theme.palette.secondary.main,
  },
}));

const AlbumText = styled(Typography)(({ theme }) => ({
  color: theme.palette.primary.main,
  '&:hover': { textDecoration: 'underline' },
  whiteSpace: 'nowrap',
}));

const ProgressColumn = styled(Box, {
  shouldForwardProp: prop => prop !== 'isPhone',
})<{ isPhone: boolean }>(({ isPhone, theme }) => ({
  marginInline: theme.spacing(2),
  marginTop: isPhone ? 0 : theme.spacing(1),
}));

const AudioElementStyle: React.CSSProperties = { display: 'none' };
// Under the ~15 s idle timeout after which Chromium can suspend a paused player.
const GAPLESS_PRELOAD_S = 10;

interface HistoryEntry {
  trackId: number | null;
  title: string;
  artist: string;
  album: string;
  duration: number;
  startedAt: number;
}

/**
 * `heard` counts ticks while playing, roughly seconds. `hidden` is a listen that ran
 * in private mode: it stays out of History, play counts and scrobbles to its end.
 */
const newListen = (hidden = false) => ({ entry: null as HistoryEntry | null, heard: 0, hidden });

const VolumeStack = styled(Stack, {
  shouldForwardProp: prop => prop !== 'isPhone',
})<{ isPhone: boolean }>(({ isPhone, theme }) => ({
  marginTop: theme.spacing(1),
  marginBottom: isPhone ? 0 : theme.spacing(1),
  paddingLeft: theme.spacing(1),
  paddingRight: theme.spacing(1),
  width: '60%',
  marginInline: 'auto',
}));

const SideButtonsColumn = styled(Grid)(({ theme }) => ({
  display: 'flex',
  [theme.breakpoints.up('md')]: { display: 'grid' },
}));

const SideButtonsRow = styled(Grid)(({ theme }) => ({
  flexWrap: 'nowrap',
  justifyContent: 'flex-end',
  gap: theme.spacing(0.5),
  [theme.breakpoints.up('md')]: { gap: 0 },
}));

const FadedIconButton = styled(IconButton, {
  shouldForwardProp: prop => prop !== 'active',
})<{ active: boolean }>(({ active }) => ({
  opacity: active ? 1 : 0.5,
}));

const DiscordIconButton = styled(IconButton, {
  shouldForwardProp: prop => prop !== 'enabled',
})<{ enabled: boolean }>(({ enabled }) => ({
  opacity: enabled ? 1 : 0.35,
}));

/** `stream:12` → 12; anything else (a library id, a file path) → undefined. */
function streamIdOf(id: string | number | undefined): number | undefined {
  const match = typeof id === 'string' && /^stream:(\d+)$/.exec(id);
  return match ? Number(match[1]) : undefined;
}

// Safe to inline: coverArt.js keeps stored covers under Chromium's 2 MB artwork data URL limit.
async function artworkDataUrl(path: string): Promise<string> {
  const response = await fetch(`file:///${path.replace(/\\/g, '/')}`);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * ReplayGain tags and the Quality Check measurement, both, since the measurement catches
 * wrong tags. Null for a stream or a file with neither.
 */
async function loudnessOf(uri: string, trackId: unknown): Promise<LoudnessInfo | null> {
  // ponytail: remote tracks play unnormalised; reading their tags means a ranged fetch per track.
  if (/^https?:\/\//i.test(uri)) return null;
  const { native } = await parseFile(uri, { duration: false, skipCovers: true }).catch(() => ({
    native: {},
  }));
  const tagged = replayGainOf(native);
  const row = Number.isInteger(trackId)
    ? ((await ipcRenderer.invoke('get-quality-track', { trackId }).catch(() => null)) as {
        Report?: string | null;
      } | null)
    : null;
  const measured = measuredLoudness(row?.Report);
  return tagged || measured ? { ...tagged, ...measured } : null;
}

// ── SMTC keepalive (silent loop) ─────────────────────────────────────
// 1s silent WAV looped in a hidden audio element. While it's playing,
// MediaSession always has at least one active player, so the session
// doesn't go inactive while the main audio's WebMediaPlayer is destroyed
// and re-created on a track change; SMTC keeps the OS tile pinned.
// Never revoked: under StrictMode's dev remount, revoke-on-unmount killed the live loop.
const SILENT_SRC = (() => {
  const sampleRate = 8000;
  const numSamples = sampleRate; // 1 second
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byte rate
  view.setUint16(32, 1, true); // block align
  view.setUint16(34, 8, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);
  // 8-bit unsigned PCM midpoint = 128 = silence
  for (let i = 0; i < numSamples; i++) view.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
})();

export default function PlayBar() {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { state, dispatch } = useContext(store);
  const defaultVol = getVolumeLevel();
  const [songPath, setSongPath] = useState<string | null>(null);
  // Gapless: audioRef points at whichever deck is playing; the other preloads the next track.
  const audioRef = useRef<HTMLAudioElement>(null);
  const decksRef = useRef<[HTMLAudioElement | null, HTMLAudioElement | null]>([null, null]);
  const setDeckA = useCallback((el: HTMLAudioElement | null) => {
    decksRef.current[0] = el;
    audioRef.current = el;
  }, []);
  const setDeckB = useCallback((el: HTMLAudioElement | null) => {
    decksRef.current[1] = el;
  }, []);
  // Children listening to audioRef re-subscribe on this as well as on the track.
  const [deckSwaps, setDeckSwaps] = useState(0);
  const idleDeck = useCallback((): HTMLAudioElement | null => {
    const [a, b] = decksRef.current;
    return audioRef.current === a ? b : a;
  }, []);
  // The deck a gapless swap started; the fade-in effect skips it.
  const swappedDeckRef = useRef<HTMLAudioElement | null>(null);
  const transitionsRef = useRef(getTransitionSettings());
  const normalizationRef = useRef(getNormalization());
  // During a crossfade the outgoing track plays on the idle deck until its fade ends.
  const stopOutgoing = useCallback(() => {
    const out = idleDeck();
    if (out && !out.paused) out.pause();
  }, [idleDeck]);
  // Async: the tag read lands after play() on a fresh track, under its fade-in.
  const applyLevel = useCallback(
    async (audio: HTMLAudioElement, uri: string, trackId: unknown, albumId: unknown) => {
      // The refs are declared further down; this only runs after render.
      const mode = gainMode(
        normalizationRef.current,
        queueSourceRef.current,
        albumId,
        shuffleRef.current
      );
      const src = audio.getAttribute('src');
      const info = mode === 'off' ? null : await loudnessOf(uri, trackId);
      if (audio.getAttribute('src') !== src) return;
      // No preamp for streams: ReplayGain doesn't touch them either.
      const untagged = /^https?:\/\//i.test(uri) ? 0 : getUntaggedGain();
      setDeckLevel(audio, normalizationDb(info, mode, getLoudnessTarget(), untagged));
    },
    []
  );
  const outgoingTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // No-op unless the idle deck holds the expected track. With `fadeS`, `prev` plays on and
  // the two cross over that long, from when the incoming deck actually starts.
  // ponytail: starting on `ended` leaves output startup as a gap. If audible on a live
  // album, schedule both decks in one AudioContext instead.
  const swapToIdleDeck = useCallback(
    (expected: string | null, fadeS = 0): boolean => {
      const prev = audioRef.current;
      const next = idleDeck();
      if (!prev || !next || !expected || next.error || next.getAttribute('src') !== expected) {
        return false;
      }
      next.defaultPlaybackRate = next.playbackRate = tempoRef.current;
      next.volume = prev.volume;
      next.muted = prev.muted;
      // Wire the EQ before play so the first samples aren't heard dry.
      applyEqualizer(next, getEqualizerSettings());
      if (fadeS > 0) {
        const start = (): void => {
          crossfade(prev, next, fadeS);
          // A song skipped away from would otherwise play on, silent, to its end.
          clearTimeout(outgoingTimerRef.current);
          outgoingTimerRef.current = setTimeout(
            () => {
              if (prev !== audioRef.current) prev.pause();
            },
            fadeS * 1000 + 250
          );
        };
        if (next.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
          start();
        } else {
          // A song set just now takes a moment to start; the old one plays on in full till then.
          wireDeck(next);
          fadeDeck(next, 0);
          next.addEventListener(
            'playing',
            () => {
              if (audioRef.current !== next || next.getAttribute('src') !== expected) return;
              if (prev.paused) resetDeckFade(next);
              else start();
            },
            { once: true }
          );
        }
      } else {
        resetDeckFade(next);
      }
      prev.onended = null;
      prev.onerror = null;
      audioRef.current = next;
      setDeckSwaps(n => n + 1);
      swappedDeckRef.current = next;
      next.play().catch(() => undefined);
      return true;
    },
    [idleDeck]
  );
  // Hidden silent loop: keeps MediaSession active across track changes so SMTC
  // doesn't drop the OS-level entry.
  const silentAudioRef = useRef<HTMLAudioElement>(null);
  const fadeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const volumeRef = useRef(volumeGain(defaultVol));
  const muteVolumeRef = useRef(false);
  // true when no restored track on mount → first user-initiated play should autoplay.
  // false when a track is already in state (restored from localStorage) → don't blast music on restart.
  const didAutoStartRef = useRef(!state?.track);
  const pausedRef = useRef(true);
  // Mirrors isCasting for effects and handlers that must not re-subscribe.
  const castingRef = useRef(false);
  // Surround (beta): set by useSurround while surroundEngine plays the element.
  // Like casting, the element then stays muted and only keeps the transport.
  const surroundRef = useRef(false);
  // Discards stale artwork loads when the user skips past the track.
  const metadataReqRef = useRef(0);
  const [duration, setDuration] = useState(0);
  const [paused, setPaused] = useState(true);
  const [muteVolume, setMuteVolume] = useState(false);
  const isPhone = useMediaQuery(({ breakpoints }) => breakpoints.down('md'));
  const [volume, setVolume] = useState(defaultVol);
  const [lastVolume, setLastVolume] = useState(defaultVol > 0 ? defaultVol : 30);
  const [discordEnabled, setDiscordEnabledState] = useState(() => getDiscordEnabled());
  const privateMode = usePrivateMode();
  const privateRef = useRef(privateMode);
  privateRef.current = privateMode;
  const [songInfoOpen, setSongInfoOpen] = useState(false);
  const [editTrack, setEditTrack] = useState<EditableTrack[] | null>(null);
  const [eqOpen, setEqOpen] = useState(false);
  const [tempoOpen, setTempoOpen] = useState(false);
  const [tempo, setTempoState] = useState(() => getTempo());
  const tempoRef = useRef(tempo);
  const [sleepTimer, setSleepTimer] = useState<SleepTimer | null>(null);
  const sleepTimerRef = useRef(sleepTimer);
  sleepTimerRef.current = sleepTimer;
  const [sleepFadeOut, setSleepFadeOutState] = useState(() => getSleepFadeOut());
  const sleepGainRef = useRef(1);
  const isLastInQueueRef = useRef(false);
  isLastInQueueRef.current = state.queueIndex >= state.queue.length - 1;
  const [sleepAction, setSleepAction] = useState<SleepAction>('pause');
  const sleepActionRef = useRef(sleepAction);
  sleepActionRef.current = sleepAction;
  const [sleepForce, setSleepForce] = useState(false);
  const sleepForceRef = useRef(sleepForce);
  sleepForceRef.current = sleepForce;
  const [powerRequest, setPowerRequest] = useState<PowerRequest | null>(null);
  const [sleepDialogOpen, setSleepDialogOpen] = useState(false);
  // Back to pause once used, so a shutdown picked tonight can't carry over to a later timer.
  const finishSleep = useCallback(() => {
    setSleepTimer(null);
    setPaused(true);
    setSleepAction('pause');
    setSleepForce(false);
    const action = sleepActionRef.current;
    if (action === 'quit') {
      // Lets the pause fade finish first.
      setTimeout(() => ipcRenderer.send('sleep-timer-quit'), 1000);
    } else if (action !== 'pause') {
      setPowerRequest({ action, force: sleepForceRef.current });
      ipcRenderer.send('sleep-timer-show-window');
    }
  }, []);
  // Stays on the finished song, rewound, instead of advancing.
  const sleepStopAtEnd = useCallback(() => {
    finishSleep();
    if (!castingRef.current && audioRef.current) audioRef.current.currentTime = 0;
  }, [finishSleep]);

  // ── Google Cast ────────────────────────────────────────────────────────────
  const [isCasting, setIsCasting] = useState(false);
  const [castDeviceId, setCastDeviceId] = useState<string | null>(null);
  const [castDeviceName, setCastDeviceName] = useState<string | null>(null);
  const [castMenuAnchorEl, setCastMenuAnchorEl] = useState<HTMLElement | null>(null);
  const castDeviceIdRef = useRef<string | null>(null);
  useEffect(() => {
    castingRef.current = isCasting;
  }, [isCasting]);
  useEffect(() => {
    castDeviceIdRef.current = castDeviceId;
  }, [castDeviceId]);
  const persistVolumeRef = useRef((val: number) => {
    if (castingRef.current && castDeviceIdRef.current) {
      setCastVolumeLevel(castDeviceIdRef.current, val);
    } else {
      setVolumeLevel(val);
    }
  });

  // ── Lyrics ───────────────────────────────────────────────────────────────
  const isLyricsExpanded = state.isLyricsExpanded;
  const [previewOpen, setPreviewOpen] = useState(false);
  // Radio has no song to look up; its panel can't open, but one left open from the last song can.
  const lyrics = useTrackLyrics(
    songPath ?? undefined,
    state.track?.Id,
    isLyricsExpanded && streamIdOf(state.track?.Id) === undefined
  );
  const hasLyrics = !!lyrics.options?.length;

  const handleLyricsToggle = useCallback(() => {
    dispatch({ type: 'SET_LYRICS_EXPANDED', payload: !isLyricsExpanded });
  }, [dispatch, isLyricsExpanded]);

  useEffect(() => {
    if (isLyricsExpanded) {
      dispatch({ type: 'SET_LYRICS_EXPANDED', payload: false });
    }
    // Route changes only: listing isLyricsExpanded would close the panel as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);
  // ── End Lyrics ───────────────────────────────────────────────────────────

  const handleDiscordToggle = useCallback(() => {
    setDiscordEnabledState(prev => {
      const next = !prev;
      setDiscordEnabled(next);
      ipcRenderer.send('discord-set-enabled', { enabled: next });
      if (!next) ipcRenderer.send('discord-clear');
      return next;
    });
  }, []);

  // ── Scrobbling (Last.fm / ListenBrainz) ──────────────────────────────
  // Refs, not state: the 1Hz tick below reads them without restarting itself.
  const scrobbledRef = useRef(false);
  const playedCountedRef = useRef(false);
  const trackStartedAtRef = useRef(0);
  // One song from start to leave, or one loop on repeat-one. The 1Hz tick fills it in.
  const listenRef = useRef(newListen());
  const startScrobbleWindow = useCallback(() => {
    // Left before the scrobble point after at least a second of playing: a skip.
    const { entry, heard } = listenRef.current;
    if (entry && heard > 0 && !scrobbledRef.current) {
      ipcRenderer.send('history-add', { ...entry, skipped: true });
    }
    listenRef.current = newListen(privateRef.current);
    scrobbledRef.current = false;
    trackStartedAtRef.current = Math.floor(Date.now() / 1000);
  }, []);
  // Turning private mode off mid-song would otherwise record the song it was hiding.
  useEffect(() => {
    if (privateMode) listenRef.current = newListen(true);
  }, [privateMode]);

  const artistNames = React.useMemo(() => {
    // Split only on the comma that GROUP_CONCAT uses to join multiple distinct
    // artists. Never split on '&': a single artist name can legitimately
    // contain it (e.g. the "Eminem & Linkin Park" multi-artist exception), and
    // such names are stored as one Artist row.
    const artistText = (state.track?.ArtistName as string) || '';
    return artistText
      .split(',')
      .map(name => name.trim())
      .filter(Boolean);
  }, [state.track?.ArtistName]);

  const handleArtistClick = useCallback(
    async (artistName: string) => {
      if (!artistName) return;
      try {
        const result = await ipcRenderer.invoke('find-artist-by-name', { name: artistName });
        if (result?.id) navigate(`/main_window/artists/${result.id}`);
      } catch {
        /* ignore lookup failures */
      }
    },
    [navigate]
  );

  const trackUri = state?.track?.Uri;
  // Internet radio: no duration, no seeking, and the bar shows Live instead of times.
  // Keyed on the queue id, not the URL scheme: the Streams view is the only thing
  // that enqueues a `stream:<id>`, whereas a synced remote track also has an http
  // Uri but is finite and seekable like any other song.
  const isLive = streamIdOf(state?.track?.Id) !== undefined;
  const isLiveRef = useRef(isLive);
  isLiveRef.current = isLive;
  // Not backed by a local file: internet radio, or a remote track we haven't
  // downloaded. Gates the features that need real bytes on disk.
  const isRemote = !!trackUri && /^https?:\/\//i.test(trackUri);

  // Same-Uri neighbours keep the normal path: songPath wouldn't change, so the
  // per-track effects wouldn't move to the other deck.
  const nextQueued = state.repeatMode === 'one' ? undefined : state.queue[nextQueueIndex(state)];
  const gaplessNextUri =
    !isLive &&
    nextQueued?.Uri &&
    nextQueued.Uri !== trackUri &&
    streamIdOf(nextQueued.Id) === undefined
      ? toMediaSrc(nextQueued.Uri)
      : null;
  const nextQueuedRef = useRef(nextQueued);
  nextQueuedRef.current = nextQueued;

  // A source set to read tags lazily hands the library a track named after its
  // file, and playing it is what fills in the rest. Main answers immediately
  // for anything already tagged.
  const currentTrackId = state?.track?.Id;
  const currentTrackIdRef = useRef(currentTrackId);
  currentTrackIdRef.current = currentTrackId;
  const currentAlbumIdRef = useRef(state.track?.AlbumId);
  currentAlbumIdRef.current = state.track?.AlbumId;
  const shuffleRef = useRef(state.isShuffle);
  shuffleRef.current = state.isShuffle;
  const queueSourceRef = useRef(state.queueSource);
  queueSourceRef.current = state.queueSource;
  useEffect(() => {
    if (!isRemote || isLive || currentTrackId == null) return;
    void ipcRenderer
      .invoke('ensure-remote-tags', { trackId: currentTrackId })
      .catch(() => undefined);
  }, [isRemote, isLive, currentTrackId]);

  useEffect(() => {
    if (trackUri) {
      setSongPath(trackUri);
      if (didAutoStartRef.current) setPaused(false);
      didAutoStartRef.current = true;
    } else {
      setSongPath(null);
      setPaused(true);
    }
  }, [trackUri]);

  // The ICY title is written onto the current track, so the player bar, OS controls,
  // overlay and Discord follow along without knowing a stream is involved. The queue
  // entry is read from here because it still holds the station's own name.
  const streamBaseRef = useRef(state.track);
  streamBaseRef.current = state.queue[state.queueIndex] ?? state.track;
  // The history row for the song currently on air, so it can be bookmarked.
  const [streamHistory, setStreamHistory] = useState<{ id: number; saved: boolean } | null>(null);
  useEffect(() => {
    // Cleared for every track, or a library song inherits the last station's
    // row and shows a bookmark instead of a heart.
    setStreamHistory(null);
    if (!isLive) return;
    const handleMeta = (
      _event: Electron.IpcRendererEvent,
      meta: {
        title?: string;
        artist?: string | null;
        historyId?: number;
        saved?: boolean;
      }
    ) => {
      const base = streamBaseRef.current;
      if (!base || !meta?.title) return;
      setStreamHistory(meta.historyId != null ? { id: meta.historyId, saved: !!meta.saved } : null);
      dispatch({
        type: 'SET_CURR_TRACK',
        payload: { ...base, Title: meta.title, ArtistName: meta.artist ?? base.ArtistName },
      });
    };
    ipcRenderer.on('stream-metadata', handleMeta);
    ipcRenderer.send('stream-meta-start', {
      url: trackUri,
      streamId: streamIdOf(streamBaseRef.current?.Id),
    });
    return () => {
      ipcRenderer.removeListener('stream-metadata', handleMeta);
      ipcRenderer.send('stream-meta-stop');
    };
  }, [trackUri, isLive, dispatch]);

  // setSinkId persists across src changes, but the audio element mounts lazily
  // with the first track, so re-apply on each load and on the change event below.
  const applySinkId = useCallback(async (): Promise<void> => {
    const deviceId = getAudioOutputDeviceId();
    // Surround (beta): the element is muted, so where its sink points is moot.
    if (deviceId === SURROUND_OUTPUT_ID) return;
    setEqualizerSink(deviceId);
    for (const el of [...decksRef.current, silentAudioRef.current]) {
      const sinkable = el;
      if (!sinkable?.setSinkId || sinkable.sinkId === deviceId) continue;
      try {
        await sinkable.setSinkId(deviceId);
      } catch {
        // Device vanished; fall back to the system default so audio keeps playing.
        if (deviceId !== 'default') await sinkable.setSinkId('default').catch(() => undefined);
      }
    }
  }, []);

  useEffect(() => {
    if (audioRef.current && songPath) {
      const prev = audioRef.current;
      // Already loaded, with its level set, when a gapless swap brought this deck in.
      const src = toMediaSrc(songPath);
      if (prev.getAttribute('src') !== src) {
        const t = transitionsRef.current;
        const fadeS = surroundRef.current || castingRef.current ? 0 : manualFadeSeconds(t);
        const next = idleDeck();
        stopOutgoing();
        // Picked or skipped to while a song plays: load it on the other deck and cross over.
        if (fadeS > 0 && next && !prev.paused && !pausedRef.current) {
          next.src = src;
          swapToIdleDeck(src, fadeS);
        } else {
          resetDeckFade(prev);
          prev.src = src;
        }
        void applyLevel(
          audioRef.current ?? prev,
          songPath,
          currentTrackIdRef.current,
          currentAlbumIdRef.current
        );
      }
      const audio = audioRef.current ?? prev;
      // Wired before it plays, not when the first fade starts mid-song.
      if (needsGraph(transitionsRef.current) && !surroundRef.current && !castingRef.current) {
        wireDeck(audio);
      }
      // Radio can't run ahead of the broadcast. defaultPlaybackRate is what a new src starts at.
      audio.defaultPlaybackRate = audio.playbackRate = isLiveRef.current ? 1 : tempoRef.current;
      audio.volume = muteVolumeRef.current || castingRef.current ? 0 : volumeRef.current;
      audio.muted = castingRef.current || surroundRef.current || audio.muted;
      void applySinkId();
      // Kick playback off immediately rather than waiting for loadedmetadata
      // so the new track starts at canplay instead of an extra round-trip later.
      // While casting, the local element is a muted clock; never let it play.
      if (!pausedRef.current && !castingRef.current) audio.play().catch(() => undefined);
    }
  }, [songPath, applySinkId, stopOutgoing, applyLevel, idleDeck, swapToIdleDeck]);

  useEffect(() => {
    if (!songPath) {
      setDuration(0);
      if (audioRef.current) audioRef.current.src = '';
      setPaused(true);
    }
  }, [songPath]);

  // ── Resume where the last session left off ─────────────────────────────
  // Read at mount: only the song restored from the queue resumes.
  const resumeRef = useRef(getSavedPosition());
  const trackUriRef = useRef(trackUri);
  trackUriRef.current = trackUri;
  const positionSavedAtRef = useRef(0);
  const savePosition = useCallback(() => {
    const audio = audioRef.current;
    const id = currentTrackIdRef.current;
    const uri = trackUriRef.current;
    // Before the restored song has seeked, saving would overwrite its point with 0.
    if (resumeRef.current || !audio || id == null || !uri || isLiveRef.current) return;
    // Mid-skip the element still holds the last song.
    if (audio.getAttribute('src') !== toMediaSrc(uri)) return;
    setSavedPosition({ id, uri, at: audio.currentTime });
    positionSavedAtRef.current = Date.now();
  }, []);
  useEffect(() => {
    if (paused) savePosition();
  }, [paused, savePosition]);
  useEffect(() => {
    window.addEventListener('beforeunload', savePosition);
    return () => window.removeEventListener('beforeunload', savePosition);
  }, [savePosition]);
  useEffect(() => {
    const saved = resumeRef.current;
    const audio = audioRef.current;
    if (!saved || !audio || !songPath) return;
    const seek = () => {
      resumeRef.current = null;
      const d = audio.duration;
      const at = resumeAt(saved, currentTrackIdRef.current, songPath, d);
      if (at == null) return;
      audio.currentTime = at;
      // Counted last session; past these points it would count again.
      if (pastPlayCountPoint(at, d)) playedCountedRef.current = true;
      if (pastScrobblePoint(at, d)) scrobbledRef.current = true;
    };
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) return seek();
    audio.addEventListener('loadedmetadata', seek, { once: true });
    return () => audio.removeEventListener('loadedmetadata', seek);
  }, [songPath]);

  useEffect(() => {
    volumeRef.current = volumeGain(volume);
    muteVolumeRef.current = muteVolume;
    if (audioRef.current && !fadeIntervalRef.current) {
      const silent = muteVolume || castingRef.current;
      audioRef.current.volume = silent ? 0 : volumeGain(volume) * sleepGainRef.current;
      audioRef.current.muted = silent || surroundRef.current;
    }
  }, [volume, muteVolume]);

  const handleVolumeChange = useCallback((_: Event, value: number | number[]) => {
    const resolved = Array.isArray(value) ? value[0] : value;
    setVolume(resolved);
    persistVolumeRef.current(resolved);
    if (resolved === 0) {
      setMuteVolume(true);
    } else {
      setMuteVolume(false);
      setLastVolume(resolved);
    }
  }, []);

  const stepVolume = useCallback((delta: number) => {
    setVolume(prev => {
      const next = Math.max(0, Math.min(100, prev + delta));
      persistVolumeRef.current(next);
      if (next === 0) {
        setMuteVolume(true);
      } else {
        setMuteVolume(false);
        setLastVolume(next);
      }
      return next;
    });
  }, []);

  const handleVolumeWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      event.preventDefault();
      stepVolume(event.deltaY < 0 ? 1 : -1);
    },
    [stepVolume]
  );

  const handleMuteClick = useCallback(() => {
    setMuteVolume(prev => {
      if (prev) {
        const restore = lastVolume > 0 ? lastVolume : 30;
        setVolume(restore);
        persistVolumeRef.current(restore);
        return false;
      }
      return true;
    });
  }, [lastVolume]);

  // Subscribe to loadedmetadata for duration only; position lives in PlaybackProgress / LyricsPanel.
  // Depends on songPath so it re-runs when the audio element first receives a src (on first run
  // PlayBar renders null until the first track is set, so audioRef.current is null at mount).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // A live stream reports Infinity; 0 is what every consumer already treats as an
    // unknown duration, so no seek, progress fill, play-count or scrobble happens.
    const handleLoadedMetadata = () =>
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    // A preloaded deck fired loadedmetadata before it became the active one.
    if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) handleLoadedMetadata();
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    return () => audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
  }, [songPath]);

  useEffect(() => {
    const audio = audioRef.current;
    const idle = idleDeck();
    if (!audio || !idle || !gaplessNextUri || isCasting) return;
    const check = () => {
      if (audio !== audioRef.current || !Number.isFinite(audio.duration)) return;
      const rate = audio.playbackRate || 1;
      const left = (audio.duration - audio.currentTime) / rate;
      const t = transitionsRef.current;
      const next = nextQueuedRef.current;
      // Surround plays the element itself, outside the graph the fade runs in.
      const surround = surroundRef.current;
      if (idle.getAttribute('src') !== gaplessNextUri) {
        const lead = surround || t.auto === 'off' ? 0 : t.crossfadeSeconds;
        // A playing idle deck is the last crossfade's tail.
        if (idle.paused && next?.Uri && left <= GAPLESS_PRELOAD_S + lead) {
          idle.src = gaplessNextUri;
          void applyLevel(idle, next.Uri, next.Id, next.AlbumId);
        }
        return;
      }
      const album = currentAlbumIdRef.current;
      const fadeS = surround
        ? 0
        : autoFadeSeconds(t, {
            shuffle: shuffleRef.current,
            sameAlbum: album != null && album !== '' && album === next?.AlbumId,
            outgoingS: audio.duration / rate,
            incomingS: idle.duration / rate,
          });
      // At 0 `ended` is due, and a zero-length ramp throws.
      if (fadeS <= 0 || left <= 0 || left > fadeS || audio.paused || pausedRef.current) return;
      // A sleep timer stopping after this song lets it play out; `ended` stops it.
      if (stopsAtEnd(sleepTimerRef.current, isLastInQueueRef.current)) return;
      if (swapToIdleDeck(gaplessNextUri, left)) dispatch({ type: 'NEXT_TRACK' });
    };
    check();
    audio.addEventListener('timeupdate', check);
    return () => audio.removeEventListener('timeupdate', check);
  }, [songPath, gaplessNextUri, isCasting, idleDeck, applyLevel, swapToIdleDeck, dispatch]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.onended = () => {
      // While casting, the device signals track end via cast-status, then cast-ended.
      if (castingRef.current) return;
      if (stopsAtEnd(sleepTimerRef.current, isLastInQueueRef.current)) {
        sleepStopAtEnd();
        return;
      }
      if (state.queue && state.queue.length > 0) {
        if (state.repeatMode === 'one') {
          audio.currentTime = 0;
          audio.play().catch(() => undefined);
          // Track id doesn't change on repeat, so arm the next scrobble here.
          startScrobbleWindow();
        } else if (state.queueIndex < state.queue.length - 1 || state.repeatMode === 'all') {
          swapToIdleDeck(gaplessNextUri);
          dispatch({ type: 'NEXT_TRACK' });
        } else {
          setPaused(true);
        }
      }
    };
    // A file Chromium's demuxer rejects (malformed FLAC picture block, truncated
    // container) fires error and nothing else, so the bar would sit at 0:00 forever.
    // Never repeat on error, even with repeatMode 'one', or it spins on a dead file.
    audio.onerror = () => {
      if (!audio.getAttribute('src')) return; // clearing src on queue end
      const { code, message } = audio.error ?? {};
      console.error('[audio] cannot play', audio.currentSrc, code, message);
      if (castingRef.current) return;
      const canAdvance =
        (state.queue?.length ?? 0) > 0 &&
        (state.queueIndex < state.queue.length - 1 || state.repeatMode === 'all');
      const title = (state.track?.Title as string) || 'This track';
      // An unreachable server fails every one of its tracks identically, so
      // advancing would race through the queue firing a toast per song, and
      // "damaged file" would be the wrong diagnosis every time. Stop once instead.
      if (/^https?:\/\//i.test(String(state.track?.Uri ?? ''))) {
        window.dispatchEvent(
          new CustomEvent(PLAYBACK_ERROR_EVENT, {
            detail: `Can't reach the server for ${title}. Check that it's online.`,
          })
        );
        dispatch({ type: 'RESET_PLAYBACK' });
        return;
      }
      window.dispatchEvent(
        new CustomEvent(PLAYBACK_ERROR_EVENT, {
          detail: `${title} can't be played — the file is unsupported or damaged.${
            canAdvance ? ' Skipping.' : ''
          }`,
        })
      );
      if (canAdvance) dispatch({ type: 'NEXT_TRACK' });
      else dispatch({ type: 'RESET_PLAYBACK' });
    };
  }, [
    state.queue,
    state.queueIndex,
    state.repeatMode,
    state.track,
    dispatch,
    startScrobbleWindow,
    swapToIdleDeck,
    gaplessNextUri,
    sleepStopAtEnd,
  ]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  // The bar owns the real transport state; views only write `isPlaying` when they
  // start something, so without this mirror it goes stale on the first pause.
  useEffect(() => {
    dispatch({ type: 'SET_IS_PLAYING', payload: !paused });
  }, [paused, dispatch]);

  // Mirror the main audio's play/pause state. Letting the silent track run
  // while the user has paused makes Chromium override our explicit
  // playbackState='paused' (since it sees an active player), which breaks
  // SMTC's pause toggle. Track changes while paused may briefly drop
  // SMTC; an accepted trade-off, since the user isn't listening anyway.
  useEffect(() => {
    const silent = silentAudioRef.current;
    if (!silent) return;
    if (paused) {
      silent.pause();
    } else if (silent.paused) {
      silent.play().catch(() => undefined);
    }
  }, [paused]);

  // Auto-pause when the active audio output device disappears (e.g. headphones
  // unplugged, Bluetooth disconnected). Without this the <audio> element would
  // silently re-route to the system default output and keep blasting music.
  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;

    let cancelled = false;
    const knownOutputIds = new Set<string>();

    const snapshotOutputs = async (): Promise<Set<string>> => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        return new Set(
          devices.filter(d => d.kind === 'audiooutput' && d.deviceId).map(d => d.deviceId)
        );
      } catch {
        return new Set();
      }
    };

    // Prime the set so the first devicechange has something to compare against.
    void snapshotOutputs().then(ids => {
      if (cancelled) return;
      ids.forEach(id => knownOutputIds.add(id));
    });

    const handleDeviceChange = async (): Promise<void> => {
      if (!getPauseOnAudioOutputChange()) {
        // The setting may have toggled off; refresh the snapshot anyway so toggling
        // back on later doesn't trigger on stale removals.
        const current = await snapshotOutputs();
        knownOutputIds.clear();
        current.forEach(id => knownOutputIds.add(id));
        return;
      }

      // The OS has already moved the sound to the speakers when this fires, so mute
      // before enumerating. Any device change mutes briefly; only a removal pauses.
      const held = pausedRef.current ? null : audioRef.current;
      if (held) held.muted = true;

      const current = await snapshotOutputs();
      const removed = [...knownOutputIds].some(id => !current.has(id));

      knownOutputIds.clear();
      current.forEach(id => knownOutputIds.add(id));

      if (removed && !pausedRef.current) {
        // Not left to the pause effect: its fade-out would be heard once the mute lifts.
        audioRef.current?.pause();
        setPaused(true);
      }
      if (held) {
        // A gapless swap during the await copies the mute onto the new deck.
        const muted = muteVolumeRef.current || castingRef.current || surroundRef.current;
        held.muted = muted;
        if (audioRef.current) audioRef.current.muted = muted;
      }
    };

    const onDeviceChange = () => void handleDeviceChange();
    navigator.mediaDevices.addEventListener('devicechange', onDeviceChange);
    return () => {
      cancelled = true;
      navigator.mediaDevices.removeEventListener('devicechange', onDeviceChange);
    };
  }, []);

  const syncVolumeFromSettings = useCallback(() => {
    const next = getVolumeLevel();
    setVolume(next);
    if (next === 0) {
      setMuteVolume(true);
    } else {
      setMuteVolume(false);
      setLastVolume(next);
    }
  }, []);

  // ── Surround (beta) ──────────────────────────────────────────────────────
  // Effects and mixer state live in useSurround. Elsewhere PlayBar only ORs
  // surroundRef into audio.muted and renders the mixer entry points.
  const surround = useSurround(audioRef, songPath, castingRef, muteVolumeRef, surroundRef);

  // Depends on songPath because the element mounts with the first track.
  useEffect(() => {
    const apply = (e?: Event): void =>
      applyEqualizer(
        audioRef.current,
        (e as CustomEvent<EqualizerSettings> | undefined)?.detail ?? getEqualizerSettings()
      );
    apply();
    window.addEventListener(EQUALIZER_EVENT, apply);
    return () => window.removeEventListener(EQUALIZER_EVENT, apply);
  }, [songPath]);

  useEffect(() => {
    const handler = (e: Event): void => {
      const rate = (e as CustomEvent<number>).detail;
      tempoRef.current = rate;
      setTempoState(rate);
      const audio = audioRef.current;
      if (!audio || isLiveRef.current) return;
      audio.defaultPlaybackRate = audio.playbackRate = rate;
      // Discord counts down in wall-clock time, so its end time moves with the speed.
      sendDiscordUpdateRef.current(audio.currentTime);
    };
    window.addEventListener(TEMPO_EVENT, handler);
    return () => window.removeEventListener(TEMPO_EVENT, handler);
  }, []);

  useEffect(() => {
    const handler = (): void => {
      transitionsRef.current = getTransitionSettings();
      normalizationRef.current = getNormalization();
      const audio = audioRef.current;
      if (!audio || !songPath) return;
      // Now, on the click, rather than with a glitch when the first fade starts.
      if (needsGraph(transitionsRef.current) && !surroundRef.current && !castingRef.current) {
        wireDeck(audio);
      }
      void applyLevel(audio, songPath, currentTrackIdRef.current, currentAlbumIdRef.current);
    };
    window.addEventListener(PLAYBACK_MIX_EVENT, handler);
    return () => window.removeEventListener(PLAYBACK_MIX_EVENT, handler);
  }, [songPath, applyLevel]);

  // Every seek reaches the element, whichever control made it, so the fade hangs off its events.
  // The jump has happened by 'seeking'; the fade is back in from silence, not out and in.
  const seekHookedRef = useRef(new WeakSet<HTMLAudioElement>());
  useEffect(() => {
    for (const deck of decksRef.current) {
      if (!deck || seekHookedRef.current.has(deck)) continue;
      seekHookedRef.current.add(deck);
      let dipped = false;
      deck.addEventListener('seeking', () => {
        dipped = transitionsRef.current.seekFade;
        if (dipped) fadeDeck(deck, 0);
      });
      deck.addEventListener('seeked', () => {
        if (!dipped) return;
        dipped = false;
        // A local seek can land inside one render quantum, before the dip to 0 has rendered.
        fadeDeck(deck, 1, transitionsRef.current.seekFadeMs / 1000, 0);
      });
    }
  }, [songPath]);

  // Re-route live when the output device is changed in Settings.
  useEffect(() => {
    const handler = (): void => {
      // While casting the slider shows the cast volume; an output-device change
      // must not overwrite it with the local level.
      if (!castingRef.current) syncVolumeFromSettings();
      void applySinkId();
    };
    window.addEventListener(AUDIO_OUTPUT_DEVICE_EVENT, handler);
    return () => window.removeEventListener(AUDIO_OUTPUT_DEVICE_EVENT, handler);
  }, [applySinkId, syncVolumeFromSettings]);

  // Sync audio play/pause with smooth fade
  useEffect(() => {
    // While casting, transport lives on the device; forward the intent and leave the local element paused.
    if (castingRef.current) {
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      ipcRenderer.send('cast-control', { action: paused ? 'pause' : 'play' });
      return;
    }

    const audio = audioRef.current;
    if (!audio || !songPath) return;

    if (fadeIntervalRef.current) {
      clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }

    const { pauseFade, pauseFadeMs } = transitionsRef.current;
    const FADE_MS = pauseFade ? pauseFadeMs : 0;
    const FADE_INTERVAL_MS = 20;
    // A quiet hidden window's timers run at most once a second, so the fade follows the clock.
    const fadeStart = performance.now();
    const fadeProgress = () => Math.min(1, (performance.now() - fadeStart) / FADE_MS);

    // Track changes fade in; on a gapless swap that would dip the join.
    const swapped = swappedDeckRef.current === audio;
    swappedDeckRef.current = null;
    if (swapped && !paused) return;

    if (paused) {
      stopOutgoing();
      // Muted has nothing to fade, and a throttled timer can be a minute late.
      if (muteVolumeRef.current || !FADE_MS) {
        audio.pause();
        return;
      }
      const startVol = audio.volume;
      fadeIntervalRef.current = setInterval(() => {
        const progress = fadeProgress();
        audio.volume = Math.max(0, startVol * (1 - progress));
        if (progress >= 1) {
          if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
          fadeIntervalRef.current = null;
          audio.pause();
          audio.volume = muteVolumeRef.current ? 0 : volumeRef.current;
        }
      }, FADE_INTERVAL_MS);
    } else {
      const targetVol = muteVolumeRef.current ? 0 : volumeRef.current * sleepGainRef.current;
      audio.volume = FADE_MS ? 0 : targetVol;
      // Resuming a live stream off its stale buffer plays however long you were
      // paused behind the broadcast; reloading snaps back to the live edge.
      if (!Number.isFinite(audio.duration)) audio.load();
      audio.play().catch(() => undefined);
      if (!FADE_MS) return;
      fadeIntervalRef.current = setInterval(() => {
        const progress = fadeProgress();
        audio.volume = Math.min(targetVol, targetVol * progress);
        if (progress >= 1) {
          audio.volume = targetVol;
          if (fadeIntervalRef.current) clearInterval(fadeIntervalRef.current);
          fadeIntervalRef.current = null;
        }
      }, FADE_INTERVAL_MS);
    }
  }, [paused, songPath, stopOutgoing]);

  // Clock time, not ticks: hidden, this runs about once a second, and muted it can run a
  // minute late after 5 min hidden. Minutes timers stop here; song and queue timers on `ended`.
  useEffect(() => {
    if (!sleepTimer) {
      // No volume write: a stop's pause fade restores it, and handleSleepSelect does on Off.
      sleepGainRef.current = 1;
      return;
    }
    const check = () => {
      const audio = audioRef.current;
      const trackLeftMs =
        audio && Number.isFinite(audio.duration) && audio.duration > 0
          ? ((audio.duration - audio.currentTime) / (audio.playbackRate || 1)) * 1000
          : null;
      const left = sleepLeftMs(sleepTimer, Date.now(), trackLeftMs, isLastInQueueRef.current);
      const gain = sleepGain(left, sleepFadeOut);
      const changed = gain !== sleepGainRef.current;
      sleepGainRef.current = gain;
      // The pause fade owns the volume while it runs; casting has its own volume.
      if ((changed || gain < 1) && audio && !fadeIntervalRef.current && !castingRef.current) {
        audio.volume = muteVolumeRef.current ? 0 : volumeRef.current * gain;
      }
      if (sleepTimer.kind === 'minutes' && left != null && left <= 0) {
        finishSleep();
      }
    };
    check();
    // Visible, 4 steps a second keeps the ramp smooth.
    const id = setInterval(check, 250);
    return () => clearInterval(id);
  }, [sleepTimer, sleepFadeOut, finishSleep]);

  // Off or a new timer mid-fade restores the volume at once.
  const handleSleepSelect = useCallback((next: SleepTimer | null) => {
    const audio = audioRef.current;
    if (sleepGainRef.current < 1 && audio && !fadeIntervalRef.current && !castingRef.current) {
      audio.volume = muteVolumeRef.current ? 0 : volumeRef.current;
    }
    setSleepTimer(next);
  }, []);

  const handleSleepFadeOutChange = useCallback((next: boolean) => {
    setSleepFadeOutState(next);
    setSleepFadeOut(next);
  }, []);

  const albumArtSrc = state.track?.AlbumArt
    ? `file:///${state.track.AlbumArt.replace(/\\/g, '/')}`
    : DEFAULT_AA;

  // ── Always-on-top overlay notification ─────────────────────────────────
  useEffect(() => {
    if (!state.track?.Id) return;
    if (!getOverlayEnabled()) return;
    ipcRenderer.send('now-playing-notify', {
      title: (state.track.Title as string) || '',
      artist: artistNames.join(', '),
      album: (state.track.AlbumTitle as string) || '',
      albumArt: (state.track.AlbumArt as string) || null,
      queueIndex: state.queueIndex,
      queueTotal: state.queue.length,
      status: 'new-track',
    });
    // One overlay per new track; the other fields would re-show it on every queue edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.track?.Id]);

  const scrobbleMeta = useMemo(() => {
    const track = state.track;
    // ICY metadata gives a station a title and artist, which would otherwise pass as a song.
    if (!track?.Id || isLive) return null;
    const artist = artistNames.join(', ');
    const title = (track.Title as string) || '';
    if (!artist || !title) return null;
    // `artist` is the joined display string, a fallback only; the main process
    // resolves the real per-artist rows from `trackId`.
    return {
      trackId: track.Id as number,
      artist,
      track: title,
      album: track.AlbumTitle || undefined,
    };
    // Keyed on the id: a new object on every row refresh would resend now-playing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.track?.Id, artistNames, isLive]);
  const scrobbleMetaRef = useRef(scrobbleMeta);
  scrobbleMetaRef.current = scrobbleMeta;
  const historyMetaRef = useRef({ title: '', artist: '', album: '' });
  historyMetaRef.current = {
    title: String(state.track?.Title ?? ''),
    artist: artistNames.join(', '),
    album: String(state.track?.AlbumTitle ?? ''),
  };

  useEffect(() => {
    // Duration 0 is any live audio, including a radio URL that came in via a playlist rather than the Streams view.
    if (paused || !scrobbleMeta || !duration) return;
    ipcRenderer.send('scrobbler-now-playing', { ...scrobbleMeta, duration });
  }, [scrobbleMeta, paused, duration]);

  // ── Track play count / last-played + OS seek bar, coalesced 1Hz tick ──
  useEffect(() => {
    playedCountedRef.current = false;
    startScrobbleWindow();
  }, [state.track?.Id, startScrobbleWindow]);

  useEffect(() => {
    const trackId = state.track?.Id;
    if (paused || !trackId || !trackUri || !duration || duration <= 0) return;
    const src = toMediaSrc(trackUri);

    // Off for the tick that runs when the effect starts: no time has been heard yet.
    const tick = (counts = true) => {
      const audio = audioRef.current;
      if (!audio) return;
      const pos = audio.currentTime;
      window.dispatchEvent(
        new CustomEvent(PLAYBACK_TICK_EVENT, { detail: { position: pos, duration } })
      );

      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.setPositionState({
            duration,
            playbackRate: audio.playbackRate || 1,
            position: pos,
          });
        } catch {
          /* noop */
        }
      }

      // The new src lands a render after the track changes, so on a skip the element
      // still holds the old song, whose position would count toward the new one.
      if (audio.getAttribute('src') !== src) return;

      // By the clock: hidden in the tray, this tick runs late.
      if (Date.now() - positionSavedAtRef.current >= 5000) savePosition();

      const listen = listenRef.current;
      // The element's length, not `duration`, which keeps the last song's until metadata loads.
      // Songs of 30 s or less never reach the scrobble point, so History leaves them out.
      if (!listen.entry && !listen.hidden && audio.duration > 30) {
        listen.entry = {
          trackId: typeof trackId === 'number' ? trackId : null,
          ...historyMetaRef.current,
          duration: audio.duration,
          startedAt: Date.now(),
        };
      }
      if (counts) listen.heard++;

      if (!playedCountedRef.current && !listen.hidden && pastPlayCountPoint(pos, duration)) {
        playedCountedRef.current = true;
        ipcRenderer.send('track-played', { trackId });
        notePlayed(trackId);
      }

      if (!scrobbledRef.current && pastScrobblePoint(pos, duration)) {
        scrobbledRef.current = true;
        if (listen.entry) ipcRenderer.send('history-add', { ...listen.entry, skipped: false });
        const meta = scrobbleMetaRef.current;
        if (meta && !listen.hidden) {
          ipcRenderer.send('scrobbler-scrobble', {
            ...meta,
            duration,
            timestamp: trackStartedAtRef.current,
          });
        }
      }
    };

    tick(false);
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [paused, duration, state.track?.Id, trackUri, savePosition]);

  // ── Play/Pause overlay notify ──────────────────────────────────────────
  const prevPausedRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!state.track?.Id) return;
    if (prevPausedRef.current === null) {
      prevPausedRef.current = paused;
      return;
    }
    if (prevPausedRef.current === paused) return;
    prevPausedRef.current = paused;
    if (!getOverlayEnabled()) return;
    ipcRenderer.send('now-playing-notify', {
      title: (state.track.Title as string) || '',
      artist: artistNames.join(', '),
      album: (state.track.AlbumTitle as string) || '',
      albumArt: (state.track.AlbumArt as string) || null,
      queueIndex: state.queueIndex,
      queueTotal: state.queue.length,
      status: paused ? 'paused' : 'playing',
    });
    // Fires on the play/pause toggle only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  // --- Media Session API ---
  // Title/artist/album are set synchronously so SMTC shows them the moment
  // the track changes; album art is fetched off the critical path and
  // patched in once it's ready (guarded so a slow load for a previous
  // track can't overwrite the current one).
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const track = state.track;
    if (!track) {
      try {
        navigator.mediaSession.metadata = null;
      } catch {
        /* noop */
      }
      return;
    }

    const baseMeta = {
      title: (track.Title as string) || 'Unknown Title',
      artist: artistNames.length ? artistNames.join(', ') : 'Unknown Artist',
      album: (track.AlbumTitle as string) || 'Unknown Album',
    };
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ ...baseMeta, artwork: [] });
    } catch {
      /* noop */
    }

    if (!track.AlbumArt) return;

    const reqId = ++metadataReqRef.current;
    let cancelled = false;
    void (async () => {
      try {
        const src = await artworkDataUrl(track.AlbumArt as string);
        if (cancelled || metadataReqRef.current !== reqId) return;
        navigator.mediaSession.metadata = new MediaMetadata({
          ...baseMeta,
          artwork: [{ src }],
        });
      } catch {
        /* artwork stays empty */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [state.track, artistNames]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = paused ? 'paused' : 'playing';
  }, [paused]);

  // Every Previous goes through here: the button, media keys, taskbar, tray and menus.
  const goPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !previousRestarts(audio.currentTime, isLiveRef.current)) {
      dispatch({ type: 'PREV_TRACK' });
      return;
    }
    audio.currentTime = 0;
    if (castingRef.current) ipcRenderer.send('cast-control', { action: 'seek', value: 0 });
    // A fresh listen, as repeat-one starts one, so playing it through counts again.
    playedCountedRef.current = false;
    startScrobbleWindow();
  }, [dispatch, startScrobbleWindow]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    navigator.mediaSession.setActionHandler('play', () => setPaused(false));
    navigator.mediaSession.setActionHandler('pause', () => setPaused(true));
    navigator.mediaSession.setActionHandler('stop', () => setPaused(true));
    navigator.mediaSession.setActionHandler('nexttrack', () => dispatch({ type: 'NEXT_TRACK' }));
    navigator.mediaSession.setActionHandler('previoustrack', goPrevious);
    const applySeek = (target: number) => {
      if (audioRef.current) audioRef.current.currentTime = target;
      if (castingRef.current) ipcRenderer.send('cast-control', { action: 'seek', value: target });
    };
    navigator.mediaSession.setActionHandler('seekto', details => {
      if (details.seekTime !== undefined) applySeek(details.seekTime);
    });
    navigator.mediaSession.setActionHandler('seekforward', details => {
      const skipTime = details.seekOffset || 10;
      if (audioRef.current) applySeek(Math.min(duration, audioRef.current.currentTime + skipTime));
    });
    navigator.mediaSession.setActionHandler('seekbackward', details => {
      const skipTime = details.seekOffset || 10;
      if (audioRef.current) applySeek(Math.max(0, audioRef.current.currentTime - skipTime));
    });

    return () => {
      (
        [
          'play',
          'pause',
          'stop',
          'nexttrack',
          'previoustrack',
          'seekto',
          'seekforward',
          'seekbackward',
        ] as MediaSessionAction[]
      ).forEach(action => {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          /* noop */
        }
      });
    };
  }, [dispatch, duration, goPrevious]);
  // --- End Media Session API ---

  // ── Discord Rich Presence sync ───────────────────────────────────────
  useEffect(() => {
    ipcRenderer.send('discord-set-enabled', { enabled: discordEnabled });
    // Startup sync only; handleDiscordToggle sends every later change itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendDiscordUpdate = useCallback(
    (pos: number) => {
      if (!discordEnabled) return;
      if (!state.track?.Id) {
        ipcRenderer.send('discord-clear');
        return;
      }
      const rate = audioRef.current?.playbackRate || 1;
      ipcRenderer.send('discord-update', {
        title: (state.track.Title as string) || 'Unknown Track',
        artist: (state.track.ArtistName as string) || '',
        album: (state.track.AlbumTitle as string) || '',
        isPlaying: !paused,
        position: pos / rate,
        duration: duration / rate,
      });
    },
    [discordEnabled, state.track, paused, duration]
  );

  // Ref-stable callback for memoized children that need to call sendDiscordUpdate
  const sendDiscordUpdateRef = useRef(sendDiscordUpdate);
  sendDiscordUpdateRef.current = sendDiscordUpdate;
  const handleSeekCommit = useCallback((pos: number) => {
    if (castingRef.current) ipcRenderer.send('cast-control', { action: 'seek', value: pos });
    sendDiscordUpdateRef.current(pos);
  }, []);

  useEffect(() => {
    sendDiscordUpdate(audioRef.current?.currentTime ?? 0);
    // Title is a dep because a stream keeps one track id across songs. sendDiscordUpdate
    // isn't: it's rebuilt with every track object and would resend presence on row refreshes.
    // Private mode is, so presence comes back when it's turned off.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.track?.Id, state.track?.Title, paused, discordEnabled, duration, privateMode]);
  // ── End Discord Rich Presence sync ──────────────────────────────────

  // Set while a hand or the needle is on the record: the element is silent and
  // the scratch engine makes the sound. `paused` is left alone; the record is
  // held, not stopped, so the tone switch and the tick keep reporting play.
  const scratchRef = useRef<{ wasPlaying: boolean } | null>(null);
  useEffect(() => {
    const onToggle = () => setPaused(prev => !prev);
    const onVolume = (e: Event) => handleVolumeChange(e, (e as CustomEvent<number>).detail);
    const onScratch = (e: Event) => {
      const d = (e as CustomEvent<ScratchDetail>).detail;
      if (d.phase === 'prime') {
        if (!castingRef.current) scratch.prime(d.uri ?? null);
        return;
      }
      const audio = audioRef.current;
      if (!audio || !duration || castingRef.current) return;
      const held = scratchRef.current;
      switch (d.phase) {
        case 'hold':
          scratchRef.current = { wasPlaying: !audio.paused };
          audio.pause();
          scratch.hold(audio.currentTime, muteVolumeRef.current ? 0 : volumeRef.current);
          break;
        case 'move':
          if (held) scratch.move(d.seconds ?? 0, d.rate ?? 0, duration);
          break;
        case 'scrub': {
          const t = (d.fraction ?? 0) * duration;
          if (held?.wasPlaying) scratch.scrub(t);
          else scratch.place(t);
          break;
        }
        case 'release': {
          if (d.fraction != null) scratch.place(d.fraction * duration);
          const t = scratch.release();
          if (!held) return;
          audio.currentTime = t;
          // Set down or lifted clear by hand flips the transport.
          if (d.play != null) setPaused(!d.play);
          else if (held.wasPlaying) audio.play().catch(() => undefined);
          handleSeekCommit(t);
          scratchRef.current = null;
          break;
        }
      }
    };
    window.addEventListener(PLAYBACK_TOGGLE_EVENT, onToggle);
    window.addEventListener(VOLUME_CHANGE_EVENT, onVolume);
    window.addEventListener(PLAYBACK_SCRATCH_EVENT, onScratch);
    return () => {
      window.removeEventListener(PLAYBACK_TOGGLE_EVENT, onToggle);
      window.removeEventListener(VOLUME_CHANGE_EVENT, onVolume);
      window.removeEventListener(PLAYBACK_SCRATCH_EVENT, onScratch);
    };
  }, [handleVolumeChange, handleSeekCommit, duration]);

  // ── Thumbnail toolbar sync ──────────────────────────────────────────
  // The tray's menu and tooltip read the song from this too.
  const trayTitle = state.track?.Title;
  const trayArtist = artistNames.join(', ');
  useEffect(() => {
    ipcRenderer.send('thumbar-update', {
      isPlaying: !paused,
      title: trayTitle,
      artist: trayArtist,
    });
  }, [paused, trayTitle, trayArtist]);

  useEffect(() => {
    const onToggle = () => setPaused(prev => !prev);
    // Sent when Tag Manager's preview starts playing.
    const onPause = () => setPaused(true);
    const onNext = () => dispatch({ type: 'NEXT_TRACK' });

    ipcRenderer.on('thumbar-toggle', onToggle);
    ipcRenderer.on('player-pause', onPause);
    ipcRenderer.on('thumbar-next', onNext);
    ipcRenderer.on('thumbar-prev', goPrevious);
    return () => {
      ipcRenderer.removeListener('thumbar-toggle', onToggle);
      ipcRenderer.removeListener('player-pause', onPause);
      ipcRenderer.removeListener('thumbar-next', onNext);
      ipcRenderer.removeListener('thumbar-prev', goPrevious);
    };
  }, [dispatch, goPrevious]);
  // ── End Thumbnail toolbar sync ───────────────────────────────────────

  const smartAvailable = useSmartShuffleEnabled();
  const smartShuffle = useSmartShuffleChosen() && state.isShuffle;
  const shuffleMode = smartShuffle ? 'smart' : state.isShuffle ? 'on' : 'off';
  const setShuffleMode = useCallback(
    (mode: 'off' | 'on' | 'smart') => {
      if (mode !== 'off') setSmartShuffleChosen(mode === 'smart');
      // Going between plain and smart keeps the queue as it is: only the mode changes.
      if ((mode !== 'off') !== state.isShuffle) {
        dispatch({ type: 'SET_SHUFFLE', payload: mode !== 'off' });
      }
    },
    [dispatch, state.isShuffle]
  );
  const handleShuffle = useCallback(() => {
    const modes = smartAvailable ? (['off', 'on', 'smart'] as const) : (['off', 'on'] as const);
    setShuffleMode(modes[(modes.indexOf(shuffleMode as 'off' | 'on') + 1) % modes.length]);
  }, [smartAvailable, shuffleMode, setShuffleMode]);
  const [shuffleMenuAnchor, setShuffleMenuAnchor] = useState<HTMLElement | null>(null);

  const handleRepeat = useCallback(() => {
    const modes: RepeatMode[] = ['off', 'all', 'one'];
    const currentIndex = modes.indexOf(state.repeatMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    dispatch({ type: 'SET_REPEAT_MODE', payload: nextMode });
  }, [dispatch, state.repeatMode]);

  const mainIconColor = theme.palette.text.primary;

  // ── Long-press skip buttons ───────────────────────────────────────────
  const longPressTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const longPressFiredRef = useRef(false);

  const handlePrevLongPressAction = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, audio.currentTime - 15);
    audio.currentTime = target;
    if (castingRef.current) ipcRenderer.send('cast-control', { action: 'seek', value: target });
  }, []);

  const handleNextLongPressAction = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.min(duration, audio.currentTime + 15);
    audio.currentTime = target;
    if (castingRef.current) ipcRenderer.send('cast-control', { action: 'seek', value: target });
  }, [duration]);

  const clearLongPress = useCallback((callback?: () => void) => {
    if (longPressTimeout.current) {
      clearTimeout(longPressTimeout.current);
      longPressTimeout.current = null;
    }
    if (longPressInterval.current) {
      clearInterval(longPressInterval.current);
      longPressInterval.current = null;
    }
    if (callback) callback();
  }, []);

  const consumeClick = useCallback(
    (clickAction: () => void) => () => {
      const fired = longPressFiredRef.current;
      longPressFiredRef.current = false;
      clearLongPress(fired ? undefined : clickAction);
    },
    [clearLongPress]
  );

  const handleNextPress = useCallback(() => {
    dispatch({ type: 'NEXT_TRACK' });
  }, [dispatch]);

  const startPrevLongPress = useCallback(() => {
    longPressFiredRef.current = true;
    handlePrevLongPressAction();
    longPressInterval.current = setInterval(handlePrevLongPressAction, 500);
  }, [handlePrevLongPressAction]);

  const startNextLongPress = useCallback(() => {
    longPressFiredRef.current = true;
    handleNextLongPressAction();
    longPressInterval.current = setInterval(handleNextLongPressAction, 500);
  }, [handleNextLongPressAction]);

  const prevButtonEvents = React.useMemo(
    () => ({
      onMouseDown: () => {
        longPressFiredRef.current = false;
        longPressTimeout.current = setTimeout(startPrevLongPress, 500);
      },
      onMouseUp: consumeClick(goPrevious),
      onMouseLeave: () => {
        longPressFiredRef.current = false;
        clearLongPress();
      },
      onTouchStart: () => {
        longPressFiredRef.current = false;
        longPressTimeout.current = setTimeout(startPrevLongPress, 500);
      },
      onTouchEnd: consumeClick(goPrevious),
    }),
    [startPrevLongPress, consumeClick, goPrevious, clearLongPress]
  );

  const nextButtonEvents = React.useMemo(
    () => ({
      onMouseDown: () => {
        longPressFiredRef.current = false;
        longPressTimeout.current = setTimeout(startNextLongPress, 500);
      },
      onMouseUp: consumeClick(handleNextPress),
      onMouseLeave: () => {
        longPressFiredRef.current = false;
        clearLongPress();
      },
      onTouchStart: () => {
        longPressFiredRef.current = false;
        longPressTimeout.current = setTimeout(startNextLongPress, 500);
      },
      onTouchEnd: consumeClick(handleNextPress),
    }),
    [startNextLongPress, consumeClick, handleNextPress, clearLongPress]
  );

  // ── Stable handlers for memoized subtrees ─────────────────────────────
  const handleCoverClick = useCallback(() => {
    if (state.track?.AlbumArt) setPreviewOpen(true);
  }, [state.track?.AlbumArt]);

  const handleClosePreview = useCallback(() => setPreviewOpen(false), []);

  // ── Favourite toggle ──────────────────────────────────────────────────────
  // Files played via "Open with" are keyed by path, not by a library row, so
  // there is nothing to favourite.
  const trackId = state.track?.Id;
  // A radio song has no library row; bookmarking it flags its history entry
  // instead, which is also what keeps the entry past its expiry.
  const canFavourite = typeof trackId === 'number' || streamHistory != null;
  const [isFavourite, setIsFavourite] = useState(false);

  useEffect(() => {
    if (streamHistory) {
      setIsFavourite(streamHistory.saved);
      return;
    }
    if (!canFavourite) {
      setIsFavourite(false);
      return;
    }
    // Re-checked on library-updated so removing it from the Favourites screen
    // (or any other window) is reflected here.
    const check = () =>
      ipcRenderer
        .invoke('is-favourite', { trackId })
        .then((v: unknown) => setIsFavourite(!!v))
        .catch(() => undefined);
    check();
    ipcRenderer.on('library-updated', check);
    return () => {
      ipcRenderer.removeListener('library-updated', check);
    };
  }, [trackId, canFavourite, streamHistory]);

  const handleToggleFavourite = useCallback(
    async (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (!canFavourite) return;
      if (streamHistory) {
        const next = !streamHistory.saved;
        await ipcRenderer.invoke('set-stream-track-saved', { id: streamHistory.id, saved: next });
        setStreamHistory({ ...streamHistory, saved: next });
        setIsFavourite(next);
        return;
      }
      const res = (await ipcRenderer.invoke('toggle-favourite', { trackId })) as {
        favourite?: boolean;
      };
      setIsFavourite(!!res?.favourite);
    },
    [trackId, canFavourite, streamHistory]
  );

  const handleTitleClick = useCallback(() => {
    if (!state.queueSource) return;
    navigate(state.queueSource, {
      state: { focusTrackId: state.track?.Id, _ts: Date.now() },
    });
  }, [navigate, state.queueSource, state.track?.Id]);

  const onQueuePage = location.pathname === '/main_window/queue';
  const handleQueueClick = useCallback(() => {
    if (onQueuePage) navigate(-1);
    else navigate('/main_window/queue');
  }, [navigate, onQueuePage]);

  const handleAlbumClick = useCallback(() => {
    const navPath =
      state.track?.AlbumId != null ? `/main_window/albums/${state.track.AlbumId}` : null;
    if (navPath) navigate(navPath);
  }, [navigate, state.track?.AlbumId]);

  const handleOpenSongInfo = useCallback(() => setSongInfoOpen(true), []);
  const handleOpenTagEditor = useCallback(() => {
    if (!state.track?.Id || !songPath) return;
    setEditTrack([{ Id: state.track.Id, Uri: songPath, Title: state.track.Title }]);
  }, [state.track?.Id, state.track?.Title, songPath]);
  const handleCloseSongInfo = useCallback(() => setSongInfoOpen(false), []);

  const [menuAnchorEl, setMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const menuOpen = Boolean(menuAnchorEl) || Boolean(menuPosition);
  const [deviceMenuAnchorEl, setDeviceMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [copyMenuAnchorEl, setCopyMenuAnchorEl] = useState<HTMLElement | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleOpenMenuButton = useCallback((e: React.MouseEvent<HTMLElement>) => {
    setMenuPosition(null);
    setMenuAnchorEl(e.currentTarget);
  }, []);
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    // Portaled children (the menu itself) bubble here through React; ignore them.
    if (!e.currentTarget.contains(e.target as Node)) return;
    e.preventDefault();
    setMenuAnchorEl(null);
    setMenuPosition({ top: e.clientY, left: e.clientX });
  }, []);
  const handleCloseMenu = useCallback(() => {
    setMenuAnchorEl(null);
    setMenuPosition(null);
    setDeviceMenuAnchorEl(null);
    setCastMenuAnchorEl(null);
    setCopyMenuAnchorEl(null);
  }, []);
  const runMenuAction = useCallback(
    (action: () => void) => () => {
      handleCloseMenu();
      action();
    },
    [handleCloseMenu]
  );
  const handleOpenDeviceMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>) => setDeviceMenuAnchorEl(e.currentTarget),
    []
  );

  const handleHidePlayBar = useCallback(
    () => dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: false }),
    [dispatch]
  );
  const togglePlay = useCallback(() => setPaused(prev => !prev), []);

  // ── Keyboard ───────────────────────────────────────────────────────────────
  const seekTo = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || isLiveRef.current || !(duration > 0)) return;
      const t = Math.max(0, Math.min(duration, seconds));
      audio.currentTime = t;
      handleSeekCommit(t);
    },
    [duration, handleSeekCommit]
  );
  const hasTrack = !!state.track;
  const queueLength = state.queue.length;
  const playerBarVisible = state.isPlayerBarVisible;
  const shortcuts = useMemo<KeyboardShortcut[]>(() => {
    if (!hasTrack) return [];
    const seekBy = (seconds: number) => seekTo((audioRef.current?.currentTime ?? 0) + seconds);
    const keys: KeyboardShortcut[] = [
      { key: ' ', action: togglePlay },
      { key: 'ArrowRight', ctrl: true, action: () => dispatch({ type: 'NEXT_TRACK' }) },
      { key: 'ArrowLeft', ctrl: true, action: goPrevious },
      { key: 'ArrowRight', shift: true, action: () => seekBy(5) },
      { key: 'ArrowLeft', shift: true, action: () => seekBy(-5) },
      { key: 'ArrowUp', ctrl: true, action: () => stepVolume(5) },
      { key: 'ArrowDown', ctrl: true, action: () => stepVolume(-5) },
      { key: 'm', action: handleMuteClick },
      { key: 'f', action: () => void handleToggleFavourite() },
      {
        key: 'q',
        action: () => {
          if (queueLength > 0) handleQueueClick();
        },
      },
      ...Array.from({ length: 10 }, (_, n) => ({
        key: String(n),
        action: () => seekTo((duration * n) / 10),
      })),
    ];
    if (!isLive) {
      keys.push(
        { key: 's', action: handleShuffle },
        { key: 'r', action: handleRepeat },
        {
          key: 'l',
          action: () => {
            // The panel lives in the bar, so it would open out of sight.
            if (!playerBarVisible) dispatch({ type: 'SET_PLAYER_BAR_VISIBLE', payload: true });
            handleLyricsToggle();
          },
        }
      );
    }
    return keys.map(k => ({ ...k, yieldToFocus: true }));
  }, [
    hasTrack,
    isLive,
    duration,
    queueLength,
    playerBarVisible,
    dispatch,
    seekTo,
    togglePlay,
    goPrevious,
    stepVolume,
    handleMuteClick,
    handleToggleFavourite,
    handleQueueClick,
    handleShuffle,
    handleRepeat,
    handleLyricsToggle,
  ]);
  useKeyboardShortcuts(shortcuts);

  // ── Cast orchestration ─────────────────────────────────────────────────────
  // The device reports position ~1×/sec; these anchor a wall-clock interpolation
  // so the scrubber stays smooth between reports.
  const castPosRef = useRef(0);
  const castWallRef = useRef(0);
  const castPlayingRef = useRef(false);
  const anchorCastClock = useCallback((pos: number, playing: boolean) => {
    castPosRef.current = pos;
    castWallRef.current = Date.now();
    castPlayingRef.current = playing;
  }, []);

  // Latest-state closures so the once-subscribed IPC listeners never go stale.
  const sendCastLoadRef = useRef<(_autoplay: boolean, _startTime: number) => void>(() => undefined);
  sendCastLoadRef.current = (autoplay: boolean, startTime: number) => {
    const track = state.track;
    if (!track?.Uri) return;
    const next = state.queue[state.queueIndex + 1];
    const ext = String(track.Uri).split('.').pop()?.toUpperCase() ?? '';
    const payload: CastLoadPayload = {
      filePath: track.Uri,
      title: (track.Title as string) || 'Unknown Title',
      artist: artistNames.join(', ') || 'Unknown Artist',
      album: (track.AlbumTitle as string) || '',
      artPath: track.AlbumArt || null,
      currentTime: startTime,
      autoplay,
      customData: {
        nextTitle: next?.Title ?? null,
        queueIndex: state.queueIndex + 1,
        queueTotal: state.queue.length,
        formatText: ext,
      },
    };
    ipcRenderer.send('cast-load', payload);
    // Anchor now, or the bar sits at the previous track's position until the
    // first status arrives.
    anchorCastClock(startTime, autoplay);
  };

  // Mirrors the local onended queue logic, but drives the device.
  const castAdvanceRef = useRef<() => void>(() => undefined);
  castAdvanceRef.current = () => {
    if (!state.queue || state.queue.length === 0) return;
    if (stopsAtEnd(sleepTimerRef.current, isLastInQueueRef.current)) {
      sleepStopAtEnd();
      return;
    }
    if (state.repeatMode === 'one') {
      ipcRenderer.send('cast-control', { action: 'seek', value: 0 });
      ipcRenderer.send('cast-control', { action: 'play' });
    } else if (state.queueIndex < state.queue.length - 1 || state.repeatMode === 'all') {
      dispatch({ type: 'NEXT_TRACK' });
    } else {
      setPaused(true);
    }
  };

  const resumeLocalPlayback = useCallback(() => {
    setIsCasting(false);
    setCastDeviceId(null);
    setCastDeviceName(null);
    const localVol = getVolumeLevel();
    setVolume(localVol);
    if (localVol === 0) {
      setMuteVolume(true);
    } else {
      setMuteVolume(false);
      setLastVolume(localVol);
    }
    const audio = audioRef.current;
    if (audio) {
      const muted = localVol === 0;
      audio.muted = muted || surroundRef.current;
      audio.volume = muted ? 0 : volumeGain(localVol);
      // Resume locally from wherever the device left the shared clock.
      if (!pausedRef.current) audio.play().catch(() => undefined);
    }
  }, []);

  const handleSelectCastDevice = useCallback((device: CastDevice) => {
    setCastDeviceId(device.id);
    setCastDeviceName(device.name);
    ipcRenderer.send('cast-connect', { deviceId: device.id });
  }, []);

  const handleStopCasting = useCallback(() => {
    ipcRenderer.send('cast-disconnect');
    resumeLocalPlayback();
  }, [resumeLocalPlayback]);

  useEffect(() => {
    dispatch({ type: 'SET_CASTING', payload: { isCasting, deviceName: castDeviceName } });
  }, [isCasting, castDeviceName, dispatch]);

  useEffect(() => {
    const handler = () => handleStopCasting();
    window.addEventListener(CAST_STOP_EVENT, handler);
    return () => window.removeEventListener(CAST_STOP_EVENT, handler);
  }, [handleStopCasting]);

  const handleOpenCastMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>) => setCastMenuAnchorEl(e.currentTarget),
    []
  );

  // Subscribe once; the handlers read fresh state through the refs above.
  useEffect(() => {
    const onConnected = () => {
      const audio = audioRef.current;
      // Hand off at the local position, then keep the element muted as the UI clock.
      const startAt = audio?.currentTime ?? 0;
      if (audio) {
        audio.pause();
        audio.muted = true;
        audio.volume = 0;
      }
      stopOutgoing();
      setIsCasting(true);
      // The volume-to-device effect pushes this once isCasting flips on.
      const castVol = castDeviceIdRef.current ? getCastVolumeLevel(castDeviceIdRef.current) : 10;
      setVolume(castVol);
      if (castVol === 0) {
        setMuteVolume(true);
      } else {
        setMuteVolume(false);
        setLastVolume(castVol);
      }
      sendCastLoadRef.current(!pausedRef.current, startAt);
    };
    const onStatus = (_e: unknown, s: CastStatus) => {
      if (s.duration && Number.isFinite(s.duration)) setDuration(s.duration);
      if (Number.isFinite(s.currentTime)) {
        anchorCastClock(s.currentTime, s.playerState === 'PLAYING');
      } else {
        castPlayingRef.current = s.playerState === 'PLAYING';
        castWallRef.current = Date.now();
      }
    };
    const onEnded = () => castAdvanceRef.current();
    const onError = (_e: unknown, payload: { message: string }) => {
      // cast-error also carries the non-fatal "falling back to the default
      // receiver" notice, so don't clear the pending device here; the indicator
      // would lose its name.
      console.warn('[cast]', payload?.message);
    };
    ipcRenderer.on('cast-connected', onConnected);
    ipcRenderer.on('cast-status', onStatus);
    ipcRenderer.on('cast-ended', onEnded);
    ipcRenderer.on('cast-error', onError);
    return () => {
      ipcRenderer.removeListener('cast-connected', onConnected);
      ipcRenderer.removeListener('cast-status', onStatus);
      ipcRenderer.removeListener('cast-ended', onEnded);
      ipcRenderer.removeListener('cast-error', onError);
    };
  }, [anchorCastClock, stopOutgoing]);

  // Track changes start at 0; connect-time resume is handled in onConnected.
  useEffect(() => {
    if (castingRef.current) sendCastLoadRef.current(!pausedRef.current, 0);
  }, [state.track?.Id]);

  // Writing to the muted element is what makes PlaybackProgress repaint; it
  // listens on timeupdate.
  useEffect(() => {
    if (!isCasting) return;
    const id = setInterval(() => {
      const audio = audioRef.current;
      if (!audio) return;
      let pos = castPosRef.current;
      if (castPlayingRef.current) pos += (Date.now() - castWallRef.current) / 1000;
      if (duration > 0) pos = Math.min(pos, duration);
      audio.currentTime = pos;
    }, 250);
    return () => clearInterval(id);
  }, [isCasting, duration]);

  useEffect(() => {
    if (isCasting) {
      ipcRenderer.send('cast-control', {
        action: 'setVolume',
        value: muteVolume ? 0 : volume / 100,
      });
    }
  }, [volume, muteVolume, isCasting]);

  if (!state?.track) return null;

  const trackTitle = (state.track.Title as string) || '';
  const trackArtist = (state.track.ArtistName as string) || '';
  const trackAlbum = (state.track.AlbumTitle as string) || 'Unknown Album';
  const navigable = !!state.queueSource;

  return (
    <PlayBarRoot isPhone={isPhone}>
      <PlayerCard
        container
        isPhone={isPhone}
        elevation={3}
        component={Card}
        onContextMenu={handleContextMenu}
      >
        <LyricsCollapse in={isLyricsExpanded} mountOnEnter unmountOnExit>
          <LyricsPanel
            audioRef={audioRef}
            trackId={state.track.Id}
            deckSwaps={deckSwaps}
            lyrics={lyrics}
          />
        </LyricsCollapse>

        <Grid xs={12} md={5} lg={6}>
          <TrackInfoRow>
            <CoverImageInteractive hasArt={!!state.track.AlbumArt} onClick={handleCoverClick}>
              <Image src={albumArtSrc} className="no-select no-drag" showLoading fit="contain" />
              {canFavourite && (
                <FavouriteButton
                  size="medium"
                  isFavourite={isFavourite}
                  onClick={handleToggleFavourite}
                  // The red heart stays reserved for library favourites.
                  sx={streamHistory && isFavourite ? { color: 'primary.main' } : undefined}
                  aria-label={
                    streamHistory
                      ? isFavourite
                        ? 'remove bookmark'
                        : 'bookmark this song'
                      : isFavourite
                        ? 'remove from favourites'
                        : 'add to favourites'
                  }
                  title={
                    streamHistory
                      ? isFavourite
                        ? 'Remove bookmark'
                        : 'Bookmark this song'
                      : isFavourite
                        ? 'Remove from Favourites'
                        : 'Add to Favourites'
                  }
                >
                  <Icon
                    icon={
                      streamHistory
                        ? isFavourite
                          ? bookmark24Filled
                          : bookmark24Regular
                        : isFavourite
                          ? heart24Filled
                          : heart24Regular
                    }
                    width={25}
                  />
                </FavouriteButton>
              )}
            </CoverImageInteractive>
            <ImagePreviewDialog
              open={previewOpen}
              onClose={handleClosePreview}
              imageSrc={state.track.AlbumArt ? albumArtSrc : null}
              imageAlt={trackTitle}
            />
            <TrackTextWrap>
              {state.queue.length > 0 && (
                <QueueCounter
                  active={onQueuePage}
                  onClick={handleQueueClick}
                  aria-label={onQueuePage ? 'close queue' : 'open queue'}
                  title={onQueuePage ? 'Close queue' : 'Open queue'}
                  className="no-select no-drag"
                >
                  <Icon icon={queue24Regular} width={14} />
                  {state.queueIndex + 1} / {state.queue.length}
                </QueueCounter>
              )}
              <Marquee text={trackTitle}>
                <TitleText
                  variant="h6"
                  navigable={navigable}
                  title={navigable ? `${trackTitle} — click to reveal in source` : trackTitle}
                  className="no-select no-drag"
                  onClick={handleTitleClick}
                >
                  <b>{trackTitle}</b>
                </TitleText>
              </Marquee>
              <Marquee text={trackArtist}>
                <ArtistsText
                  variant="body1"
                  color="text.secondary"
                  fontWeight={500}
                  lineHeight={1}
                  title={trackArtist}
                  className="no-select no-drag"
                >
                  {artistNames.length > 0
                    ? artistNames.map((name, index) => (
                        <React.Fragment key={`${name}-${index}`}>
                          <ArtistName component="span" onClick={() => handleArtistClick(name)}>
                            {name}
                          </ArtistName>
                          {index < artistNames.length - 1 && <Box component="span">•</Box>}
                        </React.Fragment>
                      ))
                    : 'Unknown Artist'}
                </ArtistsText>
              </Marquee>
              <Marquee text={trackAlbum}>
                <AlbumText
                  className="no-select no-drag"
                  fontWeight={400}
                  onClick={handleAlbumClick}
                  title={trackAlbum}
                >
                  {trackAlbum}
                </AlbumText>
              </Marquee>
            </TrackTextWrap>
          </TrackInfoRow>
        </Grid>

        <Grid justifyContent="center" alignContent="center" xs={12} md={5}>
          <ProgressColumn isPhone={isPhone}>
            <PlaybackProgress
              audioRef={audioRef}
              duration={duration}
              trackId={state.track.Id}
              deckSwaps={deckSwaps}
              isLive={isLive}
              isRemote={isRemote}
              paused={paused}
              onSeekCommit={handleSeekCommit}
            />
            <TransportRow>
              <ControlButton
                component={motion.div}
                whileTap={{ scale: 0.9 }}
                aria-label="previous song"
                {...prevButtonEvents}
              >
                <TransportIcon kind="prev" color={mainIconColor} />
              </ControlButton>
              <ControlButton
                component={motion.div}
                whileTap={{ scale: 0.9 }}
                aria-label={paused ? 'play' : 'pause'}
                onClick={togglePlay}
              >
                <TransportIcon kind={paused ? 'play' : 'pause'} color={mainIconColor} />
              </ControlButton>
              <ControlButton
                component={motion.div}
                whileTap={{ scale: 0.9 }}
                aria-label="next song"
                {...nextButtonEvents}
              >
                <TransportIcon kind="next" color={mainIconColor} />
              </ControlButton>
            </TransportRow>
            <VolumeStack spacing={2} direction="row" alignItems="center" isPhone={isPhone}>
              <IconButton
                size="small"
                onClick={handleMuteClick}
                aria-label={volume === 0 || muteVolume ? 'unmute' : 'mute'}
              >
                <VolumeIcon level={volume} muted={muteVolume} />
              </IconButton>
              <VolumeSlider
                onWheel={handleVolumeWheel}
                aria-label="Volume"
                value={muteVolume ? 0 : volume}
                min={0}
                max={100}
                onChange={handleVolumeChange}
              />
              <VolumeLabel className="no-select no-drag">{`${volume}%`}</VolumeLabel>
              {/* Surround (beta) */}
              {surround.on && (
                <IconButton
                  size="small"
                  title="Ambion mixer"
                  onClick={() => surround.setMixerOpen(true)}
                >
                  <Icon icon={speakerSettings24Regular} width={20} />
                </IconButton>
              )}
            </VolumeStack>
          </ProgressColumn>
        </Grid>

        <SideButtonsColumn
          xs={12}
          md={2}
          lg={1}
          alignContent="center"
          justifyContent="center"
          pr={0.5}
        >
          <SideButtonsRow container>
            <Grid xs={6}>
              <FadedIconButton
                onClick={handleShuffle}
                onContextMenu={e => {
                  e.preventDefault();
                  // Keeps the play bar's own context menu from opening under this one.
                  e.stopPropagation();
                  setShuffleMenuAnchor(e.currentTarget);
                }}
                disabled={isLive}
                active={state.isShuffle && !isLive}
                title={
                  isLive
                    ? 'Shuffle unavailable on a stream'
                    : smartShuffle
                      ? 'Smart Shuffle: On'
                      : `Shuffle: ${state.isShuffle ? 'On' : 'Off'}`
                }
                aria-label={smartShuffle ? 'smart shuffle' : 'shuffle'}
                aria-haspopup="menu"
              >
                <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                  {state.isShuffle ? (
                    <Icon icon={shuffle24Filled} width={22} />
                  ) : (
                    <Icon icon={shuffleInactive24Filled} width={22} />
                  )}
                  {smartShuffle && (
                    <Box
                      component="span"
                      sx={{
                        position: 'absolute',
                        top: -5,
                        right: -6,
                        display: 'inline-flex',
                        color: 'primary.main',
                      }}
                    >
                      <Icon icon={sparkle16Filled} width={12} />
                    </Box>
                  )}
                </Box>
              </FadedIconButton>
              <Menu
                anchorEl={shuffleMenuAnchor}
                open={!!shuffleMenuAnchor}
                onClose={() => setShuffleMenuAnchor(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
              >
                {(
                  [
                    ['smart', 'Smart Shuffle', sparkle16Filled],
                    ['on', 'Shuffle', shuffle24Filled],
                    ['off', 'Shuffle off', shuffleInactive24Filled],
                  ] as const
                ).map(([mode, label, icon]) => (
                  <MenuItem
                    key={mode}
                    selected={shuffleMode === mode}
                    disabled={mode === 'smart' && !smartAvailable}
                    onClick={() => {
                      setShuffleMode(mode);
                      setShuffleMenuAnchor(null);
                    }}
                    sx={{ minHeight: 44 }}
                  >
                    <ListItemIcon>
                      <Icon icon={icon} width={20} />
                    </ListItemIcon>
                    <ListItemText
                      secondary={
                        mode === 'smart' && !smartAvailable
                          ? 'Turn on in Settings, under Smart Recommendations'
                          : undefined
                      }
                    >
                      {label}
                    </ListItemText>
                  </MenuItem>
                ))}
              </Menu>
            </Grid>
            <Grid xs={6}>
              <FadedIconButton
                onClick={handleRepeat}
                disabled={isLive}
                active={state.repeatMode !== 'off' && !isLive}
                title={
                  isLive
                    ? 'Repeat unavailable on a stream'
                    : state.repeatMode === 'off'
                      ? 'Repeat: Off'
                      : state.repeatMode === 'all'
                        ? 'Repeat: All'
                        : 'Repeat: One'
                }
                aria-label="repeat"
              >
                {state.repeatMode === 'off' ? (
                  <Icon icon={repeatOff24Filled} width={22} />
                ) : state.repeatMode === 'all' ? (
                  <Icon icon={repeatAll24Filled} width={22} />
                ) : (
                  <Icon icon={repeatOne24Filled} width={22} />
                )}
              </FadedIconButton>
            </Grid>
          </SideButtonsRow>
          <SideButtonsRow container>
            <Grid xs={6}>
              <DiscordIconButton
                onClick={handleDiscordToggle}
                aria-label="discord presence"
                title={discordEnabled ? 'Discord Presence: On' : 'Discord Presence: Off'}
                enabled={discordEnabled && !privateMode}
                disabled={privateMode}
              >
                <DiscordIcon viewBox="0 0 24 24" className="icon-themed" width={22} height={22} />
              </DiscordIconButton>
            </Grid>
            <Grid xs={6}>
              <FadedIconButton
                onClick={handleLyricsToggle}
                aria-label="lyrics"
                // Open with no lyrics too: that's where LRCLIB is offered and asked.
                disabled={isLive}
                active={hasLyrics}
                title={isLyricsExpanded ? 'Close Lyrics' : 'Show Lyrics'}
              >
                {isLyricsExpanded ? (
                  <LyricNoteActiveIcon
                    viewBox="0 0 16 17"
                    className="icon-themed"
                    width={22}
                    height={22}
                  />
                ) : (
                  <LyricNoteIcon
                    viewBox="0 0 16 17"
                    className="icon-themed"
                    width={22}
                    height={22}
                  />
                )}
              </FadedIconButton>
            </Grid>
          </SideButtonsRow>
          <SideButtonsRow container>
            <Grid xs={6}>
              <IconButton
                onClick={handleOpenMenuButton}
                aria-label="track menu"
                title="More"
                disabled={!state.track}
              >
                <Icon
                  icon={menuOpen ? moreHorizontal24Filled : moreHorizontal24Regular}
                  width={22}
                />
              </IconButton>
            </Grid>
            <Grid xs={6}>
              <IconButton
                onClick={handleHidePlayBar}
                aria-label="hide player bar"
                title="Hide player bar"
              >
                <Icon icon={arrowCircleDown24Filled} width={22} />
              </IconButton>
            </Grid>
          </SideButtonsRow>
        </SideButtonsColumn>
      </PlayerCard>
      <SongInfoDialog
        open={songInfoOpen}
        onClose={handleCloseSongInfo}
        track={state.track}
        songPath={songPath}
      />
      {editTrack && (
        <TagEditorDialog open onClose={() => setEditTrack(null)} mode="track" tracks={editTrack} />
      )}
      <Menu
        open={menuOpen}
        onClose={handleCloseMenu}
        anchorReference={menuPosition ? 'anchorPosition' : 'anchorEl'}
        anchorEl={menuAnchorEl}
        anchorPosition={menuPosition ?? undefined}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <MenuItem onClick={runMenuAction(handleQueueClick)}>
          <ListItemIcon>
            <Icon icon={queue24Regular} width={20} />
          </ListItemIcon>
          <ListItemText>{onQueuePage ? 'Close queue' : 'Queue'}</ListItemText>
        </MenuItem>
        <MenuItem onClick={runMenuAction(handleOpenSongInfo)} disabled={isLive}>
          <ListItemIcon>
            <Icon icon={info24Regular} width={20} />
          </ListItemIcon>
          <ListItemText>Properties</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={runMenuAction(handleOpenTagEditor)}
          disabled={isRemote || !songPath || !isTaggable(songPath)}
        >
          <ListItemIcon>
            <Icon icon={edit24Regular} width={20} />
          </ListItemIcon>
          <ListItemText>Edit tags</ListItemText>
        </MenuItem>
        <MenuItem onClick={e => setCopyMenuAnchorEl(e.currentTarget)}>
          <ListItemIcon>
            <Icon icon={copy24Regular} width={20} />
          </ListItemIcon>
          <ListItemText>Copy info as</ListItemText>
          <Icon icon={chevronRight20Regular} width={18} style={{ marginLeft: 8, opacity: 0.6 }} />
        </MenuItem>
        <MenuItem
          onClick={() => {
            setEqOpen(true);
            handleCloseMenu();
          }}
        >
          <ListItemIcon>
            <Icon icon={options24Regular} width={20} />
          </ListItemIcon>
          <ListItemText>Equalizer</ListItemText>
        </MenuItem>
        {/* Surround (beta) */}
        {surround.on && (
          <MenuItem
            onClick={() => {
              surround.setMixerOpen(true);
              handleCloseMenu();
            }}
          >
            <ListItemIcon>
              <Icon icon={speakerSettings24Regular} width={20} />
            </ListItemIcon>
            <ListItemText>Ambion mixer</ListItemText>
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setTempoOpen(true);
            handleCloseMenu();
          }}
          disabled={isLive || isCasting}
        >
          <ListItemIcon>
            <Icon icon={topSpeed24Regular} width={20} />
          </ListItemIcon>
          <ListItemText secondary={tempo !== 1 ? `${tempo}×` : undefined}>Tempo</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            setSleepDialogOpen(true);
            handleCloseMenu();
          }}
        >
          <ListItemIcon>
            <Icon icon={weatherMoon24Regular} width={20} />
          </ListItemIcon>
          <ListItemText
            secondary={sleepTimer ? sleepLabel(sleepTimer, Date.now(), sleepAction) : undefined}
          >
            Sleep timer
          </ListItemText>
        </MenuItem>
        <MenuItem onClick={runMenuAction(() => setPrivateMode(!privateMode))}>
          <ListItemIcon>
            <Icon icon={incognito24Regular} width={20} />
          </ListItemIcon>
          <ListItemText secondary={privateMode ? 'On' : undefined}>Private mode</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleOpenDeviceMenu} disabled={isCasting}>
          <ListItemIcon>
            <Icon icon={speaker224Regular} width={20} />
          </ListItemIcon>
          <ListItemText>Audio output</ListItemText>
          <Icon icon={chevronRight20Regular} width={18} style={{ marginLeft: 8, opacity: 0.6 }} />
        </MenuItem>
        <MenuItem onClick={handleOpenCastMenu}>
          <ListItemIcon>
            <Icon icon={cast24Regular} width={20} />
          </ListItemIcon>
          <ListItemText>
            {isCasting && castDeviceName ? `Casting to ${castDeviceName}` : 'Cast to device'}
          </ListItemText>
          <Icon icon={chevronRight20Regular} width={18} style={{ marginLeft: 8, opacity: 0.6 }} />
        </MenuItem>
      </Menu>
      <CopyInfoMenu
        track={state.track}
        anchorEl={copyMenuAnchorEl}
        onClose={handleCloseMenu}
        onCopied={setCopiedText}
      />
      {/* The playbar's motion wrapper is transformed, which would pin a fixed Snackbar to it. */}
      <Portal>
        <Snackbar
          open={!!copiedText}
          autoHideDuration={2500}
          onClose={() => setCopiedText(null)}
          anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        >
          <Alert severity="success" variant="filled" onClose={() => setCopiedText(null)}>
            Copied “{copiedText}”
          </Alert>
        </Snackbar>
      </Portal>
      <SleepTimerDialog
        open={sleepDialogOpen}
        onClose={() => setSleepDialogOpen(false)}
        timer={sleepTimer}
        onSelect={handleSleepSelect}
        fadeOut={sleepFadeOut}
        onFadeOutChange={handleSleepFadeOutChange}
        isLive={isLive}
        action={sleepAction}
        onActionChange={setSleepAction}
        force={sleepForce}
        onForceChange={setSleepForce}
        audioRef={audioRef}
        songsLeft={Math.max(0, state.queue.length - state.queueIndex - 1)}
      />
      <PowerCountdownDialog request={powerRequest} onClose={() => setPowerRequest(null)} />
      <AudioOutputMenu
        anchorEl={deviceMenuAnchorEl}
        open={Boolean(deviceMenuAnchorEl)}
        onClose={handleCloseMenu}
      />
      {/* Surround (beta) */}
      <SurroundMixerDialog open={surround.mixerOpen} onClose={() => surround.setMixerOpen(false)} />
      <EqualizerDialog
        open={eqOpen}
        onClose={() => setEqOpen(false)}
        notice={
          isCasting
            ? 'Not supported while casting.'
            : surround.on
              ? 'Not supported on Ambion surround.'
              : undefined
        }
      />
      <TempoDialog open={tempoOpen} onClose={() => setTempoOpen(false)} duration={duration} />
      <CastDeviceMenu
        anchorEl={castMenuAnchorEl}
        open={Boolean(castMenuAnchorEl)}
        onClose={handleCloseMenu}
        onSelect={handleSelectCastDevice}
        onStopCasting={handleStopCasting}
        connectedDeviceId={isCasting ? castDeviceId : null}
      />
      <audio ref={setDeckA} preload="auto" style={AudioElementStyle} />
      <audio ref={setDeckB} preload="auto" style={AudioElementStyle} />
      {/* SMTC keepalive, fed by SILENT_SRC. */}
      <audio
        ref={silentAudioRef}
        src={SILENT_SRC}
        loop
        preload="auto"
        style={AudioElementStyle}
        aria-hidden
      />
    </PlayBarRoot>
  );
}
