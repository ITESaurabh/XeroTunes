import React, { useRef } from 'react';
import {
  alpha,
  Box,
  Button,
  FormControlLabel,
  ButtonBase,
  IconButton,
  InputBase,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import FloatingScrollbar from '../../components/FloatingScrollbar';
import XTSwitch from '../../components/XTSwitch';
import { Icon } from '@iconify/react';
import undoIcon from '@iconify/icons-fluent/arrow-undo-20-regular';
import globeIcon from '@iconify/icons-fluent/globe-24-regular';
import searchIcon from '@iconify/icons-fluent/search-24-regular';
import warningIcon from '@iconify/icons-fluent/warning-16-filled';
import playIcon from '@iconify/icons-fluent/play-24-filled';
import checkIcon from '@iconify/icons-fluent/checkmark-20-regular';
import type { HeardFile } from '../../../main/utils/tagLookup';
import {
  changed,
  coverNew,
  curVal,
  edited,
  FIELDS,
  MORE_FIELDS,
  HOW,
  mmss,
  newVal,
  same,
  trackLabel,
  trackOf,
  warnFor,
  type Field,
  type TmState,
} from './model';
import { Cover, FileCover, relMeta, Tag, tileSx } from './parts';
import { changedBg, editedBg, fieldSx } from './sx';

const lineSx = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;

/** One tag per row, each row its own grid so a changed row's tint is one band. */
const rowGridSx = {
  display: 'grid',
  gridTemplateColumns: '112px minmax(120px, 0.9fr) 24px minmax(200px, 1.4fr) 112px 96px',
  alignItems: 'center',
  columnGap: 1,
  px: 1,
};

/** Committed on blur or Enter, so typing doesn't re-render the panes per key. */
function FieldInput(props: {
  value: string;
  placeholder?: string;
  label: string;
  onCommit: (v: string) => void;
}) {
  return (
    <InputBase
      key={props.value}
      defaultValue={props.value}
      placeholder={props.placeholder}
      inputProps={{ 'aria-label': props.label }}
      onBlur={e => {
        if (e.target.value !== props.value) props.onCommit(e.target.value);
      }}
      onKeyDown={e => {
        const el = e.target as HTMLInputElement;
        if (e.key === 'Enter') el.blur();
        if (e.key === 'Escape') {
          el.value = props.value;
          el.blur();
        }
      }}
      sx={fieldSx}
    />
  );
}

interface TagPanelProps {
  s: TmState;
  keys: number[];
  heardOf: (key: number) => HeardFile | undefined;
  onEdit: (keys: number[], k: Field, v: string) => void;
  onKeep: (keys: number[], k: Field) => void;
  onUseMb: (keys: number[], k: Field) => void;
  onCover: (keys: number[], on: boolean) => void;
  onFindTrack: (key: number) => void;
  onPlay: (key: number) => void;
  onMoveHeard: (key: number, releaseId: string) => void;
}

function differ(vals: string[]) {
  return `${new Set(vals.map(v => v.trim())).size} different`;
}

export default function TagPanel(props: TagPanelProps) {
  const { s, keys } = props;
  const [tab, setTab] = React.useState<'main' | 'more'>('main');
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const wanted = new Set(keys);
  const files = s.files.filter(f => wanted.has(f.key));
  if (!files.length) {
    return (
      <Box sx={{ p: 1.75 }}>
        <Typography sx={{ fontWeight: 600 }}>Tags</Typography>
        <Typography variant="body2" color="text.secondary">
          Select files to see and edit their tags.
        </Typography>
      </Box>
    );
  }
  const one = files.length === 1 ? files[0] : null;
  const p = one ? s.pair[one.key] : undefined;
  const shownFields: [Field, string][] = tab === 'main' ? FIELDS : MORE_FIELDS;
  const moreChanged = MORE_FIELDS.filter(([k]) => files.some(f => changed(s, f, k))).length;
  const paired = files.filter(f => s.pair[f.key]);
  const r = p && s.rels[p.rel];
  const t = p && trackOf(s, p);
  let line: string;
  if (one) {
    line =
      r && t
        ? `On ${r.title}, track ${trackLabel(r, t)} "${t.title}"${t.duration != null ? ` (${mmss(t.duration)})` : ''}, matched ${HOW[p.how].by}. The file is ${mmss(one.duration)}.`
        : s.note[one.key] || 'Not matched with a release. You can still type tags yourself.';
  } else {
    line = `${paired.length} of ${files.length} matched with a release. Typing in a field changes it for all of them.`;
  }
  const w = one && warnFor(s, one);
  const fileKeys = files.map(f => f.key);
  const pairedKeys = paired.map(f => f.key);

  const allNew = paired.length > 0 && paired.every(f => coverNew(s, f));
  const noneNew = paired.every(f => !coverNew(s, f));
  const rels = [...new Set(paired.map(f => s.pair[f.key].rel))];
  const withArt = files.filter(f => f.hasCover).length;
  const nowCover = one ? (
    <FileCover file={one} size={72} />
  ) : (
    <Box
      sx={{
        ...tileSx(72),
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        fontSize: 11,
        bgcolor: 'action.selected',
        color: 'text.secondary',
      }}
    >
      {withArt} of {files.length} have one
    </Box>
  );
  const heard = one && p ? props.heardOf(one.key) : undefined;
  const alsoOn = heard ? [...new Map(heard.releases.map(x => [x.id, x])).values()].slice(0, 6) : [];

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          px: 2,
          py: 0.75,
          minHeight: 60,
        }}
      >
        <Box sx={{ minWidth: 0, flex: '0 1 auto', maxWidth: '40%' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, ...lineSx }}>
            {one ? one.name : `${files.length} files selected`}
          </Typography>
          {one && (
            <Typography variant="caption" color="text.disabled" component="div" sx={lineSx}>
              {one.folder}
            </Typography>
          )}
        </Box>
        <Typography
          variant="body2"
          color={one && !p && s.note[one.key] ? 'error' : 'text.secondary'}
          sx={{ flex: 1, minWidth: 0, ...lineSx }}
          title={line}
        >
          {line}
        </Typography>
        {one && (
          <Button
            variant="outlined"
            startIcon={<Icon icon={searchIcon} width={18} />}
            onClick={() => props.onFindTrack(one.key)}
          >
            Search for this track
          </Button>
        )}
      </Box>
      {w && one && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            mx: 1.25,
            mb: 0.5,
            pl: 1.5,
            pr: 0.75,
            py: 0.75,
            borderRadius: 0.5,
            bgcolor: theme => alpha(theme.palette.warning.main, 0.14),
            color: 'warning.main',
          }}
        >
          <Icon icon={warningIcon} width={16} />
          <Typography variant="body2" sx={{ flex: 1, minWidth: 0, ...lineSx }} title={w}>
            {w}
          </Typography>
          <Button
            startIcon={<Icon icon={playIcon} width={16} />}
            onClick={() => props.onPlay(one.key)}
          >
            Play it
          </Button>
        </Box>
      )}
      <FloatingScrollbar targetRef={bodyRef} />
      <Box ref={bodyRef} sx={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'auto' }}>
        <Box sx={{ flex: 1, minWidth: 0, px: 1.25, pb: 1.5 }}>
          <Tabs
            value={tab}
            onChange={(_e, v: 'main' | 'more') => setTab(v)}
            sx={{ minHeight: 44, mb: 0.5, '& .MuiTab-root': { minHeight: 44 } }}
          >
            <Tab value="main" label="Tags" />
            <Tab
              value="more"
              label={moreChanged ? `More tags (${moreChanged} changing)` : 'More tags'}
            />
          </Tabs>
          <Box sx={{ ...rowGridSx, minHeight: 32 }}>
            {['', 'Current', '', 'Will be written', 'From', ''].map((h, i) => (
              <Typography key={i} variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {h}
              </Typography>
            ))}
          </Box>
          {shownFields.map(([k, label]) => {
            const cur = files.map(f => curVal(f, k));
            const nv = files.map(f => newVal(s, f, k));
            const curSame = cur.every(v => same(v, cur[0]));
            const nvSame = nv.every(v => same(v, nv[0]));
            const ch = files.some(f => changed(s, f, k));
            const ed = files.some(f => edited(s, f.key, k));
            const src = ed
              ? 'you'
              : paired.length && s.skip.includes(k)
                ? 'kept'
                : paired.length && ch
                  ? 'mb'
                  : null;
            return (
              <Box
                key={k}
                sx={{
                  ...rowGridSx,
                  minHeight: 52,
                  mb: 0.25,
                  borderRadius: 0.5,
                  transition: 'background-color 0.15s',
                  bgcolor: ed ? editedBg : ch ? changedBg : 'transparent',
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {label}
                </Typography>
                <Typography
                  variant="body2"
                  color={curSame && cur[0] ? 'text.primary' : 'text.disabled'}
                  sx={lineSx}
                  title={curSame ? cur[0] : undefined}
                >
                  {curSame ? cur[0] || 'empty' : differ(cur)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {ch ? '→' : ''}
                </Typography>
                <FieldInput
                  label={label}
                  value={nvSame ? nv[0] : ''}
                  placeholder={nvSame ? '' : `Keep ${differ(nv)} values`}
                  onCommit={v => props.onEdit(fileKeys, k, v)}
                />
                <Box>
                  {src === 'you' && <Tag tone="secondary" label="You" />}
                  {src === 'kept' && (
                    <Tag tone="info" label="Kept" title="Turned off on the review step" />
                  )}
                  {src === 'mb' && <Tag tone="primary" label="MusicBrainz" />}
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  {ch && (
                    <Tooltip title="Reset to original">
                      <IconButton
                        aria-label={`Reset ${label.toLowerCase()} to original`}
                        onClick={() => props.onKeep(fileKeys, k)}
                        sx={{ p: 1.25 }}
                      >
                        <Icon icon={undoIcon} width={20} />
                      </IconButton>
                    </Tooltip>
                  )}
                  {ed && paired.length > 0 && (
                    <Tooltip title="Use the MusicBrainz value">
                      <IconButton
                        aria-label={`Use the MusicBrainz ${label.toLowerCase()}`}
                        onClick={() => props.onUseMb(pairedKeys, k)}
                        sx={{ p: 1.25 }}
                      >
                        <Icon icon={globeIcon} width={20} />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
        <Box component="aside" sx={{ width: 260, flexShrink: 0, px: 2, pb: 2 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
            Cover
          </Typography>
          {!paired.length ? (
            <>
              {one && <FileCover file={one} size={72} />}
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Match with a release to get its cover from the Cover Art Archive.
              </Typography>
            </>
          ) : (
            <>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <Box sx={{ textAlign: 'center' }}>
                  {nowCover}
                  <Typography variant="caption" color="text.secondary">
                    Current
                  </Typography>
                </Box>
                {!noneNew && (
                  <>
                    <Typography color="text.secondary">→</Typography>
                    <Box sx={{ textAlign: 'center' }}>
                      {rels.length === 1 ? (
                        <Cover release={s.rels[rels[0]]} size={72} />
                      ) : (
                        <Box
                          sx={{
                            ...tileSx(72),
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: 11,
                            bgcolor: 'action.selected',
                          }}
                        >
                          {rels.length} releases
                        </Box>
                      )}
                      <Typography variant="caption" color="text.secondary">
                        {allNew ? 'Release cover' : 'Mixed'}
                      </Typography>
                    </Box>
                  </>
                )}
              </Box>
              {/* With a mixed selection it shows off; the tile above says Mixed. */}
              <FormControlLabel
                sx={{ m: 0, mb: 0.5, gap: 1.5 }}
                control={
                  <XTSwitch
                    checked={allNew}
                    onChange={e => props.onCover(pairedKeys, e.target.checked)}
                  />
                }
                label="Use release cover"
              />
              <Typography variant="caption" color="text.disabled" component="div">
                Cover Art Archive, 1200 px JPEG
              </Typography>
              {alsoOn.length > 1 && p && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                    This recording is also on
                  </Typography>
                  {alsoOn.map(x => (
                    <ButtonBase
                      key={x.id}
                      onClick={() => props.onMoveHeard(one!.key, x.id)}
                      sx={{
                        width: '100%',
                        minHeight: 48,
                        justifyContent: 'flex-start',
                        gap: 1,
                        p: 0.5,
                        mb: 0.5,
                        borderRadius: 0.5,
                        border: 1,
                        borderColor: x.id === p.rel ? 'primary.main' : 'divider',
                        bgcolor: x.id === p.rel ? 'surfaces.selection' : undefined,
                        textAlign: 'left',
                      }}
                    >
                      <Cover release={x} size={34} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={lineSx}>
                          {x.title}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          component="div"
                          sx={lineSx}
                        >
                          {relMeta(x)}
                        </Typography>
                      </Box>
                      {x.id === p.rel && <Icon icon={checkIcon} width={18} />}
                    </ButtonBase>
                  ))}
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
