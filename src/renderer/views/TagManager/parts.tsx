import React, { useEffect, useState } from 'react';
import { alpha, Box, Chip, CircularProgress, Tooltip, type Theme } from '@mui/material';
import { Icon } from '@iconify/react';
import chevronDownIcon from '@iconify/icons-fluent/chevron-down-20-regular';
import imageIcon from '@iconify/icons-fluent/image-24-regular';
import warningIcon from '@iconify/icons-fluent/warning-16-filled';
import checkCircleIcon from '@iconify/icons-fluent/checkmark-circle-16-filled';
import type { Release, ReleaseSummary } from '../../../main/utils/tagLookup';
import { getCoverArtLookup } from '../../utils/LocStoreUtil';
import { DEFAULT_AA } from '../../../config/constants';
import { coverRadius } from '../../styles/listSx';
import {
  anyEdits,
  hasChanges,
  HOW,
  plural,
  warnFor,
  type How,
  type TmFile,
  type TmState,
} from './model';
import { DRILL_EASE, FOLD_MS } from './sx';
import { coverUrl } from './files';

/** One chevron that turns as its section folds, rather than two icons swapping. */
export function FoldChevron({ open }: { open: boolean }) {
  return (
    <Icon
      icon={chevronDownIcon}
      width={24}
      style={{
        transition: `transform ${FOLD_MS}ms ${DRILL_EASE}`,
        transform: open ? undefined : 'rotate(-90deg)',
      }}
    />
  );
}

/** "2004 · CD · GB · 12 tracks" */
export function relMeta(r: ReleaseSummary & { type?: string }): string {
  return [r.date.slice(0, 4), r.type, r.format, r.country, plural(r.trackCount, 'track')]
    .filter(Boolean)
    .join(' · ');
}

// Read once: the setting comes over a synchronous IPC call, too slow for every thumbnail.
let coversOn: boolean | null = null;
/** After the lookups prompt, which can switch covers on. */
export const refreshCoversOn = () => {
  coversOn = getCoverArtLookup();
};

export const tileSx = (size: number) => ({
  width: size,
  height: size,
  flexShrink: 0,
  // A tenth of the side, the play bar cover's proportion; the full cover radius on a
  // 40px thumbnail rounds it nearly into a circle.
  borderRadius: (theme: Theme) => `${Math.min(coverRadius(theme), Math.round(size / 10))}px`,
  overflow: 'hidden',
});

/**
 * The Cover Art Archive's thumbnail. Only fetched with covers switched on in
 * Online Lookups; otherwise, or when it has none, the library's placeholder.
 */
export function Cover({
  release,
  size = 44,
}: {
  release?: Release | ReleaseSummary;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  coversOn ??= getCoverArtLookup();
  const show = !!release && coversOn && !failed;
  return (
    <Box sx={tileSx(size)}>
      <img
        src={show ? `https://coverartarchive.org/release/${release.id}/front-250` : DEFAULT_AA}
        alt=""
        loading="lazy"
        width={size}
        height={size}
        style={{ objectFit: 'cover', display: 'block' }}
        onError={() => setFailed(true)}
      />
    </Box>
  );
}

/** The cover embedded in the file; Cover is the release's. */
export function FileCover({ file, size = 44 }: { file: TmFile; size?: number }) {
  const { key, path, hasCover: has } = file;
  const [art, setArt] = useState<{ key: number; url: string | null }>();
  useEffect(() => {
    if (!has) return;
    let live = true;
    void coverUrl(key, path).then(url => live && setArt({ key, url }));
    return () => {
      live = false;
    };
  }, [key, path, has]);
  const url = art?.key === key ? art.url : null;
  if (url) {
    return (
      <Box sx={tileSx(size)} title="The file's own cover">
        <img
          src={url}
          alt=""
          width={size}
          height={size}
          style={{ objectFit: 'cover', display: 'block' }}
          onError={() => setArt({ key, url: null })}
        />
      </Box>
    );
  }
  return (
    <Box
      title={has ? "The file's own cover" : 'No cover'}
      sx={{
        ...tileSx(size),
        display: 'grid',
        placeItems: 'center',
        fontSize: 11,
        color: 'text.secondary',
        bgcolor: theme => alpha(theme.palette.text.primary, has ? 0.1 : 0.04),
        border: has ? 0 : '1px dashed',
        borderColor: theme => alpha(theme.palette.text.primary, 0.2),
      }}
    >
      {has ? <Icon icon={imageIcon} width={Math.round(size * 0.5)} /> : 'none'}
    </Box>
  );
}

type Tone = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error';

/** A filled, tinted label: more contrast on the dark surfaces than an outline. */
export function Tag(props: {
  tone: Tone;
  label: string;
  icon?: React.ReactElement;
  title?: string;
}) {
  const chip = (
    <Chip
      size="small"
      icon={props.icon}
      label={props.label}
      sx={{
        flexShrink: 0,
        fontWeight: 500,
        bgcolor: theme => alpha(theme.palette[props.tone].main, 0.18),
        color: theme =>
          theme.palette.mode === 'dark'
            ? theme.palette[props.tone].light
            : theme.palette[props.tone].dark,
        '& .MuiChip-icon': { color: 'inherit' },
      }}
    />
  );
  return props.title ? <Tooltip title={props.title}>{chip}</Tooltip> : chip;
}

const HOW_TONE: Record<How, Tone> = {
  audio: 'success',
  title: 'info',
  number: 'info',
  length: 'warning',
  manual: 'secondary',
};

export function StatusChip({ s, f }: { s: TmState; f: TmFile }) {
  const st = s.status[f.key];
  if (st === 'busy') {
    return (
      <Tag
        tone="primary"
        label="Looking up"
        icon={<CircularProgress size={12} color="inherit" />}
      />
    );
  }
  if (st === 'notfound') return <Tag tone="error" label="Not found" />;
  if (st === 'dup') return <Tag tone="warning" label="Duplicate?" />;
  if (st === 'failed') return <Tag tone="error" label="Not written" />;
  if (anyEdits(s, f.key)) return <Tag tone="secondary" label="Edited" />;
  return null;
}

/** Nothing to write: the file, or every file on a release, already has these tags. */
export function UpToDateTag({ title }: { title: string }) {
  return (
    <Tag
      tone="success"
      label="Up to date"
      title={title}
      icon={<Icon icon={checkCircleIcon} width={14} />}
    />
  );
}

/** How a matched file was paired, "Up to date" when that changes nothing, or "Check". */
export function HowChip({ s, f }: { s: TmState; f: TmFile }) {
  const p = s.pair[f.key];
  if (!p) return <StatusChip s={s} f={f} />;
  if (!hasChanges(s, f)) {
    return (
      <UpToDateTag
        title={`Matched ${HOW[p.how].by}. Its tags already match this release; nothing to write.`}
      />
    );
  }
  const w = warnFor(s, f);
  if (w) {
    return (
      <Tag tone="warning" label="Check" title={w} icon={<Icon icon={warningIcon} width={14} />} />
    );
  }
  return <Tag tone={HOW_TONE[p.how]} label={HOW[p.how].label} title={HOW[p.how].tip} />;
}
