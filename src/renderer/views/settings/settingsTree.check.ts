// node --test: settingsTree lists exactly the settings the pages show, so search can't miss one.
import assert from 'node:assert';
import fs from 'node:fs';
import { test } from 'node:test';
import { ROOT_SETTINGS, SETTINGS_PAGES } from './settingsTree.ts';

const SOURCES = [
  'src/renderer/views/Settings.tsx',
  'src/renderer/views/settings/PlaybackPage.tsx',
  'src/renderer/views/settings/TransitionsPage.tsx',
  'src/renderer/views/settings/LeftMenuPage.tsx',
  'src/renderer/views/settings/OnlineTagsSettings.tsx',
  'src/renderer/views/settings/PlaybackHistorySettings.tsx',
  'src/renderer/views/settings/ScrobblingSettings.tsx',
  'src/renderer/components/MusicSourcesSection.tsx',
  // Scrobbling's rows are named by the provider labels here.
  'src/main/modules/Scrobbler.ts',
]
  .map(f => fs.readFileSync(f, 'utf8'))
  .join('\n');

const settings = [...ROOT_SETTINGS, ...Object.values(SETTINGS_PAGES).flatMap(p => p.settings)];
// A page's title only lives in the tree; the page shows it in the breadcrumb.
const listed = new Set([...settings, ...Object.values(SETTINGS_PAGES).map(p => p.title)]);

const ROW_TAG = /^<(ListItemText|SettingsRow|SettingsNavCard|SettingsSubRow|SliderSubRow)\b/;

/** Literal titles on setting rows. A title built from JSX (Ambion's Beta chip) is skipped. */
function shownTitles(src: string): string[] {
  return [...src.matchAll(/\b(?:primary|title|label)="([^"]+)"/g)]
    .filter(m => ROW_TAG.test(src.slice(src.lastIndexOf('<', m.index))))
    .map(m => m[1]);
}

test('every setting a page shows is in the tree', () => {
  assert.deepStrictEqual(
    shownTitles(SOURCES).filter(t => !listed.has(t)),
    []
  );
});

test('every setting in the tree is still on a page', () => {
  assert.deepStrictEqual(
    settings.filter(t => !SOURCES.includes(t)),
    []
  );
});

test('the title scan finds rows of each kind', () => {
  const found = shownTitles(SOURCES);
  for (const t of ['Duplicate tracks', 'Output device', 'Fade length', 'Factory Reset']) {
    assert.ok(found.includes(t), t);
  }
});
