/** Self-check: run with `node src/config/theme.check.ts`. */
import assert from 'node:assert';
import { registerHooks } from 'node:module';

// Node's ESM resolver refuses the directory import of '@mui/material/styles' that
// webpack accepts, and theme.ts uses it; point Node at the CommonJS build.
registerHooks({
  resolve: (specifier, context, next) =>
    next(
      specifier === '@mui/material/styles' ? '@mui/material/node/styles/index.js' : specifier,
      context
    ),
});
const { getContrastRatio, decomposeColor } = await import('@mui/material/styles');
const {
  AMETHYST,
  BUILT_IN_THEMES,
  HIGH_CONTRAST_DARK,
  HIGH_CONTRAST_LIGHT,
  THEME_FIELDS,
  getBaseTheme,
  isBuiltInTheme,
  parseTheme,
  surfacesFor,
  themeFromSeed,
} = await import('./theme.ts');

/** The palette the app shipped before themes were editable, copied from git history. */
const ORIGINAL = {
  light: { primary: '#9b2e99', bg: '#f4f1f9', paper: '#f9f8fc', text: '#000000' },
  dark: { primary: '#ffaaf4', bg: '#201e23', paper: '#27262a', text: '#ffffff' },
} as const;

for (const mode of ['light', 'dark'] as const) {
  const p = getBaseTheme(mode, AMETHYST).palette;
  assert.equal(p.mode, mode);
  assert.equal(p.primary.main, ORIGINAL[mode].primary, `${mode} primary`);
  assert.equal(p.secondary.main, '#B76C6C', `${mode} secondary`);
  assert.equal(p.error.main, '#c42b1c', `${mode} error`);
  assert.equal(p.background.default, ORIGINAL[mode].bg, `${mode} background`);
  assert.equal(p.background.paper, ORIGINAL[mode].paper, `${mode} paper`);
  assert.equal(p.text.primary, ORIGINAL[mode].text, `${mode} text`);
  // MUI derives these; setting them would change the app's look.
  assert.equal('divider' in p, false, `${mode} must not set divider`);
  assert.equal('contrastText' in p.primary, false, `${mode} must not set contrastText`);
}

// A missing theme falls back to the built-in rather than throwing.
assert.equal(getBaseTheme('dark').palette.primary.main, ORIGINAL.dark.primary);

/**
 * The surfaces used to be hardcoded in the components. Amethyst must still resolve to
 * those exact values, or the stock dark look drifts, which is the whole point of
 * deriving them instead of replacing them with generic MUI tokens.
 */
const darkSurfaces = surfacesFor(AMETHYST.dark, 'dark');
for (const [key, want] of Object.entries({
  elevated: 'rgb(50, 49, 53)', // was #323135 on the toolbars and settings cards
  listHeader: 'rgb(34, 33, 36)', // was #222 on the list header strip
  trackOff: 'rgb(56, 55, 59)', // was #39393D on the switch track
  control: 'rgb(1, 1, 2)', // was black behind the transport buttons
  well: 'rgb(1, 1, 2)', // was #000000 on the slider rails
  glass: 'rgba(1, 1, 2, 0.6)', // was rgba(0,0,0,0.6) on the play bar
  glassBorder: 'rgba(244, 244, 244, 0.16)', // light hairline since 58b01b0; was rgba(0,0,0,0.25)
  scrim: 'rgba(1, 1, 2, 0.5)', // was rgba(0,0,0,0.5) behind modals
  positive: '#2ECA45', // the iOS-style switch green
  folder: '#facc6b',
  year: '#7cc4ff',
  genre: '#c084fc',
})) {
  assert.equal(darkSurfaces[key as keyof typeof darkSurfaces], want, `dark ${key}`);
}

// The light counterparts have to actually differ, or light mode is still dark-only.
const lightSurfaces = surfacesFor(AMETHYST.light, 'light');
for (const key of [
  'control',
  'well',
  'glass',
  'scrim',
  'trackOff',
  'listHeader',
  'artFrom',
  'artTo',
] as const) {
  assert.notEqual(lightSurfaces[key], darkSurfaces[key], `${key} must differ per mode`);
}

