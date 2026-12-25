import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  alpha,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  ClickAwayListener,
  Collapse,
  IconButton,
  InputBase,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Paper,
  Popper,
  Tooltip,
  Typography,
} from '@mui/material';
import { Icon } from '@iconify/react';
import { motion } from 'motion/react';
import FloatingScrollbar from '../../components/FloatingScrollbar';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-20-regular';
import dismissIcon from '@iconify/icons-fluent/dismiss-20-regular';
import checkIcon from '@iconify/icons-fluent/checkmark-20-regular';
import searchIcon from '@iconify/icons-fluent/search-24-regular';
import flashIcon from '@iconify/icons-fluent/flash-24-filled';
import type { LookupStatus, ReleaseSummary } from '../../../main/utils/tagLookup';
import {
  anyEdits,
  hasChanges,
  mmss,
  onRel,
  plural,
  releaseOrder,
  trackKey,
  trackLabel,
  warnFor,
  type TmFile,
  type TmState,
} from './model';
import { Cover, FoldChevron, HowChip, relMeta, UpToDateTag } from './parts';
import { DRAG_TYPE, PlayButton } from './FilesPane';
import { cardSx, DRILL, DRILL_EASE, fieldSx, FOLD_MS, paneHeadSx, paneSx, rowSx } from './sx';

const lineSx = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;

interface ReleasesPaneProps {
  s: TmState;
  sel: Set<number>;
  playing: number | null;
  /** One of Tag Manager's files is being dragged: every track shows. */
  dragging: boolean;
  busy: boolean;
  /** Unmatched files in the whole list, for the Auto tag start. */
  unmatched: number;
  onAuto: () => void;
  onPick: (key: number, e: React.MouseEvent) => void;
  onPlay: (key: number) => void;
  onDragFile: (key: number) => void;
  onUnpair: (key: number) => void;
  onDropFile: (key: number, rel: string, track: string) => void;
  onPut: (rel: string, track: string) => void;
  onSelectRelease: (rel: string) => void;
  onDropRelease: (rel: string) => void;
  onVersions: (groupId: string) => Promise<{ status: LookupStatus; releases?: ReleaseSummary[] }>;
  onSwitchVersion: (from: string, to: string) => void;
  onSearch: (query: string) => Promise<{ status: LookupStatus; releases?: ReleaseSummary[] }>;
  onMatch: (releaseId: string) => void;
  onLoad: (releaseId: string) => void;
}

function SearchBox(props: {
  s: TmState;
  matchN: number;
  onSearch: ReleasesPaneProps['onSearch'];
  onMatch: (id: string) => void;
  onLoad: (id: string) => void;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<{ status: LookupStatus; releases?: ReleaseSummary[] } | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const { onSearch } = props;

  // MusicBrainz allows a request a second, so the box waits for a pause in typing.
  useEffect(() => {
    if (!q.trim()) {
      setRes(null);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      setLoading(true);
      onSearch(q)
        .then(r => live && setRes(r))
        .catch(() => live && setRes({ status: 'error' }))
        .finally(() => live && setLoading(false));
    }, 700);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, onSearch]);

  const list = res?.releases ?? [];
  const head =
    res?.status === 'ok'
      ? `${plural(list.length, 'release')} on MusicBrainz${
          props.matchN
            ? `. Match pairs ${plural(props.matchN, 'unmatched file')} by track number and length.`
            : '. Select files first to match them straight away.'
        }`
      : res?.status === 'not-found'
        ? `No releases match "${q.trim()}". Try fewer words.`
        : res?.status === 'off'
          ? 'MusicBrainz lookups are off. Turn them on with Auto tag or in Settings › Online Lookups.'
          : res?.status === 'busy'
            ? 'MusicBrainz is busy and turned the search away. Try again in a few minutes.'
            : res?.status === 'offline'
              ? "You're offline."
              : res
                ? "Couldn't search MusicBrainz. Try again."
                : '';

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box ref={anchor} sx={{ flex: '1 1 260px', maxWidth: 380 }}>
        <Box sx={{ ...fieldSx, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Icon icon={searchIcon} width={20} />
          <InputBase
            value={q}
            onChange={e => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search MusicBrainz for a release…"
            inputProps={{ 'aria-label': 'Search MusicBrainz for a release' }}
            sx={{ flex: 1 }}
          />
          {loading && <CircularProgress size={16} />}
        </Box>
        <Popper
          open={open && !!res}
          anchorEl={anchor.current}
          placement="bottom-end"
          sx={{ zIndex: 1400, width: 520 }}
        >
          <FloatingScrollbar targetRef={popRef} />
          <Paper
            ref={popRef}
            elevation={8}
            sx={theme => ({ ...theme.mixins.acrylic, mt: 0.5, maxHeight: 440, overflow: 'auto' })}
          >
            <Typography variant="caption" color="text.secondary" component="div" sx={{ p: 1.5 }}>
              {head}
            </Typography>
            {list.map(r => {
              const loaded = props.s.loaded.includes(r.id);
              return (
                <Box
                  key={r.id}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, py: 0.75 }}
                >
                  <Cover release={r} size={44} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={lineSx}>
                      <b>{r.title}</b>
                      <Typography
                        component="span"
                        variant="body2"
                        color="text.secondary"
                        sx={{ ml: 1 }}
                      >
                        {r.artist}
                      </Typography>
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      component="div"
                      sx={lineSx}
                    >
                      {relMeta(r)}
                    </Typography>
                  </Box>
                  {props.matchN > 0 && (
                    <Button
                      variant="contained"
                      onClick={() => {
                        setOpen(false);
                        props.onMatch(r.id);
                      }}
                    >
                      Match {props.matchN}
                    </Button>
                  )}
                  <Button
                    variant="outlined"
                    disabled={loaded}
                    onClick={() => {
                      setOpen(false);
                      props.onLoad(r.id);
                    }}
                  >
                    {loaded ? 'Loaded' : 'Load'}
                  </Button>
                </Box>
              );
            })}
          </Paper>
        </Popper>
      </Box>
    </ClickAwayListener>
  );
}

