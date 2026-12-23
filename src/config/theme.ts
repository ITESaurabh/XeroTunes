import type { PaletteMode } from '@mui/material';
import type { CSSProperties } from '@mui/material/styles/createMixins';
import type { ThemeSettings } from './app_settings';
import { alpha, darken, lighten } from '@mui/material/styles';
import {
  Hct,
  MaterialDynamicColors,
  SchemeTonalSpot,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';

/** The colours a theme defines. Everything else (hover, disabled, contrast text) MUI derives. */
export interface ThemeColors {
  primary: string;
  secondary: string;
  error: string;
  backgroundDefault: string;
  backgroundPaper: string;
  textPrimary: string;
}

export interface AppTheme {
  name: string;
  light: ThemeColors;
  dark: ThemeColors;
  /** Corner roundness in px (MUI's shape.borderRadius). Unset means DEFAULT_RADIUS. */
  radius?: number;
  /** Overrides the Light/Dark/System setting without saving over the user's choice. */
  only?: PaletteMode;
  /** Solid lines and full-strength text in place of the soft tints and translucency. */
  highContrast?: boolean;
}

export const DEFAULT_RADIUS = 18;
export const MIN_RADIUS = 0;
export const MAX_RADIUS = 28;

export const clampRadius = (value: number): number =>
  Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, value));

/**
 * Surfaces the UI needs that MUI's palette has no name for. These used to be hardcoded
 * literals scattered through the components, which is why light mode and custom themes
 * came out wrong. They are derived from the six colours above rather than stored, so
 * every theme gets a full set and the editor keeps its six fields.
 *
 * The derivations are calibrated so Amethyst reproduces the original hardcoded values.
 * theme.check.ts pins that, so a change here that shifts the stock look fails the check.
 */
export interface ThemeSurfaces {
  /** Raised chrome: page toolbars, settings cards. */
  elevated: string;
  /** Header strip above the virtualised lists. */
  listHeader: string;
  /** Off state of a switch track. */
  trackOff: string;
  /** Round transport buttons in the play bar and mini player. */
  control: string;
  /** Recessed wells: slider rails. */
  well: string;
  /** Translucent floating chrome: the play bar card. */
  glass: string;
  glassBorder: string;
  /** Tint of menus, dialogs and drawers. */
  acrylic: string;
  /** Modal backdrop. */
  scrim: string;
  /** Brand accent for chrome that sits behind content: scrollbar thumb, overlay badge. */
  accent: string;
  /** Selected-row tint. */
  selection: string;
  /** "Playing" green for the overlay badge: semantic, not palette-driven. */
  positive: string;
  /** Placeholder album art, shown behind or instead of a cover. */
  artFrom: string;
  artTo: string;
  /** Category accents. Fixed by convention: a folder is amber, a year is blue. */
  folder: string;
  year: string;
  genre: string;
  /** A remote library's root, so it reads as somewhere else at a glance. */
  server: string;
}

/** Fixed across modes and themes: these identify a thing, they don't decorate it. */
const CATEGORY = {
  folder: '#facc6b',
  year: '#7cc4ff',
  genre: '#c084fc',
  server: '#5eead4',
} as const;

