/** Self-check: run with `node src/main/utils/powerCommand.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import { canForcePower, powerCommand, supportedPowerActions } from './powerCommand.ts';

test('Windows shuts down and signs out now, with /f only when forced', () => {
  assert.deepEqual(powerCommand('win32', 'shutdown', false)?.args, ['/s', '/t', '0']);
  assert.deepEqual(powerCommand('win32', 'shutdown', true)?.args, ['/s', '/f', '/t', '0']);
  assert.deepEqual(powerCommand('win32', 'signout', false)?.args, ['/l']);
  assert.deepEqual(powerCommand('win32', 'signout', true)?.args, ['/l', '/f']);
});

test('sleep is never forced', () => {
  for (const platform of ['win32', 'darwin', 'linux']) {
    assert.equal(canForcePower(platform, 'sleep'), false);
    assert.deepEqual(powerCommand(platform, 'sleep', true), powerCommand(platform, 'sleep', false));
  }
  assert.equal(powerCommand('win32', 'sleep', false)?.file, 'powershell.exe');
  assert.deepEqual(powerCommand('darwin', 'sleep', false)?.args, ['sleepnow']);
  assert.deepEqual(powerCommand('linux', 'sleep', false)?.args, ['suspend']);
});

test('Linux ignores inhibitors only on a forced shutdown, and has no sign out', () => {
  assert.deepEqual(powerCommand('linux', 'shutdown', false)?.args, ['poweroff']);
  assert.deepEqual(powerCommand('linux', 'shutdown', true)?.args, ['poweroff', '-i']);
  assert.equal(powerCommand('linux', 'signout', false), null);
  assert.deepEqual(supportedPowerActions('linux'), ['sleep', 'shutdown']);
});

test('macOS has no forced variants', () => {
  assert.equal(canForcePower('darwin', 'shutdown'), false);
  assert.deepEqual(
    powerCommand('darwin', 'shutdown', true),
    powerCommand('darwin', 'shutdown', false)
  );
  assert.match(powerCommand('darwin', 'signout', false)?.args[1] ?? '', /log out"?$/);
  assert.deepEqual(supportedPowerActions('darwin'), ['sleep', 'signout', 'shutdown']);
});

test('an unknown platform gets no commands', () => {
  assert.deepEqual(supportedPowerActions('freebsd'), []);
});
