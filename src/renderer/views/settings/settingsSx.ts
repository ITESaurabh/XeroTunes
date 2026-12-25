import { alpha, type Theme } from '@mui/material';

// Windows 11 Settings' drill-in: the page swaps at once and the new one slides in from the
// side it is entered from, on Fluent's decelerate curve.
export const DRILL = { duration: 0.3, ease: [0.1, 0.9, 0.2, 1] as const };
export const DRILL_X = 40;

/**
 * Panels set into a Settings section: a step darker than the section in both
 * modes. Paper alone is near-white in light mode, the same as the page.
 */
export const insetSurface = (theme: Theme) =>
  theme.palette.mode === 'dark' ? theme.palette.background.paper : theme.palette.background.default;

/**
 * Options that belong to the switch above them: set into a recessed panel that
 * starts under that switch's title, and shown only while the switch is on.
 */
export const subOptionsSx = (theme: Theme) => ({
  ml: '64px',
  mr: 2,
  borderRadius: `${theme.shape.borderRadius}px`,
  bgcolor: insetSurface(theme),
  border: `1px solid ${theme.palette.surfaces.glassBorder}`,
  boxShadow: `inset 0 1px 3px ${alpha('#000', 0.2)}`,
  '& > li + li': { borderTop: `1px solid ${theme.palette.surfaces.glassBorder}` },
  '& .MuiListItemIcon-root': { minWidth: 36 },
  '& .MuiListItemText-primary': { fontSize: '0.9rem' },
});

/**
 * A sticky section header only has to hide the rows scrolling under it. Dark's raised
 * surface does that and reads as a band; light's is white, which on the near-white page
 * shows up as a mismatched strip instead, so light sits flush.
 */
export const subheaderSx = {
  bgcolor: (theme: Theme) =>
    theme.palette.mode === 'dark'
      ? theme.palette.surfaces.elevated
      : theme.palette.background.paper,
};

export const QUIET_SWITCH = 'quiet-switch';
/**
 * A switch that is on fades out until its group (the switch row and its options)
 * is hovered or focused, since the options already show it is on. Opacity only, so
 * it stays clickable and in the tab order. Touch screens have no hover, so there it
 * always shows. Not for a row with a button beside the switch, where it leaves a gap.
 */
const quietSwitchesSx = {
  [`& .${QUIET_SWITCH}`]: { opacity: 0, transition: 'opacity 200ms' },
  [`&:hover .${QUIET_SWITCH}, &:focus-within .${QUIET_SWITCH}`]: { opacity: 1 },
  '@media (hover: none)': { [`& .${QUIET_SWITCH}`]: { opacity: 1 } },
};

/** A feature switch and the options it unlocks. */
export const featureGroupSx = {
  ...quietSwitchesSx,
  mb: 1.5,
  '& > ul > li:first-of-type .MuiListItemText-primary': { fontWeight: 600 },
};