export const surfacesFor = (
  c: ThemeColors,
  mode: PaletteMode,
  highContrast = false
): ThemeSurfaces => {
  const isDark = mode === 'dark';
  // Near-black and near-white struck from the theme's own surface, so translucent
  // chrome keeps the theme's hue instead of pulling in a neutral grey.
  const deep = darken(c.backgroundPaper, 0.95);
  const pale = lighten(c.backgroundPaper, 0.95);
  // Raised above the surface in both directions. A light theme's paper is already
  // close to its background, so "raised" there means going the rest of the way to
  // white; otherwise toolbars and the search pill vanish into the page.
  const elevated = isDark ? lighten(c.backgroundPaper, 0.052) : pale;
  const surfaces: ThemeSurfaces = {
    elevated,
    listHeader: darken(c.backgroundPaper, isDark ? 0.12 : 0.06),
    trackOff: isDark ? lighten(c.backgroundPaper, 0.08) : darken(c.backgroundDefault, 0.045),
    control: isDark ? deep : pale,
    // Rails still step *down* from the page, or they collapse into it.
    well: isDark ? deep : darken(c.backgroundDefault, 0.2),
    glass: alpha(isDark ? deep : darken(c.backgroundDefault, 0.05), isDark ? 0.6 : 0.72),
    glassBorder: isDark ? alpha(pale, 0.16) : alpha(deep, 0.15),
    acrylic: alpha(elevated, 0.8),
    scrim: alpha(isDark ? deep : pale, 0.5),
    accent: isDark ? darken(c.primary, 0.32) : c.primary,
    selection: alpha(c.primary, isDark ? 0.18 : 0.16),
    positive: isDark ? '#2ECA45' : '#65C466',
    artFrom: isDark ? darken(c.primary, 0.78) : lighten(c.primary, 0.84),
    artTo: isDark ? darken(c.primary, 0.62) : lighten(c.primary, 0.72),
    ...CATEGORY,
  };
  if (!highContrast) return surfaces;
  // A 5% tint vanishes on pure black or white; WCAG wants 3:1 for a control's edge.
  return {
    ...surfaces,
    well: alpha(c.textPrimary, 0.5),
    glass: c.backgroundPaper,
    glassBorder: alpha(c.textPrimary, 0.6),
    acrylic: c.backgroundPaper,
    accent: c.primary,
    selection: alpha(c.primary, 0.3),
  };
};

declare module '@mui/material/styles/createMixins' {
  interface Mixins {
    /** MS's acrylic material, for a surface that floats over content. */
    acrylic: CSSProperties;
  }
}

declare module '@mui/material/styles' {
  interface Palette {
    surfaces: ThemeSurfaces;
  }
  interface PaletteOptions {
    surfaces?: ThemeSurfaces;
  }
}

export const THEME_FIELDS: { key: keyof ThemeColors; label: string }[] = [
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'error', label: 'Error' },
  { key: 'backgroundDefault', label: 'Background' },
  { key: 'backgroundPaper', label: 'Surface' },
  { key: 'textPrimary', label: 'Text' },
];

/** The palette the app has always shipped. Default theme, and the base for duplicates. */
export const AMETHYST: AppTheme = {
  name: 'Amethyst',
  light: {
    primary: '#9b2e99',
    secondary: '#B76C6C',
    error: '#c42b1c',
    backgroundDefault: '#f4f1f9',
    backgroundPaper: '#f9f8fc',
    textPrimary: '#000000',
  },
  dark: {
    primary: '#ffaaf4',
    secondary: '#B76C6C',
    error: '#c42b1c',
    backgroundDefault: '#201e23',
    backgroundPaper: '#27262a',
    textPrimary: '#ffffff',
  },
};

/** Grape from itesaurabh.com. Its dark #6e49aa is 2.5:1 on this background, so dark uses M3 tone 80. */
export const GRAPE: AppTheme = {
  name: 'Grape',
  light: { ...AMETHYST.light, primary: '#50238a' },
  dark: { ...AMETHYST.dark, primary: '#d6bbfb' },
};

export const AMBER: AppTheme = {
  name: 'Amber',
  light: {
    primary: '#cc2c24',
    secondary: '#e8918c',
    error: '#ba1a1a',
    backgroundDefault: '#fffafa',
    backgroundPaper: '#ffffff',
    textPrimary: '#231919',
  },
  dark: {
    primary: '#ffb3ad',
    secondary: '#e7bdb9',
    error: '#e6321e',
    backgroundDefault: '#1a1110',
    backgroundPaper: '#231919',
    textPrimary: '#f1dedd',
  },
};

const AMOLED_BLACK_COLORS: ThemeColors = {
  primary: '#ffffff',
  secondary: '#c9c9c9',
  error: '#ba1a1a',
  backgroundDefault: '#000000',
  backgroundPaper: '#000000',
  textPrimary: '#ffffff',
};

export const AMOLED_BLACK: AppTheme = {
  name: 'Amoled Black',
  light: AMOLED_BLACK_COLORS,
  dark: AMOLED_BLACK_COLORS,
  radius: 22,
  only: 'dark',
};

/**
 * Every colour is at least 7:1 on the page (WCAG AAA); theme.check.ts enforces it.
 * One mode each, so the system turning light doesn't undo someone's high contrast pick.
 */
