import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  InputBase,
  Radio,
  Typography,
} from '@mui/material';
import AppDialog from '../../components/AppDialog';
import OnlineTagsSettings from '../settings/OnlineTagsSettings';
import type { LookupStatus, TrackHit } from '../../../main/utils/tagLookup';
import { fileOn, mmss, newVal, plural, type Method, type TmFile, type TmState } from './model';
import { Cover } from './parts';
import { PlayButton } from './FilesPane';

const lineSx = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;

function Option(props: {
  control: React.ReactElement;
  title: React.ReactNode;
  sub?: string;
  disabled?: boolean;
}) {
  return (
    <FormControlLabel
      disabled={props.disabled}
      control={props.control}
      sx={{
        m: 0,
        gap: 0.5,
        alignItems: 'flex-start',
        display: 'flex',
        '& .MuiRadio-root, & .MuiCheckbox-root': { p: 1.25 },
      }}
      label={
        <Box sx={{ py: 1.25 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {props.title}
          </Typography>
          {props.sub && (
            <Typography variant="caption" color="text.secondary" component="div">
              {props.sub}
            </Typography>
          )}
        </Box>
      }
    />
  );
}

function Legend({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="overline" color="text.secondary" component="div" sx={{ mt: 1.5 }}>
      {children}
    </Typography>
  );
}

export function AutoTagDialog(props: {
  open: boolean;
  freeAll: number;
  freeSel: number;
  policy: { add: boolean; replace: boolean };
  onClose: () => void;
  onStart: (
    scope: 'all' | 'sel',
    method: Method,
    policy: { add: boolean; replace: boolean }
  ) => void;
}) {
  const [scope, setScope] = useState<'all' | 'sel'>('all');
  const [method, setMethod] = useState<Method>('tags+sound');
  const [policy, setPolicy] = useState(props.policy);
  useEffect(() => {
    if (!props.open) return;
    setScope(props.freeSel ? 'sel' : 'all');
    setPolicy(props.policy);
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.open]);

  return (
    <AppDialog
      open={props.open}
      onClose={props.onClose}
      title="Auto tag"
      maxWidth="sm"
      fullWidth
      actions={
        <>
          <Button onClick={props.onClose}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!(scope === 'sel' ? props.freeSel : props.freeAll)}
            onClick={() => props.onStart(scope, method, policy)}
          >
            Start
          </Button>
        </>
      }
    >
      <Typography variant="body2" color="text.secondary">
        Matches each file to a MusicBrainz release. You review every change before it&apos;s
        written.
      </Typography>
      <Legend>Files</Legend>
      <Option
        control={<Radio checked={scope === 'all'} onChange={() => setScope('all')} />}
        title="Every file not matched yet"
        sub={plural(props.freeAll, 'file')}
      />
      <Option
        disabled={!props.freeSel}
        control={<Radio checked={scope === 'sel'} onChange={() => setScope('sel')} />}
        title="Only the selected files"
        sub={props.freeSel ? plural(props.freeSel, 'file') : 'Nothing selected'}
      />
      <Legend>Identify by</Legend>
      <Option
        control={
          <Radio checked={method === 'tags+sound'} onChange={() => setMethod('tags+sound')} />
        }
        title={
          <>
            Tags first, then sound{' '}
            <Chip size="small" color="success" variant="outlined" label="Recommended" />
          </>
        }
        sub="Searches MusicBrainz with each file's own tags. Files the tags can't place are fingerprinted with AcoustID."
      />
      <Option
        control={<Radio checked={method === 'sound'} onChange={() => setMethod('sound')} />}
        title="Sound, for every file"
        sub="Ignores the tags. Use it when the tags are wrong. Slower: every file is read."
      />
      <Legend>Covers</Legend>
      <Option
        control={
          <Checkbox
            checked={policy.add}
            onChange={e => setPolicy({ ...policy, add: e.target.checked })}
          />
        }
        title="Add the release cover to files that have none"
      />
      <Option
        control={
          <Checkbox
            checked={policy.replace}
            onChange={e => setPolicy({ ...policy, replace: e.target.checked })}
          />
        }
        title="Replace covers that files already have"
      />
    </AppDialog>
  );
}

/** Picard's "Search for similar tracks": one file, every release a matching track is on, closest length first. */
export function TrackSearchDialog(props: {
  s: TmState;
  file: TmFile | null;
  playing: boolean;
  onPlay: () => void;
  onClose: () => void;
  onSearch: (title: string, artist: string) => Promise<{ status: LookupStatus; hits?: TrackHit[] }>;
  onUse: (hit: TrackHit) => void;
}) {
  const { s, file, onSearch } = props;
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [res, setRes] = useState<{ status: LookupStatus; hits?: TrackHit[] } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!file) return;
    setTitle(newVal(s, file, 'title'));
    setArtist(newVal(s, file, 'artist'));
    setRes(null);
    // Prefilled once per file; later edits are the person's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file?.key]);

  // Searches as you type, after a pause: MusicBrainz allows a request a second.
  useEffect(() => {
    if (!file || (!title.trim() && !artist.trim())) {
      setRes(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      setLoading(true);
      onSearch(title, artist)
        .then(r => live && setRes(r))
        .catch(() => live && setRes({ status: 'error' }))
        .finally(() => live && setLoading(false));
    }, 700);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [title, artist, file, onSearch]);

  if (!file) return null;
  const p = s.pair[file.key];
  const hits = [...(res?.hits ?? [])].sort(
    (a, b) =>
      Math.abs((a.duration ?? 1e9) - file.duration) - Math.abs((b.duration ?? 1e9) - file.duration)
  );
  const head =
    !title.trim() && !artist.trim()
      ? 'Type a title, an artist or both.'
      : res?.status === 'ok'
        ? `${plural(hits.length, 'track')} on MusicBrainz, closest to the file's length first`
        : res?.status === 'not-found'
          ? 'No tracks match. Try fewer words, or clear the artist.'
          : res?.status === 'off'
            ? 'MusicBrainz lookups are off. Turn them on in Settings › Online Lookups.'
            : res?.status === 'busy'
              ? 'MusicBrainz is busy and turned the search away. Try again in a few minutes.'
              : res?.status === 'offline'
                ? "You're offline."
                : res
                  ? "Couldn't search MusicBrainz. Try again."
                  : '';
  const pr = p && s.rels[p.rel];

  return (
    <AppDialog
      open
      onClose={props.onClose}
      title="Search for this track"
      maxWidth="md"
      fullWidth
      actions={
        <>
          <Typography variant="caption" color="text.secondary" sx={{ pl: 1 }}>
            Not on MusicBrainz? Close this and type the tags in the panel.
          </Typography>
          <Button onClick={props.onClose}>Close</Button>
        </>
      }
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <PlayButton playing={props.playing} onClick={props.onPlay} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, ...lineSx }}>
            {file.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {mmss(file.duration)} ·{' '}
            {pr ? `now on ${pr.title}, track ${p.track.split('-')[1]}` : 'not matched'}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mb: 1 }}>
        {[
          ['Title', title, setTitle],
          ['Artist', artist, setArtist],
        ].map(([label, value, set]) => (
          <Box key={label as string}>
            <Typography variant="caption" color="text.secondary">
              {label as string}
            </Typography>
            <InputBase
              value={value as string}
              onChange={e => (set as (v: string) => void)(e.target.value)}
              inputProps={{ 'aria-label': label as string }}
              sx={{
                width: '100%',
                height: 44,
                px: 1.25,
                borderRadius: 1,
                border: 1,
                borderColor: 'divider',
                '&.Mui-focused': { borderColor: 'primary.main' },
              }}
            />
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 32 }}>
        <Typography variant="caption" color="text.secondary">
          {head}
        </Typography>
        {loading && <CircularProgress size={14} />}
      </Box>
      <Box sx={{ minHeight: 200 }}>
        {hits.map(h => {
          const tk = `${h.disc}-${h.position}`;
          const current = p?.rel === h.release.id && p.track === tk;
          const holder = s.rels[h.release.id] ? fileOn(s, h.release.id, tk) : undefined;
          const holderFile =
            holder !== undefined && holder !== file.key && s.files.find(f => f.key === holder);
          const d = h.duration != null ? h.duration - file.duration : null;
          return (
            <Box
              key={`${h.recordingId}-${h.release.id}-${tk}`}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                py: 0.75,
                borderTop: 1,
                borderColor: 'divider',
              }}
            >
              <Cover release={h.release} size={44} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={lineSx}>
                  <b>{h.title}</b>
                  <Typography
                    component="span"
                    variant="body2"
                    color="text.secondary"
                    sx={{ ml: 1 }}
                  >
                    {h.artist}
                  </Typography>
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div" sx={lineSx}>
                  {[
                    h.release.title,
                    `track ${h.position} of ${h.release.trackCount}`,
                    h.release.date.slice(0, 4),
                    h.release.type,
                    h.release.format,
                    h.release.country,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Typography>
                {holderFile && (
                  <Typography variant="caption" color="warning.main" component="div">
                    {holderFile.name} is on it.{' '}
                    {p ? 'The two swap places.' : 'That file goes back to Files.'}
                  </Typography>
                )}
              </Box>
              <Box sx={{ textAlign: 'right', flexShrink: 0, width: 72 }}>
                <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {h.duration != null ? mmss(h.duration) : '–'}
                </Typography>
                {d != null && (
                  <Typography
                    variant="caption"
                    component="div"
                    color={Math.abs(d) <= 3 ? 'success.main' : 'warning.main'}
                  >
                    {Math.abs(d) <= 3 ? 'same length' : `${d > 0 ? '+' : '−'}${mmss(Math.abs(d))}`}
                  </Typography>
                )}
              </Box>
              {current ? (
                <Chip label="Current" />
              ) : (
                <Button variant="contained" onClick={() => props.onUse(h)}>
                  Use this
                </Button>
              )}
            </Box>
          );
        })}
      </Box>
    </AppDialog>
  );
}

