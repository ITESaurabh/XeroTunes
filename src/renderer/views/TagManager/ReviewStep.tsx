import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  alpha,
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  InputBase,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Select,
  Tooltip,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Icon } from '@iconify/react';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-16-regular';
import warningIcon from '@iconify/icons-fluent/warning-16-filled';
import undoIcon from '@iconify/icons-fluent/arrow-undo-20-regular';
import type { Release } from '../../../main/utils/tagLookup';
import { GRID_SX } from '../../components/LibraryTable';
import XTSwitch from '../../components/XTSwitch';
import { setTagManagerWrites } from '../../utils/LocStoreUtil';
import FloatingScrollbar, { SCROLLBAR_RAIL } from '../../components/FloatingScrollbar';
import {
  ALBUM_FIELDS,
  category,
  changed,
  coverNew,
  curVal,
  edited,
  FIELDS,
  MB_ID_FIELDS,
  MORE_FIELDS,
  MORE_KEYS,
  moreTagsOn,
  hasChanges,
  HOW,
  idsOn,
  included,
  newVal,
  onRel,
  plural,
  SHOWN_FIELDS,
  warnFor,
  type Category,
  type Field,
  type TmFile,
  type TmState,
} from './model';
import { Cover, FileCover, relMeta, UpToDateTag } from './parts';
import { PlayButton } from './FilesPane';
import { changedBg, editedBg, fieldSx, paneSx } from './sx';

export type Filter = 'all' | Category;

interface ReviewProps {
  s: TmState;
  filter: Filter;
  playing: number | null;
  onFilter: (f: Filter) => void;
  onTick: (key: number) => void;
  onTickGroup: (keys: number[], on: boolean) => void;
  onEdit: (key: number, k: Field, v: string) => void;
  /** Back to the file's current value, release-wide for a release-wide field. */
  onKeep: (key: number, k: Field) => void;
  onToggleCover: (key: number) => void;
  onPolicy: (policy: { add: boolean; replace: boolean }) => void;
  onSkip: (ks: Field[], skip: boolean) => void;
  onPlay: (key: number) => void;
  /** Back to step 1 with these files selected. */
  onShow: (keys: number[]) => void;
}

type Row =
  | {
      id: string;
      kind: 'group';
      title: string;
      sub: string;
      release?: Release;
      /** Files the group's tick box covers. */
      tickable: TmFile[];
      count?: number;
      /** Not matched: Open them takes these back to step 1. */
      open?: number[];
    }
  | { id: number; kind: 'file'; f: TmFile; striped: boolean };

const COLUMN_COUNT = 3 + SHOWN_FIELDS.length + 1;

/**
 * Titles and albums run long, numbers stay short. `min` keeps every column inside the
 * smallest window, which has no sideways scrollbar; with the extra tags on the table
 * scrolls sideways anyway, so the long ones take `wide` instead of a squeezed share.
 */
const COL: Partial<Record<Field, { flex: number; min: number; wide: number }>> = {
  title: { flex: 2, min: 160, wide: 300 },
  album: { flex: 2, min: 160, wide: 300 },
  artist: { flex: 1, min: 104, wide: 180 },
  albumArtist: { flex: 1, min: 104, wide: 180 },
  year: { flex: 0.7, min: 88, wide: 96 },
  track: { flex: 0.5, min: 72, wide: 80 },
  disc: { flex: 0.5, min: 72, wide: 80 },
};

/** The extra tags' columns, hidden while Write more tags is off. */
const MORE_HIDDEN = Object.fromEntries(MORE_FIELDS.map(([k]) => [k, false]));

