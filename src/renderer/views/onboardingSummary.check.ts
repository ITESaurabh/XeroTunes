// node --test: onboarding's last page says what is really on.
import assert from 'node:assert';
import { test } from 'node:test';
import type { AppSettings } from '../../config/app_settings.ts';
import { setupSummary } from './onboardingSummary.ts';

const NOTHING = { folders: 0, servers: 0, scrobblers: [] };

/** Only the keys the summary reads, all off. */
const settings = (patch: object = {}, playback: object = {}, theme: object = {}) =>
  ({
    theme: { mode: 0, activeTheme: 'Theme A', ...theme },
    playback: { transitions: { auto: 'off' }, normalization: 'off', ...playback },
    lrclibLookup: 'ask',
    smartShuffleEnabled: true,
    ...patch,
  }) as unknown as AppSettings;

test('nothing picked', () => {
  assert.deepStrictEqual(setupSummary(settings(), NOTHING), {
    appearance: 'Theme A, follows the system',
    music: 'Nothing added yet',
    online: 'Everything off',
    playback: 'Gapless, everything else off',
  });
});

test('a one-mode theme says so, whatever the mode setting is', () => {
  const s = settings({}, {}, { mode: 1 });
  assert.equal(setupSummary(s, NOTHING).appearance, 'Theme A, light');
  assert.equal(
    setupSummary(s, { ...NOTHING, lockedMode: 'dark' }).appearance,
    'Theme A, always dark'
  );
});

test('counts sources', () => {
  assert.equal(setupSummary(settings(), { ...NOTHING, folders: 1 }).music, '1 folder');
  assert.equal(
    setupSummary(settings(), { ...NOTHING, folders: 2, servers: 1 }).music,
    '2 folders, 1 server'
  );
});

test('lists what is on, in step order', () => {
  const s = settings(
    { lrclibLookup: 'on', discordPresenceEnabled: true, closeToTray: true },
    { transitions: { auto: 'all' }, normalization: 'track' }
  );
  const out = setupSummary(s, { ...NOTHING, scrobblers: ['ListenBrainz'] });
  assert.equal(out.online, 'Online lyrics, ListenBrainz, Discord Presence');
  assert.equal(out.playback, 'Crossfade, ReplayGain, Close to tray');
});

test('Smart Shuffle needs all three of its switches', () => {
  const on = { moodAnalysisEnabled: true, smartRecommendationsEnabled: true };
  const line = (patch: object) => setupSummary(settings(patch), NOTHING).playback;
  assert.equal(line(on), 'Smart Shuffle');
  for (const off of ['moodAnalysisEnabled', 'smartRecommendationsEnabled', 'smartShuffleEnabled']) {
    assert.equal(line({ ...on, [off]: false }), 'Gapless, everything else off', off);
  }
});
