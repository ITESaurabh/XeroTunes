import React, { useEffect, useRef, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import { ipcRenderer } from 'electron';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '@iconify/react';
import dismissIcon from '@iconify/icons-fluent/dismiss-24-regular';
import PlaybackProgress from '../../components/PlaybackProgress';
import {
  ControlButton,
  TransportIcon,
  TransportRow,
  VolumeIcon,
  VolumeLabel,
} from '../../components/PlayerControls';
import VolumeSlider from '../../components/VolumeSlider';
import { toMediaSrc } from '../../utils/misc';
import { getAudioOutputDeviceId, getVolumeLevel } from '../../utils/LocStoreUtil';
import { volumeGain } from '../../utils/deckMix';
import { SURROUND_OUTPUT_ID } from '../../../config/surround';
import type { TmFile } from './model';
import { DRILL } from './sx';

interface PreviewBarProps {
  file: TmFile | null;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  onStep: (dir: 1 | -1) => void;
  onClose: () => void;
}

const noop = () => undefined;

/** The main play bar's pieces in one row: transport, seek bar, volume. */
export default function PreviewBar({
  file,
  playing,
  onPlayingChange,
  onStep,
  onClose,
}: PreviewBarProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const [len, setLen] = useState(0);
  const [failed, setFailed] = useState(false);
  // Starts where the main player's slider is; changing it here leaves that one alone.
  const [volume, setVolume] = useState(getVolumeLevel);
  const [muted, setMuted] = useState(false);
  const src = file?.path ?? null;

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    setLen(0);
    setFailed(false);
    if (!src) {
      el.removeAttribute('src');
      el.load();
      return;
    }
    // Same device as the main player. Surround is the main player's own engine,
    // which a second window can't reach, so a preview there plays on the default.
    const device = getAudioOutputDeviceId();
    if (device !== SURROUND_OUTPUT_ID) el.setSinkId(device).catch(() => undefined);
    el.src = toMediaSrc(src);
  }, [src]);

  useEffect(() => {
    const el = audio.current;
    if (!el || !src) return;
    if (playing) el.play().catch(() => undefined);
    else el.pause();
  }, [playing, src]);

  useEffect(() => {
    if (audio.current) audio.current.volume = muted ? 0 : volumeGain(volume);
  }, [volume, muted]);

  const setLevel = (v: number) => {
    setVolume(Math.max(0, Math.min(100, v)));
    setMuted(false);
  };

  const tags = file
    ? [file.cur.title, file.cur.artists?.join(', ')].filter(Boolean).join(' · ')
    : '';

  return (
    <>
      <audio
        ref={audio}
        onPlay={() => ipcRenderer.send('player-pause')}
        onLoadedMetadata={e => setLen(e.currentTarget.duration)}
        onEnded={() => onPlayingChange(false)}
        onError={() => {
          if (!src) return;
          setFailed(true);
          onPlayingChange(false);
        }}
      />
      <AnimatePresence>
        {file && (
          <Box
            key="preview"
            component={motion.div}
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={DRILL}
            sx={{
              flexShrink: 0,
              mx: 1,
              mb: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              px: 1.5,
              py: 1,
              borderRadius: 0.5,
              border: '1px solid',
              borderColor: theme => theme.palette.surfaces.glassBorder,
              bgcolor: theme => theme.palette.surfaces.glass,
              backdropFilter: 'blur(80px)',
              boxShadow: theme => theme.shadows[8],
            }}
          >
            <TransportRow>
              <ControlButton
                component={motion.div}
                whileTap={{ scale: 0.9 }}
                aria-label="Previous file"
                onClick={() => onStep(-1)}
              >
                <TransportIcon kind="prev" />
              </ControlButton>
              <ControlButton
                component={motion.div}
                whileTap={{ scale: 0.9 }}
                aria-label={playing ? 'Pause' : 'Play'}
                title="Play or pause (Space)"
                onClick={() => onPlayingChange(!playing)}
              >
                <TransportIcon kind={playing ? 'pause' : 'play'} />
              </ControlButton>
              <ControlButton
                component={motion.div}
                whileTap={{ scale: 0.9 }}
                aria-label="Next file"
                onClick={() => onStep(1)}
              >
                <TransportIcon kind="next" />
              </ControlButton>
            </TransportRow>
            <Box sx={{ width: 260, minWidth: 0, flexShrink: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                {file.name}
              </Typography>
              <Typography
                variant="caption"
                noWrap
                component="div"
                color={failed ? 'error' : 'text.secondary'}
              >
                {failed ? "This file can't be played." : tags || 'No tags'}
              </Typography>
            </Box>
            <Box sx={{ flex: 1, minWidth: 160 }}>
              <PlaybackProgress
                audioRef={audio}
                duration={len || file.duration}
                trackId={file.key}
                paused={!playing}
                inline
                onSeekCommit={noop}
              />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', width: 220, flexShrink: 0 }}>
              <IconButton
                aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
                onClick={() => setMuted(!muted)}
                sx={{ p: 1.25 }}
              >
                <VolumeIcon level={volume} muted={muted} />
              </IconButton>
              <VolumeSlider
                aria-label="Preview volume"
                value={muted ? 0 : volume}
                onChange={(_e, v) => setLevel(v as number)}
                onWheel={e => setLevel(volume + (e.deltaY < 0 ? 1 : -1))}
                sx={{ flex: 1, ml: 1 }}
              />
              <VolumeLabel>{`${volume}%`}</VolumeLabel>
            </Box>
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ display: { xs: 'none', lg: 'block' } }}
            >
              The main player pauses while you listen.
            </Typography>
            <IconButton aria-label="Stop and close the player" onClick={onClose} sx={{ p: 1.25 }}>
              <Icon icon={dismissIcon} width={24} />
            </IconButton>
          </Box>
        )}
      </AnimatePresence>
    </>
  );
}