/** Tap a value to type over it. Enter keeps it, Escape puts it back. */
function Cell(props: {
  s: TmState;
  f: TmFile;
  k: Field;
  onEdit: ReviewProps['onEdit'];
  onKeep: ReviewProps['onKeep'];
}) {
  const { s, f, k } = props;
  const [editing, setEditing] = useState(false);
  // Set by the undo button, so the box closing behind it doesn't save what was typed.
  const kept = useRef(false);
  const v = newVal(s, f, k);
  const old = curVal(f, k);
  const isChanged = changed(s, f, k);
  const keep = (
    <Tooltip title="Reset to original">
      <IconButton
        aria-label="Reset to original"
        // Pressing would move focus off the box, which closes it before the click lands.
        onMouseDown={e => e.preventDefault()}
        onClick={e => {
          e.stopPropagation();
          kept.current = true;
          props.onKeep(f.key, k);
          setEditing(false);
        }}
        sx={{ p: 1.25, flexShrink: 0 }}
      >
        <Icon icon={undoIcon} width={20} />
      </IconButton>
    </Tooltip>
  );
  if (editing) {
    return (
      <InputBase
        autoFocus
        defaultValue={v}
        onFocus={e => e.target.select()}
        inputProps={{ 'aria-label': k }}
        endAdornment={isChanged ? keep : undefined}
        onBlur={e => {
          setEditing(false);
          if (kept.current) kept.current = false;
          else if (e.target.value !== v) props.onEdit(f.key, k, e.target.value);
        }}
        onKeyDown={e => {
          // The grid moves its focus on arrow keys and Space; typing belongs to the field.
          e.stopPropagation();
          const el = e.target as HTMLInputElement;
          if (e.key === 'Escape') el.value = v;
          if (e.key === 'Enter' || e.key === 'Escape') el.blur();
        }}
        sx={{ ...(fieldSx as object), height: 44, mx: 0.5, pr: 0 }}
      />
    );
  }
  return (
    <Box
      sx={{
        alignSelf: 'stretch',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        // Beside the value, in space of its own, and shown on hover like a library row's
        // tick box. Touch has no hover, so there it stays.
        '& .tm-keep': {
          display: 'flex',
          flexShrink: 0,
          pr: 0.5,
          opacity: 0,
          transition: 'opacity 120ms',
          '@media (hover: none)': { opacity: 1 },
        },
        '&:hover .tm-keep, & .tm-keep:focus-within': { opacity: 1 },
      }}
    >
      <ButtonBase
        onClick={() => {
          kept.current = false;
          setEditing(true);
        }}
        title="Tap to edit"
        sx={{
          alignSelf: 'stretch',
          flex: 1,
          minWidth: 0,
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          textAlign: 'left',
          px: 1.25,
          py: 0.75,
          minHeight: 52,
          overflowWrap: 'anywhere',
        }}
      >
        <Typography variant="body2" color={v.trim() ? 'text.primary' : 'text.disabled'}>
          {v.trim() || 'empty'}
        </Typography>
        {changed(s, f, k) && old.trim() && (
          <Typography
            variant="caption"
            color="text.secondary"
            component="div"
            sx={{ textDecoration: 'line-through' }}
          >
            {old}
          </Typography>
        )}
      </ButtonBase>
      {isChanged && <Box className="tm-keep">{keep}</Box>}
    </Box>
  );
}

function subLine(s: TmState, f: TmFile): React.ReactNode {
  const p = s.pair[f.key];
  const has = hasChanges(s, f);
  const w = warnFor(s, f);
  const note = s.note[f.key];
  if (s.status[f.key] === 'failed') {
    return (
      <Typography variant="caption" color="error">
        {note}
      </Typography>
    );
  }
  if (w) {
    return (
      <Typography variant="caption" color="warning.main" sx={{ display: 'flex', gap: 0.5 }}>
        <Icon icon={warningIcon} width={14} style={{ flexShrink: 0, marginTop: 2 }} />
        {w}
      </Typography>
    );
  }
  if (!p && !has) {
    return (
      <Typography variant="caption" color={note ? 'error' : 'text.secondary'}>
        {note || 'Not looked up yet'}
      </Typography>
    );
  }
  // The IDs have no column, so a row changing only them would look like it changes nothing.
  const idsOnly = has && p && !coverNew(s, f) && !SHOWN_FIELDS.some(([k]) => changed(s, f, k));
  return (
    <Typography variant="caption" color="text.secondary">
      {!has
        ? 'No changes'
        : p
          ? `Matched ${HOW[p.how].by}${idsOnly ? ' · only MusicBrainz IDs change' : ''}`
          : 'Typed by you'}
    </Typography>
  );
}