const HIGH_CONTRAST_DARK_COLORS: ThemeColors = {
  primary: '#ffe500',
  secondary: '#00e5ff',
  error: '#ff7f7f',
  backgroundDefault: '#000000',
  backgroundPaper: '#000000',
  textPrimary: '#ffffff',
};
const HIGH_CONTRAST_LIGHT_COLORS: ThemeColors = {
  primary: '#0033b3',
  secondary: '#7a1fa2',
  error: '#b00020',
  backgroundDefault: '#ffffff',
  backgroundPaper: '#ffffff',
  textPrimary: '#000000',
};

export const HIGH_CONTRAST_DARK: AppTheme = {
  name: 'High Contrast Dark',
  light: HIGH_CONTRAST_DARK_COLORS,
  dark: HIGH_CONTRAST_DARK_COLORS,
  only: 'dark',
  highContrast: true,
};

export const HIGH_CONTRAST_LIGHT: AppTheme = {
  name: 'High Contrast Light',
  light: HIGH_CONTRAST_LIGHT_COLORS,
  dark: HIGH_CONTRAST_LIGHT_COLORS,
  only: 'light',
  highContrast: true,
};

export const BUILT_IN_THEMES: readonly AppTheme[] = [
  AMETHYST,
  GRAPE,
  AMBER,
  AMOLED_BLACK,
  HIGH_CONTRAST_DARK,
  HIGH_CONTRAST_LIGHT,
];

export const isBuiltInTheme = (name: string): boolean => BUILT_IN_THEMES.some(t => t.name === name);

export const DEFAULT_SEED = '#9B2E99';

const ROLES = [
  'primary',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'secondary',
  'onSecondary',
  'secondaryContainer',
  'onSecondaryContainer',
  'tertiary',
  'onTertiary',
  'tertiaryContainer',
  'onTertiaryContainer',
  'error',
  'onError',
  'errorContainer',
  'onErrorContainer',
  'surface',
  'surfaceContainerLow',
  'surfaceContainer',
  'surfaceContainerHigh',
  'onSurface',
  'onSurfaceVariant',
  'outline',
  'outlineVariant',
  'inverseSurface',
  'inverseOnSurface',
  'inversePrimary',
] as const;

export type M3Role = (typeof ROLES)[number];
export type M3Scheme = Record<M3Role, string>;

const HEX = /^#[0-9a-fA-F]{6}$/;

export const isHexColor = (value: string): boolean => HEX.test(value);

/** Seeds arrive from the settings file and, later, from album-art extraction; neither is trusted. */
export const normalizeSeed = (seed: string | undefined | null): string =>
  seed && HEX.test(seed) ? seed : DEFAULT_SEED;

/**
 * TonalSpot at contrast 0 reproduces the Material Theme Builder's default export
 * for a given seed exactly.
 */
export const schemeFromSeed = (seed: string, mode: PaletteMode): M3Scheme => {
  const scheme = new SchemeTonalSpot(
    Hct.fromInt(argbFromHex(normalizeSeed(seed))),
    mode === 'dark',
    0
  );
  const out = {} as M3Scheme;
  for (const role of ROLES) {
    out[role] = hexFromArgb(MaterialDynamicColors[role].getArgb(scheme));
  }
  return out;
};

/**
 * Autofill for the editor: a plausible starting point from one colour, meant to be
 * hand-tuned afterwards. M3 tints surfaces with the seed hue, which is why these
 * backgrounds aren't neutral greys.
 */
export const themeFromSeed = (name: string, seed: string): AppTheme => {
  const colors = (mode: PaletteMode): ThemeColors => {
    const c = schemeFromSeed(seed, mode);
    return {
      primary: c.primary,
      secondary: c.secondary,
      error: c.error,
      backgroundDefault: c.surface,
      backgroundPaper: c.surfaceContainerLow,
      textPrimary: c.onSurface,
    };
  };
  return { name, light: colors('light'), dark: colors('dark') };
};

const parseColors = (raw: unknown, mode: string): ThemeColors | string => {
  if (!raw || typeof raw !== 'object') return `"${mode}" is missing`;
  const out = {} as ThemeColors;
  for (const { key } of THEME_FIELDS) {
    const value = (raw as Record<string, unknown>)[key];
    if (typeof value !== 'string' || !HEX.test(value)) {
      return `${mode}.${key} must be a "#rrggbb" colour`;
    }
    out[key] = value;
  }
  return out;
};

