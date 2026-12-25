/** Self-check: run with `node src/renderer/utils/leftMenu.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import { arrangeMenu, visibleMenu } from './leftMenu.ts';

const defaults = ['songs', 'albums', 'divider:1', 'genres', 'years', 'divider:2', 'vinyl'];

test('no saved order gives the default order', () => {
  assert.deepEqual(arrangeMenu(defaults, []), defaults);
});

test('a saved order is kept, unknown and repeated ids dropped', () => {
  const saved = [
    'vinyl',
    'songs',
    'gone',
    'songs',
    'albums',
    'divider:1',
    'genres',
    'years',
    'divider:2',
  ];
  assert.deepEqual(arrangeMenu(defaults, saved), [
    'vinyl',
    'songs',
    'albums',
    'divider:1',
    'genres',
    'years',
    'divider:2',
  ]);
});

test('an item the save predates lands after its default neighbour', () => {
  const saved = ['years', 'songs', 'divider:1', 'genres', 'divider:2', 'vinyl'];
  assert.deepEqual(arrangeMenu(defaults, saved), [
    'years',
    'songs',
    'albums',
    'divider:1',
    'genres',
    'divider:2',
    'vinyl',
  ]);
  assert.deepEqual(arrangeMenu(['new', ...defaults], defaults), ['new', ...defaults]);
});

test('a separator the user added is kept where they put it', () => {
  const saved = [
    'songs',
    'divider:added',
    'albums',
    'divider:1',
    'genres',
    'years',
    'divider:2',
    'vinyl',
  ];
  assert.deepEqual(arrangeMenu(defaults, saved), saved);
  assert.deepEqual(visibleMenu(saved, []), saved);
});

test('a removed default separator stays hidden', () => {
  const order = arrangeMenu(defaults, ['songs', 'albums', 'genres', 'years', 'divider:2', 'vinyl']);
  assert.deepEqual(visibleMenu(order, ['divider:1']), [
    'songs',
    'albums',
    'genres',
    'years',
    'divider:2',
    'vinyl',
  ]);
});

test('hiding drops items and the separators left stranded', () => {
  assert.deepEqual(visibleMenu(defaults, ['genres', 'years']), [
    'songs',
    'albums',
    'divider:1',
    'vinyl',
  ]);
  assert.deepEqual(visibleMenu(defaults, ['songs', 'albums']), [
    'genres',
    'years',
    'divider:2',
    'vinyl',
  ]);
  assert.deepEqual(visibleMenu(defaults, ['vinyl']), [
    'songs',
    'albums',
    'divider:1',
    'genres',
    'years',
  ]);
  assert.deepEqual(visibleMenu(['divider:1', 'divider:2'], []), []);
});
