import React, { memo, useMemo, useRef, useState } from 'react';
import {
  alpha,
  Box,
  Button,
  ButtonGroup,
  Checkbox,
  IconButton,
  LinearProgress,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { FixedSizeList, type ListChildComponentProps } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import { AnimatePresence, motion } from 'motion/react';
import FloatingScrollbar from '../../components/FloatingScrollbar';
import { Icon } from '@iconify/react';
import addIcon from '@iconify/icons-fluent/add-24-regular';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-20-regular';
import playIcon from '@iconify/icons-fluent/play-24-filled';
import pauseIcon from '@iconify/icons-fluent/pause-24-filled';
import tagSearchIcon from '@iconify/icons-fluent/tag-search-24-regular';
import {
  curLine,
  mmss,
  newVal,
  plural,
  trackLabel,
  trackOf,
  type FolderGroup,
  type Method,
  type TmFile,
  type TmState,
} from './model';
import { Cover, FoldChevron, HowChip, Tag } from './parts';
import { DRILL, DRILL_EASE, FOLD_MS, paneHeadSx, paneSx, rowSx } from './sx';

export type AddSource = 'untagged' | 'no-cover' | 'library-folder' | 'search' | 'folder';

/** Set on a drag that carries one of Tag Manager's own files. */
export const DRAG_TYPE = 'application/x-tag-manager-file';

const ROW = 56;

/** `i` is the file's place in its folder, for the row banding. */
type Item = { kind: 'group'; g: FolderGroup } | { kind: 'file'; f: TmFile; i: number };

/**
 * The list is windowed, so a folder can't grow its height open; its rows slide in
 * after it opens, and out before it shuts.
 */
type Fold = { folder: string; dir: 'in' | 'out' };
const ROW_MS = FOLD_MS * 0.6;
const rowIn = keyframes`from { opacity: 0; transform: translateY(-12px); }`;
const rowOut = keyframes`to { opacity: 0; transform: translateY(-12px); }`;

interface RowData {
  items: Item[];
  s: TmState;
  sel: Set<number>;
  playing: number | null;
  openFolders: Set<string>;
  fold: Fold | null;
  onPick: (key: number, e: React.MouseEvent) => void;
  onTick: (key: number) => void;
  onTickFolder: (g: FolderGroup) => void;
  onFold: (folder: string) => void;
  onPlay: (key: number) => void;
  onDragFile: (key: number) => void;
}

const lineSx = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;

export function PlayButton(props: { playing: boolean; onClick: () => void }) {
  return (
    <IconButton
      aria-label={props.playing ? 'Pause' : 'Preview'}
      onClick={e => {
        e.stopPropagation();
        props.onClick();
      }}
      sx={{
        p: 1.25,
        color: 'primary.main',
        bgcolor: props.playing ? 'surfaces.selection' : undefined,
      }}
    >
      <Icon icon={props.playing ? pauseIcon : playIcon} width={24} />
    </IconButton>
  );
}

const Row = memo(({ index, style, data }: ListChildComponentProps<RowData>) => {
  const item = data.items[index];
  const { s } = data;
  if (item.kind === 'group') {
    const { g } = item;
    const picked = g.files.filter(f => data.sel.has(f.key)).length;
    const shutting = data.fold?.dir === 'out' && data.fold.folder === g.folder;
    const open = data.openFolders.has(g.folder) && !shutting;
    const matched = g.files.filter(f => s.pair[f.key]).length;
    const why = matched
      ? [`${matched} matched`]
      : [
          g.noArtistOrAlbum && `${g.noArtistOrAlbum} no artist or album`,
          g.noCover && `${g.noCover} no cover`,
        ].filter(Boolean);
    return (
      <Box style={style} sx={{ px: 1, pt: 0.5 }}>
        <Box
          sx={{
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            borderRadius: 0.5,
            bgcolor: 'surfaces.listHeader',
          }}
        >
          <IconButton
            aria-label={open ? 'Collapse' : 'Expand'}
            onClick={() => data.onFold(g.folder)}
            sx={{ p: 1.25 }}
          >
            <FoldChevron open={open} />
          </IconButton>
          <Checkbox
            checked={picked === g.files.length}
            indeterminate={picked > 0 && picked < g.files.length}
            onChange={() => data.onTickFolder(g)}
            inputProps={{ 'aria-label': `Select ${g.name}` }}
            sx={{ p: 1.25 }}
          />
          <Box
            onClick={() => data.onTickFolder(g)}
            sx={{ flex: 1, minWidth: 0, px: 0.75, cursor: 'pointer', userSelect: 'none' }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, ...lineSx }}>
                {g.name}
              </Typography>
              {g.outside && (
                <Tag
                  tone="info"
                  label="Not in library"
                  title="Picked from this computer. Tagged where it is; not added to your library."
                />
              )}
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                {[plural(g.files.length, 'file'), ...why].join(' · ')}
              </Typography>
            </Box>
            <Typography variant="caption" color="text.disabled" component="div" sx={lineSx}>
              {g.folder}
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }
  const { f, i } = item;
  const on = data.sel.has(f.key);
  const p = s.pair[f.key];
  const r = p && s.rels[p.rel];
  const t = p && trackOf(s, p);
  const note = s.note[f.key];
  const anim = data.fold?.folder === f.folder ? data.fold.dir : null;
  return (
    <Box
      style={style}
      sx={{
        display: 'flex',
        px: 1,
        ...(anim && {
          animation:
            anim === 'in'
              ? `${rowIn} ${ROW_MS}ms ${DRILL_EASE} ${Math.min(i, 8) * 20}ms both`
              : `${rowOut} ${ROW_MS}ms ${DRILL_EASE} both`,
        }),
      }}
    >
      {/* The folder chevron's column; the line ties the files to their folder. */}
      <Box
        sx={{
          width: 44,
          flexShrink: 0,
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            left: '50%',
            top: 0,
            bottom: 0,
            width: '1px',
            bgcolor: theme => alpha(theme.palette.text.primary, 0.12),
          },
        }}
      />
      <Box
        draggable
        onDragStart={e => {
          e.dataTransfer.setData(DRAG_TYPE, String(f.key));
          e.dataTransfer.effectAllowed = 'move';
          data.onDragFile(f.key);
        }}
        onClick={e => data.onPick(f.key, e)}
        sx={{
          flex: 1,
          minWidth: 0,
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 0.25,
          pr: 1.25,
          cursor: 'pointer',
          userSelect: 'none',
          ...rowSx(on, i % 2 === 1),
        }}
      >
        <Checkbox
          checked={on}
          onClick={e => e.stopPropagation()}
          onChange={() => data.onTick(f.key)}
          inputProps={{ 'aria-label': `Select ${f.name}` }}
          sx={{ p: 1.25 }}
        />
        <PlayButton playing={data.playing === f.key} onClick={() => data.onPlay(f.key)} />
        <Box sx={{ flex: 1, minWidth: 0, px: 0.75 }}>
          <Typography variant="body2" sx={{ fontWeight: 500, ...lineSx }}>
            {f.name}
          </Typography>
          {r && t ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
              <Cover release={r} size={16} />
              <Typography variant="caption" color="text.secondary" sx={lineSx}>
                {r.title} · {trackLabel(r, t)}. {newVal(s, f, 'title')}
              </Typography>
            </Box>
          ) : (
            <Typography
              variant="caption"
              component="div"
              color={note ? 'error' : 'text.secondary'}
              sx={lineSx}
              title={note}
            >
              {note || curLine(f.cur)}
            </Typography>
          )}
        </Box>
        <HowChip s={s} f={f} />
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ width: 40, textAlign: 'right', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}
        >
          {mmss(f.duration)}
        </Typography>
      </Box>
    </Box>
  );
});
Row.displayName = 'FilesRow';