// Placeholder art carries a primary-coloured glyph, so each fill has to stay clear
// of the primary it sits under. 3:1 is the WCAG floor for a large graphic.
for (const [mode, colors, surfaces] of [
  ['dark', AMETHYST.dark, darkSurfaces],
  ['light', AMETHYST.light, lightSurfaces],
] as const) {
  for (const key of ['artFrom', 'artTo'] as const) {
    const ratio = getContrastRatio(surfaces[key], colors.primary);
    assert.ok(ratio >= 3, `${mode} ${key} glyph contrast ${ratio.toFixed(2)} is below 3:1`);
  }
}
// Light chrome must be light, not a dark value reused: a tinted #F3F3F3 card over a
// #C1C1C1 rail, with the transport discs white on top.
assert.equal(lightSurfaces.glass, 'rgba(231, 228, 236, 0.72)', 'light glass');
assert.equal(lightSurfaces.control, 'rgb(254, 254, 254)', 'light control');
assert.equal(lightSurfaces.well, 'rgb(195, 192, 199)', 'light well'); // was #c1c1c1

// Surfaces follow a custom palette rather than staying Amethyst purple.
const seeded = surfacesFor(themeFromSeed('Seeded', '#2E7D32').dark, 'dark');
assert.notEqual(seeded.accent, darkSurfaces.accent, 'accent must follow the theme');
assert.notEqual(seeded.elevated, darkSurfaces.elevated, 'elevated must follow the theme');
assert.equal(seeded.folder, '#facc6b', 'category accents stay fixed');