interface Index {
  /** `${rel}|${track}` to the file on it. */
  slots: Map<string, number>;
  files: Map<number, TmFile>;
}

function ReleaseCard(props: ReleasesPaneProps & { rel: string; putN: number; index: Index }) {
  const { s, rel, putN, dragging, index } = props;
  const r = s.rels[rel];
  const [open, setOpen] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [dropOn, setDropOn] = useState<string | null>(null);
  const [verAnchor, setVerAnchor] = useState<HTMLElement | null>(null);
  const [versions, setVersions] = useState<ReleaseSummary[] | null>(null);
  const [verError, setVerError] = useState<string | null>(null);
  const keys = onRel(s, rel);
  const upToDate =
    keys.length > 0 &&
    keys.every(k => {
      const f = index.files.get(k);
      return f && !hasChanges(s, f);
    });
  const vacant = r.tracks.length - keys.length;
  const all = showAll || !keys.length || dragging;
  const checks = keys.filter(k => {
    const f = index.files.get(k);
    return f && warnFor(s, f);
  }).length;
  const allSel = keys.length > 0 && keys.every(k => props.sel.has(k));

  const openVersions = (el: HTMLElement) => {
    setVerAnchor(el);
    if (versions) return;
    void props.onVersions(r.releaseGroupId).then(res => {
      if (res.releases) setVersions(res.releases);
      else
        setVerError(
          res.status === 'offline' ? "You're offline." : "Couldn't load the other versions."
        );
    });
  };

  return (
    <Box
      component={motion.div}
      // Slides to its new place when a release moves up or down the order.
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={DRILL}
      sx={{
        ...cardSx,
        mb: 1.25,
        // ponytail: every card renders; content-visibility skips layout for the off-screen ones.
        // Window the cards with react-window if a few hundred releases still lag.
        contentVisibility: 'auto',
        containIntrinsicSize: 'auto 400px',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          py: 1,
          pr: 1,
          pl: 0.5,
          bgcolor: allSel ? 'surfaces.selection' : 'surfaces.listHeader',
          transition: 'background-color 0.15s',
        }}
      >
        <IconButton
          aria-label={open ? 'Collapse' : 'Expand'}
          onClick={() => setOpen(!open)}
          sx={{ p: 1.25 }}
        >
          <FoldChevron open={open} />
        </IconButton>
        <ButtonBase
          onClick={() => props.onSelectRelease(rel)}
          title="Select all its files to edit them together"
          sx={{ flex: 1, minWidth: 0, justifyContent: 'flex-start', gap: 1.5, textAlign: 'left' }}
        >
          {/* 52px spans the title's cap top to the last line's baseline. */}
          <Cover release={r} size={52} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600, ...lineSx }}>
              {r.title}
              <Typography component="span" color="text.secondary" sx={{ ml: 1 }}>
                {r.artist}
              </Typography>
            </Typography>
            <Typography variant="caption" color="text.secondary" component="div" sx={lineSx}>
              {relMeta(r)}
            </Typography>
            <Typography variant="caption" color="text.secondary" component="div">
              {keys.length} of {r.tracks.length} tracks have a file
              {checks > 0 && (
                <Typography component="span" variant="caption" color="warning.main">
                  {' '}
                  · {checks} to check
                </Typography>
              )}
            </Typography>
          </Box>
        </ButtonBase>
        {upToDate && (
          <UpToDateTag title="Every file on this release already has its tags. Nothing to write." />
        )}
        {r.releaseGroupId && (
          <Button
            variant="outlined"
            endIcon={<Icon icon={chevronDownIcon} width={16} />}
            onClick={e => openVersions(e.currentTarget)}
          >
            Other versions
          </Button>
        )}
        <Tooltip title="Remove this release. Its files go back to Files.">
          <IconButton
            aria-label="Remove this release"
            onClick={() => props.onDropRelease(rel)}
            sx={{ p: 1.25 }}
          >
            <Icon icon={dismissIcon} width={24} />
          </IconButton>
        </Tooltip>
      </Box>
      <Menu anchorEl={verAnchor} open={!!verAnchor} onClose={() => setVerAnchor(null)}>
        <ListSubheader sx={{ lineHeight: 1.4, py: 1, maxWidth: 420, whiteSpace: 'normal' }}>
          Versions of {r.title} on MusicBrainz. Files keep their track numbers.
        </ListSubheader>
        {!versions && !verError && (
          <MenuItem disabled>
            <CircularProgress size={18} sx={{ mr: 1.5 }} /> Loading…
          </MenuItem>
        )}
        {verError && <MenuItem disabled>{verError}</MenuItem>}
        {versions?.map(v => (
          <MenuItem
            key={v.id}
            selected={v.id === rel}
            onClick={() => {
              setVerAnchor(null);
              if (v.id !== rel) props.onSwitchVersion(rel, v.id);
            }}
          >
            <ListItemIcon sx={{ mr: 1.5 }}>
              <Cover release={v} size={36} />
            </ListItemIcon>
            <ListItemText primary={v.title} secondary={relMeta(v)} />
            {v.id === rel && <Icon icon={checkIcon} width={20} />}
          </MenuItem>
        ))}
      </Menu>
      <Collapse in={open} timeout={FOLD_MS} easing={DRILL_EASE} unmountOnExit>
        {r.tracks.map(t => {
          const tk = trackKey(t);
          const key = index.slots.get(`${rel}|${tk}`);
          const f = key !== undefined ? index.files.get(key) : undefined;
          const by = t.artist && t.artist !== r.artist ? t.artist : '';
          // Each row folds on its own: the hidden tracks sit between the ones with a file.
          return (
            <Collapse
              key={tk}
              in={key !== undefined || all}
              timeout={FOLD_MS}
              easing={DRILL_EASE}
              unmountOnExit
            >
              <Box
                onDragOver={e => {
                  if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                  e.preventDefault();
                  setDropOn(tk);
                }}
                onDragLeave={() => setDropOn(null)}
                onDrop={e => {
                  const k = Number(e.dataTransfer.getData(DRAG_TYPE));
                  setDropOn(null);
                  if (!k) return;
                  e.preventDefault();
                  props.onDropFile(k, rel, tk);
                }}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '34px minmax(110px, 1fr) 40px minmax(240px, 1.3fr)',
                  alignItems: 'center',
                  gap: 1,
                  minHeight: 58,
                  py: 0.5,
                  pr: 1,
                  pl: 0.75,
                  transition: 'background-color 0.15s',
                  bgcolor: dropOn === tk ? 'surfaces.selection' : undefined,
                  '&:hover': {
                    bgcolor: th =>
                      dropOn === tk ? undefined : alpha(th.palette.text.primary, 0.04),
                  },
                  boxShadow:
                    dropOn === tk ? th => `inset 0 0 0 2px ${th.palette.primary.main}` : undefined,
                }}
              >
                <Typography
                  variant="body2"
                  color="text.disabled"
                  sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                >
                  {trackLabel(r, t)}
                </Typography>
                <Typography variant="body2" sx={lineSx} title={t.title}>
                  {t.title}
                  {by && (
                    <Typography component="span" variant="body2" color="text.secondary">
                      {' '}
                      · {by}
                    </Typography>
                  )}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {t.duration != null ? mmss(t.duration) : ''}
                </Typography>
                {f ? (
                  <Box
                    draggable
                    onDragStart={e => {
                      e.dataTransfer.setData(DRAG_TYPE, String(f.key));
                      e.dataTransfer.effectAllowed = 'move';
                      props.onDragFile(f.key);
                    }}
                    onClick={e => props.onPick(f.key, e)}
                    title="Drag onto another track, or back to Files"
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 0.25,
                      minHeight: 48,
                      minWidth: 0,
                      px: 0.25,
                      cursor: 'grab',
                      ...rowSx(props.sel.has(f.key), true),
                    }}
                  >
                    <PlayButton
                      playing={props.playing === f.key}
                      onClick={() => props.onPlay(f.key)}
                    />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500, ...lineSx }}>
                        {f.name}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        component="div"
                        sx={lineSx}
                      >
                        {mmss(f.duration)} · from {f.folder.split(/[\\/]/).pop()}
                        {anyEdits(s, f.key) && (
                          <Typography component="span" variant="caption" color="secondary.main">
                            {' '}
                            · edited
                          </Typography>
                        )}
                      </Typography>
                    </Box>
                    <HowChip s={s} f={f} />
                    <Tooltip title="Unpair: back to Files">
                      <IconButton
                        aria-label="Unpair"
                        onClick={e => {
                          e.stopPropagation();
                          props.onUnpair(f.key);
                        }}
                        sx={{ p: 1.25 }}
                      >
                        <Icon icon={dismissIcon} width={20} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                ) : (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      minHeight: 48,
                      pl: 1.25,
                      pr: 0.25,
                      borderRadius: 0.5,
                      border: '1px dashed',
                      borderColor: th => alpha(th.palette.text.primary, 0.16),
                      color: 'text.disabled',
                    }}
                  >
                    {/* The dashed slot already says empty; the button needs the width. */}
                    {!putN && <Typography variant="body2">No file</Typography>}
                    {putN ? (
                      <Button
                        variant="outlined"
                        onClick={() => props.onPut(rel, tk)}
                        disabled={props.busy}
                        title={`Put the selected ${putN === 1 ? 'file' : 'files'} on this track`}
                      >
                        Put {putN === 1 ? 'selected file' : `${putN} selected`} here
                      </Button>
                    ) : (
                      <Typography variant="caption" sx={{ pr: 1 }}>
                        drop one here
                      </Typography>
                    )}
                  </Box>
                )}
              </Box>
            </Collapse>
          );
        })}
        {vacant > 0 && keys.length > 0 && !dragging && (
          <ButtonBase
            onClick={() => setShowAll(!showAll)}
            sx={{
              width: '100%',
              minHeight: 44,
              borderTop: 1,
              borderColor: 'divider',
              color: 'primary.main',
              fontSize: 13,
            }}
          >
            {showAll
              ? 'Hide tracks without a file'
              : `Show ${plural(vacant, 'track')} without a file${
                  putN ? `, to put the selected ${putN === 1 ? 'file' : 'files'} on` : ''
                }`}
          </ButtonBase>
        )}
      </Collapse>
    </Box>
  );
}