export interface GateNeed {
  mb: boolean;
  sound: boolean;
  covers: boolean;
}

/** Lookups are off until the person turns them on; this asks in place instead of sending them to Settings. */
export function LookupGate(props: {
  need: GateNeed | null;
  /** A way on without what's missing: "Tags only", "Write without covers". */
  skipLabel?: string;
  onClose: () => void;
  onContinue: (skip: boolean) => void;
}) {
  const need = props.need;
  return (
    <AppDialog
      open={!!need}
      onClose={props.onClose}
      title="Online lookups"
      maxWidth="sm"
      fullWidth
      actions={
        <>
          <Button onClick={props.onClose}>Cancel</Button>
          {props.skipLabel && (
            <Button onClick={() => props.onContinue(true)}>{props.skipLabel}</Button>
          )}
          <Button variant="contained" onClick={() => props.onContinue(false)}>
            Continue
          </Button>
        </>
      }
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {[
          need?.mb && 'Looking files up needs MusicBrainz lookups, which are off.',
          need?.sound && 'Identifying files by sound needs this computer connected to AcoustID.',
          need?.covers && 'Adding covers needs covers from the Cover Art Archive, which are off.',
        ]
          .filter(Boolean)
          .join(' ')}{' '}
        Turn on what you need below. Nothing is sent until you press Continue.
      </Typography>
      <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
        <OnlineTagsSettings />
      </Box>
    </AppDialog>
  );
}

export function CloseDialog(props: {
  open: boolean;
  changes: number;
  writing: { done: number; total: number } | null;
  onKeep: () => void;
  onClose: () => void;
}) {
  const W = props.writing;
  return (
    <AppDialog
      open={props.open}
      onClose={props.onKeep}
      title="Close Tag Manager?"
      maxWidth="xs"
      actions={
        <>
          <Button onClick={props.onKeep}>{W ? 'Keep writing' : 'Keep editing'}</Button>
          <Button variant="contained" onClick={props.onClose}>
            {W ? 'Stop and close' : 'Discard and close'}
          </Button>
        </>
      }
    >
      <Typography variant="body2">
        {W
          ? `${W.done} of ${W.total} files written. Closing stops after the current file.`
          : `${plural(props.changes, 'file')} ${props.changes === 1 ? 'has' : 'have'} unwritten changes.`}
      </Typography>
    </AppDialog>
  );
}
