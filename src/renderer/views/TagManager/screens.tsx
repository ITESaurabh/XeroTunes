import React, { useRef } from 'react';
import { alpha, Box, Button, CircularProgress, Typography } from '@mui/material';
import { motion } from 'motion/react';
import { Icon } from '@iconify/react';
import checkCircleIcon from '@iconify/icons-fluent/checkmark-circle-48-filled';
import warningIcon from '@iconify/icons-fluent/warning-48-filled';
import checkIcon from '@iconify/icons-fluent/checkmark-16-regular';
import flashIcon from '@iconify/icons-fluent/flash-24-filled';
import type { Writing, WriteResult } from './useTagManager';
import { plural, type TmFile } from './model';
import FloatingScrollbar from '../../components/FloatingScrollbar';
import { paneSx } from './sx';

const boxSx = {
  ...(paneSx as object),
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  overflow: 'auto',
};
// Auto margins centre it in the pane, and still let a long list of failures scroll
// from its top, which justify-content: center would cut off.
const innerSx = { width: '100%', maxWidth: 760, m: 'auto', px: 3, py: 4 } as const;

function timeLeft(W: Writing): string {
  if (W.stage !== 'tags' || W.done < 3) return '';
  const s = (((Date.now() - W.tagStart) / W.done) * (W.total - W.done)) / 1000;
  return s < 10
    ? ' · a few seconds left'
    : s < 60
      ? ` · about ${Math.ceil(s / 5) * 5} seconds left`
      : ` · about ${Math.round(s / 60)} min left`;
}