// Every surface is a usable CSS colour for every theme, including imported ones.
for (const mode of ['light', 'dark'] as const) {
  for (const [key, value] of Object.entries(surfacesFor(AMETHYST[mode], mode))) {
    assert.match(value, /^(#[0-9a-fA-F]{6}|rgb\(|rgba\()/, `${mode}.${key} is not a colour`);
  }
}

// The palette actually carries them through createTheme's shape.
assert.deepEqual(getBaseTheme('dark').palette.surfaces, darkSurfaces);

// Autofill produces a complete, valid theme for every field.
const generated = themeFromSeed('Generated', '#9B2E99');
assert.equal(generated.name, 'Generated');
assert.equal('theme' in parseTheme(generated), true, 'autofill must produce a valid theme');
assert.equal(generated.light.primary, '#7f4d7a');
assert.equal(generated.dark.primary, '#f1b3e7');
assert.notEqual(generated.light.primary, generated.dark.primary);

// Imported files are untrusted: every malformed shape must be rejected, not thrown on.
const good = JSON.parse(JSON.stringify(AMETHYST));
assert.equal('theme' in parseTheme(good), true, 'a round-tripped theme must import');
for (const bad of [
  null,
  'nope',
  42,
  {},
  { name: 'x' },
  { name: '', light: AMETHYST.light, dark: AMETHYST.dark },
  { name: 'x', light: AMETHYST.light },
  { name: 'x', light: { ...AMETHYST.light, primary: 'red' }, dark: AMETHYST.dark },
  { name: 'x', light: { ...AMETHYST.light, primary: '#fff' }, dark: AMETHYST.dark },
  { name: 'x', light: { ...AMETHYST.light, primary: undefined }, dark: AMETHYST.dark },
]) {
  const result = parseTheme(bad);
  assert.equal('error' in result, true, `should reject: ${JSON.stringify(bad)}`);
}

// Extra keys are dropped rather than carried into the palette.
const extra = parseTheme({ ...good, evil: 'x', light: { ...good.light, evil: 'x' } });
assert.equal('theme' in extra, true);
if ('theme' in extra) {
  assert.deepEqual(Object.keys(extra.theme).sort(), ['dark', 'light', 'name']);
  assert.deepEqual(Object.keys(extra.theme.light).sort(), THEME_FIELDS.map(f => f.key).sort());
}

// Every window builds its theme through getBaseTheme, so the lock is tested once here.
const amoled = {
  ...AMETHYST,
  name: 'Test Black',
  only: 'dark' as const,
  dark: { ...AMETHYST.dark, backgroundDefault: '#000000' },
};
assert.equal(getBaseTheme('light', amoled).palette.mode, 'dark', 'only overrides the mode');
assert.equal(getBaseTheme('light', amoled).palette.background.default, '#000000');
assert.equal(getBaseTheme('light', AMETHYST).palette.mode, 'light', 'two-mode themes follow it');

const darkOnly = parseTheme({ name: 'Test Black', only: 'dark', dark: amoled.dark });
assert.equal('theme' in darkOnly, true, 'a dark-only theme needs no light block');
if ('theme' in darkOnly) {
  assert.equal(darkOnly.theme.only, 'dark');
  assert.deepEqual(darkOnly.theme.light, amoled.dark, 'the light slot mirrors dark');
}
// The declared mode's colours are still validated; any other mode value is refused.
for (const bad of [
  { name: 'x', only: 'light', dark: AMETHYST.dark },
  { name: 'x', only: 'Dark', light: AMETHYST.light, dark: AMETHYST.dark },
  { name: 'x', only: true, light: AMETHYST.light, dark: AMETHYST.dark },
]) {
  assert.equal('error' in parseTheme(bad), true, `should reject: ${JSON.stringify(bad)}`);
}
const notHc = parseTheme({ ...good, highContrast: 'yes' });
assert.equal('theme' in notHc && 'highContrast' in notHc.theme, false, 'only true sets it');

// Built-ins survive an export and re-import unchanged.
for (const t of BUILT_IN_THEMES) {
  const parsed = parseTheme(JSON.parse(JSON.stringify(t)));
  assert.equal('theme' in parsed, true, `${t.name} must parse`);
  if ('theme' in parsed) assert.deepEqual(parsed.theme, t, `${t.name} round trip`);
  assert.equal(isBuiltInTheme(t.name), true);
}
assert.equal(isBuiltInTheme('Test Black'), false);

/** The colour an rgba() shows over an opaque page, for contrast maths. */
const over = (color: string, page: string): string => {
  const { values: fg } = decomposeColor(color);
  const { values: bg } = decomposeColor(page);
  const a = fg[3] ?? 1;
  return `rgb(${[0, 1, 2].map(i => Math.round(fg[i] * a + bg[i] * (1 - a))).join(', ')})`;
};

// WCAG AAA (7:1) for text and colours drawn as text; 3:1 for a control's edge lines.
for (const t of [HIGH_CONTRAST_DARK, HIGH_CONTRAST_LIGHT]) {
  const p = getBaseTheme(t.only === 'dark' ? 'light' : 'dark', t).palette;
  assert.equal(p.mode, t.only, `${t.name} ignores the user's mode`);
  for (const page of [p.background.default, p.background.paper, p.surfaces.elevated]) {
    for (const [label, color] of Object.entries({
      text: p.text.primary,
      'secondary text': p.text.secondary,
      primary: p.primary.main,
      secondary: p.secondary.main,
      error: p.error.main,
    })) {
      const ratio = getContrastRatio(over(color as string, page), page);
      assert.ok(ratio >= 7, `${t.name} ${label} on ${page} is ${ratio.toFixed(2)}:1`);
    }
    for (const [label, color] of Object.entries({
      divider: p.divider,
      rail: p.surfaces.well,
      'glass border': p.surfaces.glassBorder,
    })) {
      const ratio = getContrastRatio(over(color as string, page), page);
      assert.ok(ratio >= 3, `${t.name} ${label} on ${page} is ${ratio.toFixed(2)}:1`);
    }
  }
  assert.equal(p.surfaces.glass, p.background.paper, `${t.name} glass is opaque`);
}

// Light mode on MUI's defaults was 5.6:1 for secondary text and 4.5:1 for icons.
{
  const p = getBaseTheme('light', AMETHYST).palette;
  for (const page of [p.background.default, p.background.paper]) {
    for (const [label, color] of Object.entries({
      'secondary text': p.text.secondary,
      icons: p.action?.active,
    })) {
      const ratio = getContrastRatio(over(String(color), page), page);
      assert.ok(ratio >= 7, `light ${label} on ${page} is ${ratio.toFixed(2)}:1`);
    }
  }
}

console.log('theme.check.ts: ok');