export default function ReleasesPane(props: ReleasesPaneProps) {
  const { s, sel } = props;
  const listRef = useRef<HTMLDivElement | null>(null);
  const putN = s.files.filter(f => sel.has(f.key) && !s.pair[f.key]).length;
  // Built once: a card looks up a file per track, and a list can hold a library.
  const index = useMemo<Index>(() => {
    const slots = new Map<string, number>();
    for (const [k, p] of Object.entries(s.pair)) slots.set(`${p.rel}|${p.track}`, Number(k));
    return { slots, files: new Map(s.files.map(f => [f.key, f])) };
  }, [s.pair, s.files]);
  return (
    <Box component="section" sx={paneSx}>
      <Box sx={paneHeadSx}>
        <Typography sx={{ fontWeight: 600 }}>MusicBrainz releases</Typography>
        <Typography variant="caption" color="text.secondary">
          {s.loaded.length || ''}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <SearchBox
          s={s}
          matchN={putN}
          onSearch={props.onSearch}
          onMatch={props.onMatch}
          onLoad={props.onLoad}
        />
      </Box>
      <FloatingScrollbar targetRef={listRef} />
      <Box ref={listRef} sx={{ flex: 1, minHeight: 0, overflow: 'auto', px: 1.25, pb: 3 }}>
        {s.loaded.length ? (
          releaseOrder(s).map(rel => (
            <ReleaseCard key={rel} {...props} rel={rel} putN={putN} index={index} />
          ))
        ) : (
          <Box
            sx={{
              minHeight: '100%',
              maxWidth: 540,
              mx: 'auto',
              py: 7.5,
              px: 5,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
            }}
          >
            <Typography sx={{ fontWeight: 600, mb: 0.75 }}>Start with Auto tag</Typography>
            <Typography variant="body2" color="text.secondary">
              Matches each file to a MusicBrainz release by its tags, then by sound. You review
              every change before it&apos;s written.
            </Typography>
            <Button
              variant="contained"
              startIcon={<Icon icon={flashIcon} width={20} />}
              disabled={!props.unmatched || props.busy}
              onClick={props.onAuto}
              sx={{ my: 2 }}
            >
              Auto tag {plural(props.unmatched, 'file')}
            </Button>
            <Typography variant="caption" color="text.secondary" component="div">
              Or select files and press Look up, or search above and drag files onto a release.
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
