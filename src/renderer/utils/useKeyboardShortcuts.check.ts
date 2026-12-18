/** Self-check: run with `node src/renderer/utils/useKeyboardShortcuts.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import { matchesShortcut } from './useKeyboardShortcuts.ts';

const press = (
  key: string,
  mods: { ctrl?: boolean; meta?: boolean; alt?: boolean; shift?: boolean } = {}
) => ({
  key,
  ctrlKey: !!mods.ctrl,
  metaKey: !!mods.meta,
  altKey: !!mods.alt,
  shiftKey: !!mods.shift,
});

test('a bare letter fires with Caps Lock but not with a modifier', () => {
  assert.ok(matchesShortcut({ key: 'm' }, press('m')));
  assert.ok(matchesShortcut({ key: 'm' }, press('M')));
  assert.ok(!matchesShortcut({ key: 'm' }, press('M', { shift: true })));
  assert.ok(!matchesShortcut({ key: 'm' }, press('m', { ctrl: true })));
});

test('ctrl also matches Cmd', () => {
  assert.ok(matchesShortcut({ key: 'q', ctrl: true }, press('q', { ctrl: true })));
  assert.ok(matchesShortcut({ key: 'q', ctrl: true }, press('q', { meta: true })));
  assert.ok(!matchesShortcut({ key: 'q', ctrl: true }, press('q')));
});

test('a digit fires whether or not Shift typed it', () => {
  assert.ok(matchesShortcut({ key: '5' }, press('5')));
  assert.ok(matchesShortcut({ key: '5' }, press('5', { shift: true })));
  assert.ok(!matchesShortcut({ key: '5' }, press('%', { shift: true })));
  assert.ok(!matchesShortcut({ key: '5' }, press('5', { ctrl: true })));
  assert.ok(matchesShortcut({ key: '5', ctrl: true }, press('5', { ctrl: true, shift: true })));
});

test('Shift still separates arrow shortcuts', () => {
  assert.ok(
    matchesShortcut({ key: 'ArrowRight', shift: true }, press('ArrowRight', { shift: true }))
  );
  assert.ok(!matchesShortcut({ key: 'ArrowRight' }, press('ArrowRight', { shift: true })));
  assert.ok(
    !matchesShortcut(
      { key: 'ArrowRight', ctrl: true },
      press('ArrowRight', { ctrl: true, alt: true })
    )
  );
});