export function filterCounts(s: TmState): Record<Filter, number> {
  const out: Record<Filter, number> = { all: s.files.length, ready: 0, look: 0, same: 0, none: 0 };
  for (const f of s.files) out[category(s, f)]++;
  return out;
}

/**
 * Groups by what's left to do: releases with changes and your typed edits first, then
 * releases already up to date, then the files not matched.
 */
function buildRows(s: TmState, filter: Filter): Row[] {
  const show = (f: TmFile) => filter === 'all' || category(s, f) === filter;
  const byKey = new Map(s.files.map(f => [f.key, f]));
  const toDo: Row[][] = [];
  const upToDate: Row[][] = [];
  const section = (group: Row & { kind: 'group' }, files: TmFile[]): Row[] => [
    group,
    ...files.map((f, i): Row => ({ id: f.key, kind: 'file', f, striped: i % 2 === 1 })),
  ];
  for (const rel of s.loaded) {
    const all = onRel(s, rel)
      .map(k => byKey.get(k))
      .filter((f): f is TmFile => !!f);
    const shown = all.filter(show);
    if (!shown.length) continue;
    const r = s.rels[rel];
    const tickable = all.filter(f => hasChanges(s, f));
    const rows = section(
      {
        id: `rel:${rel}`,
        kind: 'group',
        title: r.title,
        sub: `${r.artist} · ${relMeta(r)}`,
        release: r,
        tickable,
        count: all.length,
      },
      shown
    );
    (tickable.length ? toDo : upToDate).push(rows);
  }
  const hand = s.files.filter(f => !s.pair[f.key] && hasChanges(s, f)).filter(show);
  if (hand.length) {
    toDo.push(
      section(
        {
          id: 'hand',
          kind: 'group',
          title: 'Typed by you',
          sub: 'Not matched with a release; only your edits are written',
          tickable: hand,
        },
        hand
      )
    );
  }
  const none = s.files.filter(f => category(s, f) === 'none').filter(show);
  const notMatched = none.length
    ? [
        section(
          {
            id: 'none',
            kind: 'group',
            title: 'Not matched',
            sub: 'Not written. Tap a cell to type tags, or open them to search.',
            tickable: [],
            open: none.map(f => f.key),
          },
          none
        ),
      ]
    : [];
  return [...toDo, ...upToDate, ...notMatched].flat();
}

type GroupRow = Extract<Row, { kind: 'group' }>;

const GROUP_H = 60;

const endSx = { display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 } as const;

/**
 * A group row's content. In the table both ends stick to its visible edges while it
 * scrolls sideways; the cell has no padding of its own, so they stick from the start
 * rather than sliding a few pixels first.
 */
function GroupHeader(props: {
  row: GroupRow;
  s: TmState;
  inGrid?: boolean;
  onTickGroup: ReviewProps['onTickGroup'];
  onShow: ReviewProps['onShow'];
}) {
  const { row, s } = props;
  const pin = (side: 'left' | 'right') => (props.inGrid ? { position: 'sticky', [side]: 0 } : {});
  const allT = row.tickable.length > 0 && row.tickable.every(f => included(s, f));
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', height: '100%' }}>
      <Box sx={{ ...endSx, ...pin('left'), flexShrink: 1, pl: 1.25 }}>
        {row.tickable.length ? (
          <Checkbox
            checked={allT}
            onChange={() =>
              props.onTickGroup(
                row.tickable.map(f => f.key),
                !allT
              )
            }
            inputProps={{ 'aria-label': 'Tick or untick the whole group' }}
            sx={{ p: 1.25 }}
          />
        ) : (
          <Box sx={{ width: 44, flexShrink: 0 }} />
        )}
        {row.release && <Cover release={row.release} size={40} />}
        <Typography sx={{ fontWeight: 600, flexShrink: 0 }}>{row.title}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap sx={{ minWidth: 0 }}>
          {row.sub}
        </Typography>
      </Box>
      <Box sx={{ flex: 1 }} />
      <Box sx={{ ...endSx, ...pin('right'), flexShrink: 0, pr: 1.25 }}>
        {row.release && !row.tickable.length && (
          <UpToDateTag title="Every file on this release already has its tags. Nothing to write." />
        )}
        {row.count != null && (
          <Typography variant="body2" color="text.secondary">
            {plural(row.count, 'file')}
          </Typography>
        )}
        {row.open && <Button onClick={() => props.onShow(row.open!)}>Open them</Button>}
      </Box>
    </Box>
  );
}