/** Imported files are untrusted input: accept only a complete, well-formed theme. */
export const parseTheme = (raw: unknown): { theme: AppTheme } | { error: string } => {
  if (!raw || typeof raw !== 'object') return { error: 'Not a theme file' };
  const { name, light, dark, radius, only, highContrast } = raw as Record<string, unknown>;
  if (typeof name !== 'string' || !name.trim()) return { error: 'Theme is missing a name' };
  if (only !== undefined && only !== 'light' && only !== 'dark') {
    return { error: '"only" must be "light" or "dark"' };
  }
  // Both slots get the declared mode's colours, so theme[mode] is always filled.
  const parsedLight = parseColors(only === 'dark' ? dark : light, only ?? 'light');
  if (typeof parsedLight === 'string') return { error: parsedLight };
  const parsedDark = parseColors(only === 'light' ? light : dark, only ?? 'dark');
  if (typeof parsedDark === 'string') return { error: parsedDark };
  return {
    theme: {
      name: name.trim().slice(0, 60),
      light: parsedLight,
      dark: parsedDark,
      ...(typeof radius === 'number' ? { radius: clampRadius(radius) } : {}),
      ...(only ? { only } : {}),
      ...(highContrast === true ? { highContrast: true } : {}),
    },
  };
};

export const getBaseTheme = (
  preferredMode: PaletteMode,
  theme: AppTheme = AMETHYST,
  {
    rippleEffect = true,
    disableAnimations = false,
  }: Partial<Pick<ThemeSettings, 'rippleEffect' | 'disableAnimations'>> = {}
) => {
  const mode = theme.only ?? preferredMode;
  const c = theme[mode] ?? AMETHYST[mode];
  const radius = theme.radius ?? DEFAULT_RADIUS;
  const hc = !!theme.highContrast;
  const surfaces = surfacesFor(c, mode, hc);
  // MUI's divider and input outlines are under 2:1 on black or white; a contrast theme needs 3:1.
  const line = alpha(c.textPrimary, 0.6);
  // Contrast themes get a solid fill, as on Windows.
  const acrylic: CSSProperties = {
    backgroundColor: surfaces.acrylic,
    // From styles/acrylicNoise.ts. Also drops MUI's dark elevation gradient, which clouds the tint.
    backgroundImage: hc ? 'none' : 'var(--xt-acrylic-noise, none)',
    border: `1px solid ${surfaces.glassBorder}`,
    ...(!hc && {
      backdropFilter: 'blur(80px)',
      // Windows turns acrylic solid when transparency effects are off.
      '@media (prefers-reduced-transparency: reduce)': {
        backgroundColor: c.backgroundPaper,
        backgroundImage: 'none',
        backdropFilter: 'none',
      },
    }),
  };
  return {
    mixins: { acrylic },
    palette: {
      mode,
      surfaces,
      ...(hc && { divider: line }),
      // MUI's light icons are 54% black, which reads far fainter than dark mode's.
      ...((hc || mode === 'light') && { action: { active: c.textPrimary } }),
      primary: {
        main: c.primary,
      },
      secondary: {
        main: c.secondary,
      },
      error: {
        main: c.error,
      },
      background: {
        default: c.backgroundDefault,
        paper: c.backgroundPaper,
      },
      text: {
        primary: c.textPrimary,
        // MUI's light default is 60% (5.6:1); 72% matches dark mode's 8.7:1.
        ...((hc || mode === 'light') && { secondary: alpha(c.textPrimary, hc ? 0.85 : 0.72) }),
      },
    },
    typography: {
      h1: {
        fontSize: '3.052rem',
        fontWeight: 500,
      },
      h2: {
        fontSize: '2.441rem',
        fontWeight: 500,
      },
      h3: {
        fontSize: '1.953rem',
        fontWeight: 500,
      },
      h4: {
        fontSize: '1.563rem',
        fontWeight: 500,
      },
      h5: {
        fontSize: '1.25rem',
        fontWeight: 500,
        letterSpacing: '0.025rem',
      },
      h6: {
        fontSize: '1rem',
        fontWeight: 500,
      },
    },
    props: {
      MuiAppBar: {
        color: 'default',
      },
    },
    shape: {
      borderRadius: radius,
    },
    components: {
      MuiButtonBase: {
        defaultProps: { disableRipple: !rippleEffect },
        styleOverrides: {
          root: {
            cursor: 'default',
            // Most buttons' only focus cue is the ripple; a contrast theme adds a ring too.
            ...((!rippleEffect || hc) && {
              '&.Mui-focusVisible': { outline: `2px solid ${c.primary}`, outlineOffset: -2 },
            }),
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            '&.MuiChip-clickable': {
              cursor: 'default',
            },
            // Medium chips are tap targets (EQ presets, tempo speeds); small ones are labels.
            // 40px plus 2px of slop each side makes 44px without rows' hit areas overlapping.
            '&.MuiChip-sizeMedium': {
              height: 40,
              borderRadius: 20,
            },
            '&.MuiChip-clickable.MuiChip-sizeMedium::after': {
              content: '""',
              position: 'absolute',
              inset: -2,
            },
          },
        },
      },
      MuiSlider: {
        styleOverrides: {
          root: {
            cursor: 'default',
          },
        },
      },
      MuiLink: {
        styleOverrides: {
          root: {
            cursor: 'default',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
          variant: 'outlined' as const,
        },
        styleOverrides: {
          root: { whiteSpace: 'nowrap', flexShrink: 0 },
          fullWidth: { flexShrink: 1 },
        },
      },
      // The group draws its own shadow; MuiButton's disableElevation doesn't reach it.
      MuiButtonGroup: {
        defaultProps: {
          disableElevation: true,
        },
      },
      ...(hc && {
        MuiOutlinedInput: {
          styleOverrides: { notchedOutline: { borderColor: line } },
        },
      }),
      // Popover's paper also covers menus and selects.
      MuiPopover: { styleOverrides: { paper: acrylic } },
      MuiDialog: { styleOverrides: { paper: acrylic } },
      MuiAutocomplete: {
        styleOverrides: {
          // A freeSolo field with no suggestions opens an empty paper; its border shows as a line.
          paper: { ...acrylic, '&:empty': { display: 'none' } },
        },
      },
      MuiSnackbarContent: { styleOverrides: { root: { ...acrylic, color: c.textPrimary } } },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { ...acrylic, color: c.textPrimary },
          arrow: { color: surfaces.acrylic },
        },
      },
      // The docked drawers are part of the page; only the modal one floats.
      MuiDrawer: {
        styleOverrides: {
          paper: ({ ownerState }: { ownerState: { variant?: string } }) =>
            ownerState.variant === 'temporary' ? acrylic : {},
        },
      },
      MuiCssBaseline: {
        styleOverrides: {
          html: {
            height: '100%',
          },
          body: {
            height: '100%',
            userSelect: 'none',
            cursor: 'default',
          },
          'input, textarea, [contenteditable="true"]': {
            userSelect: 'text',
            cursor: 'text',
          },
          '#app': {
            height: '100%',
          },
          '::-webkit-scrollbar': {
            width: 14,
            height: 18,
          },
          // The transparent border plus padding-box clip is what insets the thumb.
          '::-webkit-scrollbar-thumb': {
            height: 6,
            border: '3.5px solid transparent',
            backgroundClip: 'padding-box',
            backgroundColor: surfaces.accent,
            borderRadius: 7,
            minHeight: '2rem',
          },
          '::-webkit-scrollbar-button': {
            display: 'none',
            width: 0,
            height: 0,
          },
          '::-webkit-scrollbar-corner': {
            backgroundColor: 'transparent',
          },
          // FloatingScrollbar draws its own rail; the native one would duplicate it
          // and take a column of width. The bottom gutter lives here because this is
          // the one selector every scrolling surface carries. A view's own `pb` wins:
          // sx classes outrank the baseline.
          '.xt-scroll-host': {
            scrollbarWidth: 'none',
            paddingBottom: 16,
          },
          '.xt-scroll-host::-webkit-scrollbar': {
            display: 'none',
            width: 0,
            height: 0,
          },
          // Also stops hand-written transitions and MUI's inline ones. Keyframe animations
          // still run, so loaders keep spinning.
          ...(disableAnimations && {
            '*, *::before, *::after': { transition: 'none !important' },
          }),
        },
      },
    },
  };
};
