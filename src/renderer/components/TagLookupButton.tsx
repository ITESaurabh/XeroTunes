import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Popover,
  Tooltip,
  Typography,
} from '@mui/material';
import { Icon } from '@iconify/react';
import searchIcon from '@iconify/icons-fluent/search-24-regular';
import type { HeardResult } from '../../main/ipc/tagLookup';
import type { LookupStatus, Release, TrackHit } from '../../main/utils/tagLookup';
import { useIpc } from '../state/ipc';
import {
  getCoverArtLookup,
  getMusicBrainzLookup,
  setMusicBrainzLookup,
} from '../utils/LocStoreUtil';
import {
  fillFrom,
  fromHeard,
  fromHits,
  type Candidate,
  type LookupFill,
} from '../utils/lookupFill';
import FloatingScrollbar from './FloatingScrollbar';

interface TagLookupButtonProps {
  /** The library row, for identifying by sound; null outside the library. */
  trackId: number | null;
  /** What to search for: the form's title, or the file name when it has none. */
  title: string;
  artist: string;
  disabled: boolean;
  /** Why it's disabled, or what it does. */
  hint: string;
  /** The file has no cover, so a match brings its release's. */
  wantCover: boolean;
  onFill: (fill: LookupFill, coverPath: string | null) => void;
}

type Problem = { text: string; turnOn?: boolean };

function problemFor(service: 'MusicBrainz' | 'AcoustID', status: string): Problem {
  if (status === 'off') return { text: 'MusicBrainz lookups are off.', turnOn: true };
  if (status === 'offline') return { text: "You're offline." };
  if (status === 'no-key') {
    return { text: 'Identifying by sound needs AcoustID. Connect it in Settings › Online tags.' };
  }
  if (status === 'unreadable') return { text: "This file couldn't be read." };
  if (status === 'busy') return { text: `${service} is busy. Try again in a few minutes.` };
  return { text: `Couldn't reach ${service}. Try again.` };
}

/**
 * One song's lookup inside the tag editor: search MusicBrainz by title and artist,
 * or identify the file by sound, and pick a match to fill the form. Nothing is
 * written until the editor's Save; Tag Manager is for more than one file.
 */
export default function TagLookupButton(props: TagLookupButtonProps) {
  const { invokeEventToMainProcess: invoke } = useIpc();
  const anchor = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Candidate[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);

  const run = async (label: string, job: () => Promise<Problem | Candidate[]>) => {
    setBusy(label);
    setProblem(null);
    setRows(null);
    const out = await job().catch(() => problemFor('MusicBrainz', 'error'));
    setBusy(null);
    if (Array.isArray(out)) setRows(out);
    else setProblem(out);
  };

  const searchText = () =>
    run('Searching MusicBrainz…', async () => {
      const res = (await invoke('tag-lookup-recordings', {
        title: props.title,
        artist: props.artist,
      })) as { status: LookupStatus; hits?: TrackHit[] };
      if (res.status === 'not-found') return { text: `No song called "${props.title}" found.` };
      return res.status === 'ok' && res.hits
        ? fromHits(res.hits)
        : problemFor('MusicBrainz', res.status);
    });

  const searchSound = () =>
    run('Listening with AcoustID…', async () => {
      const res = (await invoke('tag-lookup-hear', { trackId: props.trackId })) as HeardResult;
      if (res.status === 'not-found' || (res.status === 'ok' && !res.heard?.releases.length)) {
        return { text: "AcoustID doesn't know this recording." };
      }
      return res.status === 'ok' && res.heard
        ? fromHeard(res.heard)
        : problemFor('AcoustID', res.status);
    });

  const pick = async (c: Candidate) => {
    setBusy('Loading the release…');
    setProblem(null);
    const res = (await invoke('tag-lookup-release', { id: c.releaseId }).catch(() => null)) as {
      status: LookupStatus;
      release?: Release;
    } | null;
    const fill = res?.release ? fillFrom(res.release, c.recordingIds) : null;
    if (!res?.release || !fill) {
      setBusy(null);
      setProblem(
        res?.release
          ? { text: "That release doesn't list this recording. Pick another." }
          : problemFor('MusicBrainz', res?.status ?? 'error')
      );
      return;
    }
    let cover: string | null = null;
    if (props.wantCover && getCoverArtLookup()) {
      setBusy('Fetching the cover…');
      const art = (await invoke('tag-lookup-cover', {
        releaseId: c.releaseId,
        releaseGroupId: res.release.releaseGroupId,
      }).catch(() => null)) as { status: LookupStatus; path?: string } | null;
      cover = art?.path ?? null;
    }
    setBusy(null);
    setOpen(false);
    props.onFill(fill, cover);
  };

  const start = () => {
    setOpen(true);
    if (getMusicBrainzLookup()) void searchText();
    else setProblem(problemFor('MusicBrainz', 'off'));
  };

  return (
    <>
      <Tooltip title={props.hint}>
        <span>
          <Button
            ref={anchor}
            disabled={props.disabled}
            onClick={start}
            startIcon={<Icon icon={searchIcon} width={18} />}
          >
            Look up
          </Button>
        </span>
      </Tooltip>
      <Popover
        open={open}
        anchorEl={anchor.current}
        onClose={() => !busy && setOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 440, mt: 1 } } }}
      >
        <Box sx={{ px: 2, pt: 1.5, pb: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Matches for &ldquo;{props.title}&rdquo;
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Picking one fills the form. Nothing changes on disk until you save.
          </Typography>
        </Box>
        {busy && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 2 }}>
            <CircularProgress size={18} />
            <Typography variant="body2" color="text.secondary">
              {busy}
            </Typography>
          </Box>
        )}
        {!busy && problem && (
          <Box sx={{ px: 2, py: 1.5 }}>
            <Typography variant="body2">{problem.text}</Typography>
            {problem.turnOn && (
              <>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  component="div"
                  sx={{ mt: 0.5 }}
                >
                  Looking up sends the title and artist to MusicBrainz.
                </Typography>
                <Button
                  variant="contained"
                  sx={{ mt: 1.5 }}
                  onClick={() => {
                    setMusicBrainzLookup(true);
                    void searchText();
                  }}
                >
                  Turn on and search
                </Button>
              </>
            )}
          </Box>
        )}
        {!busy && rows && (
          <Box sx={{ position: 'relative' }}>
            <FloatingScrollbar targetRef={listRef} />
            <Box ref={listRef} sx={{ maxHeight: 340, overflow: 'auto', px: 1 }}>
              {rows.map(c => (
                <ButtonBase
                  key={c.key}
                  onClick={() => void pick(c)}
                  sx={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    minHeight: 56,
                    px: 1,
                    py: 0.75,
                    borderRadius: 0.5,
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                    {c.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="div">
                    {c.sub}
                  </Typography>
                </ButtonBase>
              ))}
            </Box>
          </Box>
        )}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 1,
            px: 2,
            py: 1.5,
            borderTop: 1,
            borderColor: 'divider',
          }}
        >
          {props.trackId != null && (
            <Button disabled={!!busy || !getMusicBrainzLookup()} onClick={() => void searchSound()}>
              Identify by sound
            </Button>
          )}
          <Button disabled={!!busy} onClick={() => setOpen(false)}>
            Close
          </Button>
        </Box>
      </Popover>
    </>
  );
}