interface FilesPaneProps {
  s: TmState;
  groups: FolderGroup[];
  sel: Set<number>;
  openFolders: Set<string>;
  reading: { done: number; total: number } | null;
  /** A folder from disk, or one of Tag Manager's files, is over the pane. */
  dropping: boolean;
  busy: boolean;
  /** The file the preview is playing, not just loaded. */
  playing: number | null;
  onPick: (key: number, e: React.MouseEvent) => void;
  onTick: (key: number) => void;
  onTickFolder: (g: FolderGroup) => void;
  onFold: (folder: string) => void;
  onPlay: (key: number) => void;
  onRemove: () => void;
  onAdd: (source: AddSource) => void;
  onLookup: (method: Method) => void;
  onFindTrack: (key: number) => void;
  onDragFile: (key: number) => void;
  /** One of Tag Manager's files dropped back on Files: unpair it. */
  onDropFile: (key: number) => void;
  onDragOverFiles: (over: boolean) => void;
}

export default function FilesPane(props: FilesPaneProps) {
  const { s, groups, sel, openFolders, reading, dropping, busy, playing } = props;
  const [addAnchor, setAddAnchor] = useState<HTMLElement | null>(null);
  const [lookAnchor, setLookAnchor] = useState<HTMLElement | null>(null);
  const count = s.files.length;
  const selKeys = s.files.filter(f => sel.has(f.key)).map(f => f.key);
  const unmatched = selKeys.filter(k => !s.pair[k]).length;

  const listRef = useRef<HTMLDivElement | null>(null);
  const [fold, setFold] = useState<Fold | null>(null);
  const onFold = (folder: string) => {
    if (fold?.dir === 'out') return;
    if (!openFolders.has(folder)) {
      props.onFold(folder);
      setFold({ folder, dir: 'in' });
      // Past the last row's stagger; a row scrolled into view after this doesn't animate.
      setTimeout(() => setFold(f => (f?.folder === folder && f.dir === 'in' ? null : f)), 500);
    } else {
      setFold({ folder, dir: 'out' });
      setTimeout(() => {
        props.onFold(folder);
        setFold(null);
      }, ROW_MS);
    }
  };

  const items = useMemo<Item[]>(
    () =>
      groups.flatMap(g => [
        { kind: 'group' as const, g },
        ...(openFolders.has(g.folder)
          ? g.files.map((f, i) => ({ kind: 'file' as const, f, i }))
          : []),
      ]),
    [groups, openFolders]
  );
  const data = useMemo<RowData>(
    () => ({
      items,
      s,
      sel,
      playing,
      openFolders,
      fold,
      onPick: props.onPick,
      onTick: props.onTick,
      onTickFolder: props.onTickFolder,
      onFold,
      onPlay: props.onPlay,
      onDragFile: props.onDragFile,
    }),
    // The view's handlers are stable; onFold changes only with openFolders and fold.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, s, sel, playing, openFolders, fold]
  );

  const add = (source: AddSource) => {
    setAddAnchor(null);
    props.onAdd(source);
  };
  const lookup = (method: Method) => {
    setLookAnchor(null);
    props.onLookup(method);
  };

  return (
    <Box
      component="section"
      onDragOver={e => {
        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        props.onDragOverFiles(true);
      }}
      onDragLeave={e => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) props.onDragOverFiles(false);
      }}
      onDrop={e => {
        const key = Number(e.dataTransfer.getData(DRAG_TYPE));
        if (!key) return;
        e.preventDefault();
        props.onDragOverFiles(false);
        props.onDropFile(key);
      }}
      sx={{
        ...paneSx,
        boxShadow: dropping ? theme => `inset 0 0 0 2px ${theme.palette.primary.main}` : undefined,
      }}
    >
      <Box sx={paneHeadSx}>
        <Typography sx={{ fontWeight: 600 }}>Files</Typography>
        <Typography variant="caption" color="text.secondary">
          {reading ? `Reading tags: ${reading.done} of ${reading.total}` : count || ''}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <AnimatePresence initial={false}>
          {sel.size > 0 && (
            // Grows into the spacer instead of popping in; the negative margin cancels the
            // flex gap while it's collapsed.
            <motion.div
              initial={{ width: 0, opacity: 0, marginLeft: -10 }}
              animate={{ width: 'auto', opacity: 1, marginLeft: 0 }}
              exit={{ width: 0, opacity: 0, marginLeft: -10 }}
              transition={{ ...DRILL, duration: FOLD_MS / 1000 }}
              style={{ overflow: 'hidden', whiteSpace: 'nowrap' }}
            >
              <Button
                variant="outlined"
                color="warning"
                disabled={busy}
                onClick={props.onRemove}
                title="Takes the selected files out of Tag Manager. Nothing on disk changes."
              >
                Remove from list ({sel.size})
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
        <ButtonGroup variant="contained" disabled={busy}>
          <Button
            startIcon={<Icon icon={tagSearchIcon} width={20} />}
            disabled={!unmatched || busy}
            onClick={() => props.onLookup('tags+sound')}
            title="Look up the selected files: tags first, then sound"
          >
            Look up{unmatched ? ` (${unmatched})` : ''}
          </Button>
          {/* The menu also holds Search for this track, which works on a matched file. */}
          <Button
            aria-label="Other ways to look up"
            disabled={!selKeys.length || busy}
            onClick={e => setLookAnchor(e.currentTarget)}
          >
            <Icon icon={chevronDownIcon} width={16} />
          </Button>
        </ButtonGroup>
        <Button
          variant="outlined"
          startIcon={<Icon icon={addIcon} width={20} />}
          endIcon={<Icon icon={chevronDownIcon} width={16} />}
          onClick={e => setAddAnchor(e.currentTarget)}
          title="Add files from your library or a folder on this computer"
        >
          Add
        </Button>
        {reading && (
          <LinearProgress
            variant="determinate"
            value={(100 * reading.done) / reading.total}
            sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2 }}
          />
        )}
      </Box>
      <Menu anchorEl={lookAnchor} open={!!lookAnchor} onClose={() => setLookAnchor(null)}>
        {unmatched > 0 && (
          <ListSubheader>Look up the {plural(unmatched, 'unmatched file')} selected</ListSubheader>
        )}
        {unmatched > 0 && (
          <MenuItem onClick={() => lookup('tags+sound')}>
            <ListItemText
              primary={
                <>
                  Tags first, then sound <Tag tone="success" label="Recommended" />
                </>
              }
              secondary="What Look up does. Files the tags can't place are fingerprinted."
            />
          </MenuItem>
        )}
        {unmatched > 0 && (
          <MenuItem onClick={() => lookup('tags')}>
            <ListItemText
              primary="Tags only"
              secondary="Quickest. Trusts the artist and album tags."
            />
          </MenuItem>
        )}
        {unmatched > 0 && (
          <MenuItem onClick={() => lookup('sound')}>
            <ListItemText
              primary="Sound only"
              secondary="Ignores the tags. For files whose tags are wrong."
            />
          </MenuItem>
        )}
        <ListSubheader>By hand</ListSubheader>
        <MenuItem
          disabled={selKeys.length !== 1}
          onClick={() => {
            setLookAnchor(null);
            props.onFindTrack(selKeys[0]);
          }}
        >
          <ListItemText
            primary="Search for this track…"
            secondary={
              selKeys.length === 1
                ? 'Type a title and artist, then pick the exact release and track. Works on a matched file too.'
                : 'Select one file to search for it.'
            }
            secondaryTypographyProps={{ sx: { maxWidth: 340, whiteSpace: 'normal' } }}
          />
        </MenuItem>
      </Menu>
      <Menu anchorEl={addAnchor} open={!!addAnchor} onClose={() => setAddAnchor(null)}>
        <ListSubheader>From your library</ListSubheader>
        <MenuItem onClick={() => add('untagged')}>
          <ListItemText primary="Files missing artist or album" secondary="Grouped by folder" />
        </MenuItem>
        <MenuItem onClick={() => add('no-cover')}>
          <ListItemText primary="Files with no cover" />
        </MenuItem>
        <MenuItem onClick={() => add('library-folder')}>
          <ListItemText primary="A library folder…" />
        </MenuItem>
        <MenuItem onClick={() => add('search')}>
          <ListItemText primary="Search the library…" secondary="Title, artist or album" />
        </MenuItem>
        <ListSubheader>From this computer</ListSubheader>
        <MenuItem onClick={() => add('folder')}>
          <ListItemText
            primary="A folder…"
            secondary="Doesn't have to be in your library. You can also drop one onto this window."
            secondaryTypographyProps={{ sx: { maxWidth: 320, whiteSpace: 'normal' } }}
          />
        </MenuItem>
      </Menu>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <FloatingScrollbar targetRef={listRef} />
        {count ? (
          <AutoSizer>
            {({ height, width }) => (
              <FixedSizeList
                height={height}
                width={width}
                itemCount={items.length}
                itemSize={ROW}
                itemData={data}
                outerRef={listRef}
                itemKey={i => {
                  const it = items[i];
                  return it.kind === 'group' ? `g:${it.g.folder}` : it.f.key;
                }}
              >
                {Row}
              </FixedSizeList>
            )}
          </AutoSizer>
        ) : (
          !reading && (
            <Typography color="text.secondary" sx={{ p: 3.5, textAlign: 'center' }}>
              The list is empty. Use Add to bring in files from the library, or drop a folder here.
            </Typography>
          )
        )}
      </Box>
    </Box>
  );
}
