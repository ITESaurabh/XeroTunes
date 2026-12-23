import { alpha, darken, type SxProps, type Theme } from '@mui/material';

/**
 * Shared chrome for the virtualised library lists. Everything here derives from the
 * active theme, so a custom or light palette carries through.
 */

/** Tile card in the library grids. */
export const gridCardSx: SxProps<Theme> = {
  // One theme radius, like the play bar and every other card.
  borderRadius: 1,
  bgcolor: theme => alpha(theme.palette.text.primary, 0.03),
  border: '1px solid',
  borderColor: theme => alpha(theme.palette.text.primary, 0.07),
  transition: 'background-color 0.15s, border-color 0.15s',
  '&:hover': {
    bgcolor: theme => alpha(theme.palette.text.primary, 0.08),
    borderColor: theme => alpha(theme.palette.text.primary, 0.15),
  },
};

/** Cover corners on the play bar and album cards, a step tighter than a card's. */
export const coverRadius = (theme: Theme) => Math.max(0, theme.shape.borderRadius - 4);

/**
 * Put this class on a card's outer container so descendants using
 * `revealOnCardHoverSx` (e.g. `CardHoverAction`) fade in only on hover.
 * A CSS descendant selector, not React state, so it's free to add anywhere.
 */
export const CARD_HOVER_CLASS = 'xt-hover-card';

export const revealOnCardHoverSx: SxProps<Theme> = {
  opacity: 0,
  transition: 'opacity 0.15s ease',
  [`.${CARD_HOVER_CLASS}:hover &`]: { opacity: 1 },
};

/** The glyph is the theme primary, so both fills have to clear it; theme.check.ts asserts that. */
export const artPlaceholderSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'primary.main',
  background: theme =>
    `linear-gradient(135deg, ${theme.palette.surfaces.artFrom} 0%, ${theme.palette.surfaces.artTo} 100%)`,
};

export const detailBannerBg = (theme: Theme) => alpha(theme.palette.text.primary, 0.04);

/** Width and minHeight of the album and artist banner art. Taller text stretches the art. */
export const detailArtSize = (isPhone: boolean, condensed = false): number =>
  condensed ? (isPhone ? 96 : 120) : isPhone ? 144 : 240;

/** Flush to the banner's edges. An in-flow child would let a tall picture hold the banner open. */
export const detailArtSx = {
  position: 'relative',
  alignSelf: 'stretch',
  flexShrink: 0,
  overflow: 'hidden',
  '& > *': { position: 'absolute', inset: 0, width: '100%', height: '100%' },
} as const;

/** The art has no frame, so the text beside it carries the banner's padding. */
export const detailInfoPadSx = { px: { xs: 2, md: 4 }, py: 1.5 } as const;

/** Under `blurredArtSx`, whose light-mode colour blend needs an opaque backdrop. */
export const detailBannerArtBg = (theme: Theme) =>
  theme.palette.mode === 'light'
    ? darken(theme.palette.background.paper, 0.1)
    : detailBannerBg(theme);

/** Goes first inside a relative, overflow-hidden banner. */
export const blurredArtSx: SxProps<Theme> = theme => ({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  transform: 'scale(1.2)',
  pointerEvents: 'none',
  ...(theme.palette.mode === 'dark'
    ? { filter: 'blur(60px) brightness(0.5)' }
    : {
        filter: 'blur(60px) saturate(1.5)',
        // Takes the cover's hue, not its lightness; a dark cover would muddy the black text.
        mixBlendMode: 'color',
      }),
});

export const listRowSx = (index: number, interactive = true): SxProps<Theme> => {
  const striped = index % 2 !== 0;
  return {
    display: 'flex',
    width: '100%',
    alignItems: 'center',
    // Only the tinted rows read as bands, outlined on all four sides so the corners
    // close; a bottom-only border curling into the radius is what looked extruded.
    // The border stays on every row so its 1px doesn't shift alternating text sideways.
    // border: '1px solid',
    borderColor: striped ? theme => alpha(theme.palette.text.primary, 0.12) : 'transparent',
    // Unconditional: an untinted row's box is transparent, so the radius only shows
    // once something fills it (the tint, a hover, or the selection).
    borderRadius: 0.5,
    // sx outranks MUI's own .Mui-selected rule, so the selected state is restated below.
    bgcolor: striped ? theme => alpha(theme.palette.text.primary, 0.03) : 'transparent',
    ...(interactive && {
      '&:hover': { bgcolor: theme => alpha(theme.palette.text.primary, 0.08) },
      '&.Mui-selected, &.Mui-selected:hover': {
        bgcolor: theme => theme.palette.surfaces.selection,
      },
    }),
  };
};