const reviewGridSx: SxProps<Theme> = {
  ...(GRID_SX as object),
  // A cell clips its content, which makes it the box sticky works within; the group
  // row's ends have to stick to the table's own scroller instead.
  '& .MuiDataGrid-cell.tm-span': { overflow: 'visible', p: 0 },
  // Tall rows (a wrapped warning) keep their cells centred.
  '& .MuiDataGrid-cell': { borderBottom: 0, display: 'flex', alignItems: 'center' },
  '& .MuiDataGrid-row': { cursor: 'default' },
  '& .tm-field': { p: 0 },
  '& .tm-chg': { bgcolor: changedBg },
  '& .tm-you': { bgcolor: editedBg },
  '& .tm-off .MuiDataGrid-cell': { opacity: 0.55 },
  '& .tm-group, & .tm-group:hover': {
    bgcolor: (theme: Theme) => theme.palette.surfaces.listHeader,
  },
  '& .MuiDataGrid-row:hover .tm-chg': {
    bgcolor: (theme: Theme) => alpha(theme.palette.warning.main, 0.2),
  },
};

const reviewGridWideSx: SxProps<Theme> = {
  ...(reviewGridSx as object),
  '& .MuiDataGrid-scrollbar--horizontal': { display: 'block' },
};

export default function ReviewStep(props: ReviewProps) {
  const { s, filter, playing } = props;
  const [fieldsAnchor, setFieldsAnchor] = useState<HTMLElement | null>(null);
  const counts = filterCounts(s);
  const policy = s.policy.replace ? 'both' : s.policy.add ? 'add' : 'none';
  const more = moreTagsOn(s);
  const ids = idsOn(s);
  const menuFields = more ? SHOWN_FIELDS : FIELDS;
  const skipped = menuFields.filter(([k]) => s.skip.includes(k)).length;
  const rows = useMemo(() => buildRows(s, filter), [s, filter]);

  const columns = useMemo<GridColDef<Row>[]>(() => {
    const fieldCol = ([k, label]: [Field, string]): GridColDef<Row> => ({
      field: k,
      headerName: ALBUM_FIELDS.has(k) ? `${label} (release)` : label,
      description: ALBUM_FIELDS.has(k)
        ? 'An edit here applies to every file on the release'
        : undefined,
      flex: COL[k]?.flex ?? 1,
      minWidth: (more ? COL[k]?.wide : COL[k]?.min) ?? 104,
      sortable: false,
      cellClassName: p => {
        const row = p.row;
        if (row.kind !== 'file') return '';
        const tint = edited(s, row.f.key, k) ? 'tm-you' : changed(s, row.f, k) ? 'tm-chg' : '';
        return `tm-field ${tint}`;
      },
      renderCell: p =>
        p.row.kind === 'file' ? (
          <Cell s={s} f={p.row.f} k={k} onEdit={props.onEdit} onKeep={props.onKeep} />
        ) : null,
    });
    const fieldCols = FIELDS.map(fieldCol);
    // After Cover, so turning them on doesn't push the cover off to the far right.
    const moreCols = MORE_FIELDS.map(c => ({ ...fieldCol(c), minWidth: 150 }));
    return [
      {
        field: 'tick',
        headerName: '',
        width: 56,
        sortable: false,
        // A group header is one cell across the whole table.
        colSpan: (_v, row) => (row.kind === 'group' ? COLUMN_COUNT : 1),
        cellClassName: p => (p.row.kind === 'group' ? 'tm-span' : ''),
        renderCell: p => {
          const row = p.row;
          if (row.kind === 'group') {
            return (
              <GroupHeader
                row={row}
                s={s}
                inGrid
                onTickGroup={props.onTickGroup}
                onShow={props.onShow}
              />
            );
          }
          return hasChanges(s, row.f) ? (
            <Checkbox
              checked={included(s, row.f)}
              onChange={() => props.onTick(row.f.key)}
              inputProps={{ 'aria-label': `Write ${row.f.name}` }}
              sx={{ p: 1.25 }}
            />
          ) : null;
        },
      },
      {
        field: 'play',
        headerName: '',
        width: 56,
        sortable: false,
        renderCell: p => {
          const row = p.row;
          if (row.kind !== 'file') return null;
          return (
            <PlayButton playing={playing === row.f.key} onClick={() => props.onPlay(row.f.key)} />
          );
        },
      },
      {
        field: 'file',
        headerName: 'File',
        flex: 1.6,
        minWidth: 200,
        sortable: false,
        renderCell: p => {
          const row = p.row;
          if (row.kind !== 'file') return null;
          return (
            <Box sx={{ minWidth: 0, py: 1 }}>
              <ButtonBase
                onClick={() => props.onShow([row.f.key])}
                title="Show where it came from"
                sx={{ display: 'block', textAlign: 'left', maxWidth: '100%' }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 500,
                    overflowWrap: 'anywhere',
                    '&:hover': { textDecoration: 'underline' },
                  }}
                >
                  {row.f.name}
                </Typography>
              </ButtonBase>
              {/* Wrapped in full: touch has no hover tooltip to read a cut-off warning. */}
              {subLine(s, row.f)}
            </Box>
          );
        },
      },
      ...fieldCols,
      {
        field: 'cover',
        headerName: 'Cover',
        width: 124,
        sortable: false,
        cellClassName: p => (p.row.kind === 'file' && coverNew(s, p.row.f) ? 'tm-chg' : ''),
        renderCell: p => {
          const row = p.row;
          if (row.kind !== 'file') return null;
          const f = row.f;
          const pr = s.pair[f.key];
          const cn = coverNew(s, f);
          const tile =
            cn && pr ? (
              <Cover release={s.rels[pr.rel]} size={36} />
            ) : (
              <FileCover file={f} size={36} />
            );
          if (!pr) return tile;
          return (
            <ButtonBase
              onClick={() => props.onToggleCover(f.key)}
              title="Tap to switch between the release cover and the current one"
              sx={{ flexDirection: 'column', alignItems: 'flex-start', gap: 0.25, p: 0.5 }}
            >
              {tile}
              {/* "replaces cover" only when there was one to replace. */}
              {(!cn || f.hasCover) && (
                <Typography variant="caption" color="text.secondary">
                  {cn ? 'replaces cover' : 'kept'}
                </Typography>
              )}
            </ButtonBase>
          );
        },
      },
      ...moreCols,
    ];
    // The handlers are stable callbacks from the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, playing]);

  // The grid owns its scroller; the app's floating rail drives it, as in the library.
  const hostRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const [scrollerFound, setScrollerFound] = useState(false);
  useEffect(() => {
    scrollerRef.current =
      hostRef.current?.querySelector<HTMLElement>('.MuiDataGrid-virtualScroller') ?? null;
    setScrollerFound(!!scrollerRef.current);
  }, [rows.length]);

  // The table only renders rows near the view, so a group row can't stick once it's
  // gone. Every group header sits in one strip behind a header-sized window instead,
  // moved in the scroll handler itself: no re-render lag, and the push is the strip.
  const groupAt = useMemo(() => rows.flatMap((r, i) => (r.kind === 'group' ? [i] : [])), [rows]);
  const clipRef = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const host = hostRef.current;
    const clip = clipRef.current;
    const strip = stripRef.current;
    if (!el || !host || !clip || !strip) return;
    const sync = () => {
      const head = host.querySelector('.MuiDataGrid-columnHeaders');
      if (!head) return;
      const viewTop = head.getBoundingClientRect().bottom;
      clip.style.top = `${viewTop - host.getBoundingClientRect().top}px`;
      let first = -1;
      const at = new Map<number, DOMRect>();
      for (const r of el.querySelectorAll<HTMLElement>('.MuiDataGrid-row[data-rowindex]')) {
        const i = Number(r.dataset.rowindex);
        const rect = r.getBoundingClientRect();
        at.set(i, rect);
        if (rect.bottom > viewTop + 0.5 && (first < 0 || i < first)) first = i;
      }
      // Rows not drawn yet, mid fast scroll: keep what's shown until they are.
      if (first < 0) return;
      const k = groupAt.filter(i => i <= first).length - 1;
      const own = k >= 0 ? at.get(groupAt[k]) : undefined;
      if (k < 0 || (own && own.top >= viewTop - 0.5)) {
        clip.style.visibility = 'hidden';
        return;
      }
      const next = at.get(groupAt[k + 1]);
      const shift = next ? Math.min(0, next.top - viewTop - GROUP_H) : 0;
      strip.style.transform = `translateY(${shift - k * GROUP_H}px)`;
      clip.style.visibility = 'visible';
    };
    sync();
    el.addEventListener('scroll', sync, { passive: true });
    return () => el.removeEventListener('scroll', sync);
  }, [scrollerFound, groupAt]);

  const chips: [Filter, string][] = [
    ['all', 'All'],
    ['ready', 'Ready'],
    ['look', 'Needs a look'],
    ['none', 'Not matched'],
    ['same', 'No changes'],
  ];
  const swatch = (bg: (t: Theme) => string) => (
    <Box
      component="i"
      sx={{ width: 14, height: 14, borderRadius: 0.25, bgcolor: bg, display: 'inline-block' }}
    />
  );

  return (
    <Box sx={{ ...(paneSx as object), flex: 1 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 1,
          px: 2,
          py: 1.25,
        }}
      >
        {chips.map(([f, label]) => (
          <Chip
            key={f}
            label={`${label} ${counts[f]}`}
            color={filter === f ? 'primary' : 'default'}
            variant={filter === f ? 'filled' : 'outlined'}
            onClick={() => props.onFilter(f)}
          />
        ))}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            ml: 1,
            color: 'text.secondary',
            fontSize: 13,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {swatch(changedBg)}Changes
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {swatch(editedBg)}Edited by you
          </Box>
        </Box>
        {/* One group pushed right: short of room it moves down whole, not one switch alone. */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 'auto' }}>
          <Typography variant="body2" color="text.secondary">
            Covers
          </Typography>
          <Select
            value={policy}
            onChange={e => {
              const v = e.target.value;
              props.onPolicy({ add: v !== 'none', replace: v === 'both' });
            }}
            sx={{ height: 44, minWidth: 240 }}
          >
            <MenuItem value="add">Add where a file has none</MenuItem>
            <MenuItem value="both">Add, and replace existing</MenuItem>
            <MenuItem value="none">Leave covers as they are</MenuItem>
          </Select>
          <Button
            endIcon={<Icon icon={chevronDownIcon} width={16} />}
            onClick={e => setFieldsAnchor(e.currentTarget)}
          >
            Fields
            {skipped ? ` (${menuFields.length - skipped} of ${menuFields.length})` : ''}
          </Button>
          <Menu anchorEl={fieldsAnchor} open={!!fieldsAnchor} onClose={() => setFieldsAnchor(null)}>
            <ListSubheader sx={{ lineHeight: 1.4, py: 1, maxWidth: 320, whiteSpace: 'normal' }}>
              Fields taken from MusicBrainz. An unticked field keeps the file&apos;s current value;
              your own edits are still written.
            </ListSubheader>
            {menuFields.flatMap(([k, label], i) => [
              ...(i === FIELDS.length ? [<ListSubheader key="more">More tags</ListSubheader>] : []),
              <MenuItem key={k} onClick={() => props.onSkip([k], !s.skip.includes(k))}>
                <ListItemIcon>
                  <Checkbox checked={!s.skip.includes(k)} sx={{ p: 0 }} tabIndex={-1} />
                </ListItemIcon>
                <ListItemText primary={label} />
              </MenuItem>,
            ])}
          </Menu>
          <FormControlLabel
            sx={{ m: 0, gap: 1.5 }}
            title="Genre, composer, label and the other tags past the main seven. Off keeps what the files have now."
            control={
              <XTSwitch
                checked={more}
                onChange={e => {
                  props.onSkip(MORE_KEYS, !e.target.checked);
                  setTagManagerWrites({ tagManagerMoreTags: e.target.checked });
                }}
              />
            }
            label="Write more tags"
          />
          <FormControlLabel
            sx={{ m: 0, gap: 1.5 }}
            title="Recording, release, release group and artist IDs. Players and taggers use them to find the release again."
            control={
              <XTSwitch
                checked={ids}
                onChange={e => {
                  props.onSkip(MB_ID_FIELDS, !e.target.checked);
                  setTagManagerWrites({ tagManagerMusicBrainzIds: e.target.checked });
                }}
              />
            }
            label="Write MusicBrainz IDs"
          />
        </Box>
      </Box>
      {/* The rail sits in the padding, so the grid's margins match on both sides. */}
      <Box
        ref={hostRef}
        sx={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          pl: 1,
          pr: `${SCROLLBAR_RAIL}px`,
          pb: 1,
        }}
      >
        {scrollerFound && <FloatingScrollbar targetRef={scrollerRef} hostRef={hostRef} outside />}
        {groupAt.length > 0 && (
          // Clipped at the column headings, so a header pushed up slides under them.
          <Box
            ref={clipRef}
            sx={{
              position: 'absolute',
              left: 8,
              right: SCROLLBAR_RAIL,
              height: GROUP_H,
              overflow: 'hidden',
              visibility: 'hidden',
              zIndex: 4,
            }}
          >
            <Box ref={stripRef}>
              {groupAt.map(i => (
                <Box
                  key={rows[i].id}
                  sx={{ height: GROUP_H, bgcolor: theme => theme.palette.surfaces.listHeader }}
                >
                  <GroupHeader
                    row={rows[i] as GroupRow}
                    s={s}
                    onTickGroup={props.onTickGroup}
                    onShow={props.onShow}
                  />
                </Box>
              ))}
            </Box>
          </Box>
        )}
        {rows.length ? (
          <DataGrid
            rows={rows}
            columns={columns}
            // 0 even when wide: any size reserves a right-hand strip for the vertical bar the
            // floating rail replaces. The sideways bar is drawn at least 14px tall anyway.
            scrollbarSize={0}
            columnVisibilityModel={more ? {} : MORE_HIDDEN}
            columnHeaderHeight={40}
            // The default 150px flashes empty space on a quick scroll.
            rowBufferPx={600}
            getRowHeight={({ model }) => ((model as Row).kind === 'group' ? GROUP_H : 'auto')}
            getEstimatedRowHeight={() => 64}
            getRowClassName={p => {
              const row = p.row;
              if (row.kind === 'group') return 'tm-group';
              const off = hasChanges(s, row.f) && !included(s, row.f);
              return [row.striped ? 'xt-row--striped' : '', off ? 'tm-off' : ''].join(' ');
            }}
            disableRowSelectionOnClick
            disableColumnMenu
            // One page holding every row; the patched page-size cap allows it, as in LibraryTable.
            paginationModel={{ page: 0, pageSize: Math.max(rows.length, 1) }}
            hideFooter
            sx={more ? reviewGridWideSx : reviewGridSx}
          />
        ) : (
          <Typography color="text.secondary" sx={{ p: 3.5, textAlign: 'center' }}>
            Nothing here.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