function Stage(props: {
  state: 'done' | 'now' | 'later';
  n: number;
  title: string;
  sub: string;
  now?: string;
}) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        gap: 1.5,
        py: 1,
        color: props.state === 'later' ? 'text.disabled' : 'text.primary',
      }}
    >
      <Box
        sx={{
          width: 24,
          height: 24,
          flexShrink: 0,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          border: props.state === 'later' ? 2 : 0,
          borderColor: 'divider',
          bgcolor: props.state === 'done' ? 'success.main' : undefined,
          color: props.state === 'done' ? 'success.contrastText' : 'primary.main',
          fontSize: 12,
        }}
      >
        {props.state === 'done' ? (
          <Icon icon={checkIcon} width={14} />
        ) : props.state === 'now' ? (
          <CircularProgress size={18} />
        ) : (
          props.n
        )}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {props.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {props.sub}
        </Typography>
        {props.now && (
          <Typography
            variant="caption"
            color="primary.main"
            component="div"
            sx={{
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 460,
            }}
          >
            {props.now}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/** Writing is slow, so it gets its own screen; a file is never left half written. */
export function WritingScreen(props: { W: Writing; current?: TmFile; onStop: () => void }) {
  const { W } = props;
  const ref = useRef<HTMLDivElement | null>(null);
  const pct = Math.round(
    100 * (W.coversTotal ? 0.1 * (W.coversDone / W.coversTotal) : 0.1) +
      80 * (W.total ? W.done / W.total : 1) +
      (W.stage === 'library' ? 5 : 0)
  );
  const order = ['covers', 'tags', 'library'];
  const state = (key: string) => {
    const at = order.indexOf(W.stage);
    const mine = order.indexOf(key);
    return mine < at ? 'done' : mine === at ? 'now' : 'later';
  };
  const first = W.coversTotal ? 2 : 1;
  return (
    <Box ref={ref} sx={boxSx}>
      <FloatingScrollbar targetRef={ref} />
      <Box sx={{ ...innerSx, textAlign: 'center' }}>
        <Box sx={{ position: 'relative', display: 'inline-flex', mb: 2 }}>
          <CircularProgress
            variant="determinate"
            value={Math.min(pct, 100)}
            size={96}
            thickness={5}
          />
          <Typography
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              fontWeight: 700,
              fontSize: 18,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {Math.min(pct, 100)}%
          </Typography>
        </Box>
        <Typography variant="h5" sx={{ mb: 2 }}>
          {W.stop ? 'Stopping after this file…' : `Writing tags to ${plural(W.total, 'file')}`}
        </Typography>
        <Box
          component="ol"
          sx={{ listStyle: 'none', p: 0, mx: 'auto', mb: 2.5, maxWidth: 520, textAlign: 'left' }}
        >
          {W.coversTotal > 0 && (
            <Stage
              state={state('covers')}
              n={1}
              title="Getting covers"
              sub={`${W.coversDone} of ${plural(W.coversTotal, 'release')}`}
            />
          )}
          <Stage
            state={state('tags')}
            n={first}
            title="Writing tags"
            sub={`${W.done} of ${plural(W.total, 'file')}${timeLeft(W)}`}
            now={W.stage === 'tags' ? props.current?.name : undefined}
          />
          {W.inLibrary && (
            <Stage state={state('library')} n={first + 1} title="Updating the library" sub="" />
          )}
        </Box>
        <Button variant="outlined" disabled={W.stop || W.stage !== 'tags'} onClick={props.onStop}>
          {W.stop ? 'Stopping…' : 'Stop after this file'}
        </Button>
      </Box>
    </Box>
  );
}

export function DoneScreen(props: {
  result: WriteResult;
  left: number;
  unwritten: number;
  free: number;
  failed: TmFile[];
  notes: Record<number, string>;
  onRetry: () => void;
  onReview: () => void;
  onAuto: () => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const { result } = props;
  const head = !result.written
    ? 'Nothing was written'
    : result.stopped
      ? `Stopped after ${plural(result.written, 'file')}`
      : `Wrote tags to ${plural(result.written, 'file')}`;
  const ref = useRef<HTMLDivElement | null>(null);
  return (
    <Box ref={ref} sx={boxSx}>
      <FloatingScrollbar targetRef={ref} />
      <Box sx={innerSx}>
        <Box
          component={motion.div}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 18 }}
          sx={{
            width: 88,
            height: 88,
            mx: 'auto',
            mb: 2,
            display: 'grid',
            placeItems: 'center',
            color: result.written ? 'success.main' : 'warning.main',
          }}
        >
          <Icon icon={result.written ? checkCircleIcon : warningIcon} width={88} />
        </Box>
        <Typography variant="h4" sx={{ textAlign: 'center' }}>
          {head}
        </Typography>
        <Typography color="text.secondary" sx={{ textAlign: 'center', mt: 0.75, mb: 3 }}>
          {[
            props.left ? `${plural(props.left, 'file')} still need tags.` : '',
            result.noCover
              ? `The Cover Art Archive had no cover for ${plural(result.noCover, 'file')}, so ${result.noCover === 1 ? 'it was' : 'they were'} written without one.`
              : '',
            result.reindexed
              ? ''
              : 'The library was busy and will show the new tags after its next scan.',
          ]
            .filter(Boolean)
            .join(' ')}
        </Typography>
        {props.failed.length > 0 && (
          <Box
            sx={{
              mb: 2.25,
              p: 2,
              borderRadius: 0.5,
              bgcolor: theme => alpha(theme.palette.error.main, 0.1),
            }}
          >
            <Typography color="error" sx={{ fontWeight: 600 }}>
              {plural(props.failed.length, 'file')} couldn&apos;t be written
            </Typography>
            {props.failed.map(f => (
              <Box key={f.key} sx={{ py: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {f.name}
                </Typography>
                <Typography variant="caption" color="error">
                  {props.notes[f.key]}
                </Typography>
              </Box>
            ))}
            <Button variant="outlined" onClick={props.onRetry} sx={{ mt: 1 }}>
              Try again
            </Button>
          </Box>
        )}
        <Box sx={{ display: 'flex', gap: 1.25, justifyContent: 'center', flexWrap: 'wrap', mt: 3 }}>
          {props.unwritten ? (
            <Button variant="contained" onClick={props.onReview}>
              Review the {props.unwritten} not written
            </Button>
          ) : props.free ? (
            <Button
              variant="contained"
              startIcon={<Icon icon={flashIcon} width={20} />}
              onClick={props.onAuto}
            >
              Auto tag the remaining {props.free}
            </Button>
          ) : !props.left ? (
            <Button variant="contained" onClick={props.onClose}>
              Close Tag Manager
            </Button>
          ) : null}
          {props.left > 0 && (
            <Button variant="outlined" onClick={props.onBack}>
              Back to Match and edit
            </Button>
          )}
        </Box>
      </Box>
    </Box>
  );
}
