import { alpha, type SxProps, type Theme } from '@mui/material';

/**
 * Tag Manager's surfaces: the page is a Paper like the main window's content panel,
 * and the panes sit on it in the darker default background. Inside a pane only state
 * gets a fill: selection, hover, changes. Fields take the theme radius, as in the main
 * window; panes, cards and rows take half, as the full one looks heavy on them.
 */

export const paneSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  minWidth: 0,
  overflow: 'hidden',
  bgcolor: 'background.default',
  borderRadius: 0.5,
  transition: 'box-shadow 0.15s',
};

export const paneHeadSx: SxProps<Theme> = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1.25,
  rowGap: 0.75,
  minHeight: 64,
  px: 2,
  py: 1,
  flexShrink: 0,
};

export const rowSx = (selected: boolean, striped = false): SxProps<Theme> => ({
  borderRadius: 0.5,
  transition: 'background-color 0.15s',
  bgcolor: theme =>
    selected
      ? theme.palette.surfaces.selection
      : striped
        ? alpha(theme.palette.text.primary, 0.03)
        : 'transparent',
  '&:hover': {
    bgcolor: theme =>
      selected ? theme.palette.surfaces.selection : alpha(theme.palette.text.primary, 0.08),
  },
});

/** A release: no box of its own; the radius rounds its header's selection fill. */
export const cardSx: SxProps<Theme> = {
  borderRadius: 0.5,
  overflow: 'hidden',
};

/** Text fields: a recessed control surface so they stand off the paper. */
export const fieldSx: SxProps<Theme> = {
  width: '100%',
  height: 44,
  px: 1.5,
  borderRadius: 1,
  border: '1px solid',
  borderColor: theme => alpha(theme.palette.text.primary, 0.12),
  bgcolor: theme => theme.palette.surfaces.control,
  transition: 'border-color 0.15s',
  '&:hover': { borderColor: theme => alpha(theme.palette.text.primary, 0.3) },
  '&.Mui-focused': { borderColor: 'primary.main' },
};

/** A splitter filling the 8px gap between two panes: 24px to grab, a 4px bar for a grip. */
export const splitSx = (dir: 'row' | 'col'): SxProps<Theme> => {
  const row = dir === 'row';
  return {
    flexShrink: 0,
    position: 'relative',
    zIndex: 5,
    cursor: row ? 'row-resize' : 'col-resize',
    touchAction: 'none',
    ...(row && { height: 8 }),
    '&::before': { content: '""', position: 'absolute', inset: row ? '-8px 0' : '0 -8px' },
    '&::after': {
      content: '""',
      position: 'absolute',
      borderRadius: 2,
      bgcolor: 'divider',
      transition: 'background-color 0.15s',
      ...(row
        ? { left: '50%', top: 2, width: 48, height: 4, transform: 'translateX(-50%)' }
        : { top: '50%', left: 2, width: 4, height: 48, transform: 'translateY(-50%)' }),
    },
    '&:hover::after, &:active::after': { bgcolor: 'primary.main' },
  };
};

export const changedBg = (theme: Theme) => alpha(theme.palette.warning.main, 0.14);
export const editedBg = (theme: Theme) => alpha(theme.palette.secondary.main, 0.16);

/** Settings' drill-in timing, so moving between steps feels like the main window. */
export const DRILL = { duration: 0.3, ease: [0.1, 0.9, 0.2, 1] as const };
export const DRILL_EASE = `cubic-bezier(${DRILL.ease.join(', ')})`;

/** How long a section takes to fold open or shut; instant under reduced motion. */
export const FOLD_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300;
