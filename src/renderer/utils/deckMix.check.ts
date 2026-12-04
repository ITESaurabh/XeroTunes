/** Self-check: run with `node src/renderer/utils/deckMix.check.ts`. */
import assert from 'node:assert';
import { test } from 'node:test';
import {
  autoFadeSeconds,
  crossfadeSeconds,
  fadeCurve,
  gainMode,
  manualFadeSeconds,
  measuredLoudness,
  needsGraph,
  normalizationDb,
  normalizationOf,
  replayGainOf,
  volumeGain,
  volumePosition,
} from './deckMix.ts';
import { DEFAULT_TRANSITION_SETTINGS, parseTransitions } from '../../config/transitions.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≈ ${b}`);

test('off, or nothing known about the file, plays at unity', () => {
  assert.equal(normalizationDb({ trackGainDb: -6, trackPeak: 1 }, 'off'), 0);
  assert.equal(normalizationDb(null, 'track'), 0);
  assert.equal(normalizationDb({}, 'album'), 0);
});

test('track and album modes pick their tag; album falls back to track', () => {
  const info = { trackGainDb: -7, trackPeak: 1, albumGainDb: -5, albumPeak: 1 };
  assert.equal(normalizationDb(info, 'track'), -7);
  assert.equal(normalizationDb(info, 'album'), -5);
  assert.equal(normalizationDb({ trackGainDb: -7, trackPeak: 1 }, 'album'), -7);
});

test('a boost stops where the peak reaches full scale', () => {
  // Peak at half scale is -6.02 dB, so +9 dB is cut to +6.02.
  near(normalizationDb({ trackGainDb: 9, trackPeak: 0.5 }, 'track'), 20 * Math.log10(2));
  assert.equal(normalizationDb({ trackGainDb: 3, trackPeak: 0.1 }, 'track'), 3);
  // No peak: turn down only.
  assert.equal(normalizationDb({ trackGainDb: 4 }, 'track'), 0);
  assert.equal(normalizationDb({ trackGainDb: -4 }, 'track'), -4);
});

test('untagged files use measured loudness against the same reference', () => {
  assert.equal(normalizationDb({ lufs: -9, peakDb: 0 }, 'track'), -9);
  assert.equal(normalizationDb({ lufs: -24, peakDb: -10 }, 'album'), 6);
  assert.equal(normalizationDb({ lufs: -24, peakDb: -2 }, 'track'), 2);
  // A tag the measurement agrees with wins, album gain included.
  const agreeing = { trackGainDb: -8, trackPeak: 1, albumGainDb: -6, lufs: -9, peakDb: 0 };
  assert.equal(normalizationDb(agreeing, 'track'), -8);
  assert.equal(normalizationDb(agreeing, 'album'), -6);
  // The loudness written as the gain, or a 0 placeholder: the measurement wins, album too.
  const loudnessAsGain = { trackGainDb: -16.6, albumGainDb: -16.6, lufs: -16.1, peakDb: -3 };
  near(normalizationDb(loudnessAsGain, 'track'), -1.9);
  near(normalizationDb(loudnessAsGain, 'album'), -1.9);
  near(normalizationDb({ trackGainDb: 0, lufs: -8.1, peakDb: 0 }, 'track'), -9.9);
  // A tag without a peak borrows the measured one, so it can still rise.
  near(normalizationDb({ trackGainDb: 2, lufs: -20, peakDb: -6 }, 'track'), 2);
  // Digital silence measures -Infinity.
  assert.equal(normalizationDb({ lufs: -Infinity, peakDb: -Infinity }, 'track'), 0);
});

test('ReplayGain tags read with or without the dB unit, in any container', () => {
  assert.deepStrictEqual(
    replayGainOf({
      'ID3v2.3': [
        { id: 'TXXX:REPLAYGAIN_TRACK_GAIN', value: '-7.1' },
        { id: 'TXXX:REPLAYGAIN_TRACK_PEAK', value: '0.988' },
      ],
    }),
    { trackGainDb: -7.1, trackPeak: 0.988, albumGainDb: undefined, albumPeak: undefined }
  );
  const vorbis = replayGainOf({ vorbis: [{ id: 'REPLAYGAIN_ALBUM_GAIN', value: '+2.30 dB' }] });
  assert.equal(vorbis?.albumGainDb, 2.3);
  const mp4 = replayGainOf({
    iTunes: [{ id: '----:com.apple.iTunes:replaygain_track_gain', value: '-3.5 dB' }],
  });
  assert.equal(mp4?.trackGainDb, -3.5);
  // No readable gain: null, so playback falls back to a Quality Check.
  assert.equal(replayGainOf({ vorbis: [{ id: 'REPLAYGAIN_TRACK_GAIN', value: 'loud' }] }), null);
  assert.equal(replayGainOf({ vorbis: [{ id: 'REPLAYGAIN_TRACK_PEAK', value: '1.0' }] }), null);
  assert.equal(replayGainOf({}), null);
});

test('the applied gain says where it came from, for Properties', () => {
  const agreeing = { trackGainDb: -8, trackPeak: 1, lufs: -9, peakDb: 0 };
  assert.deepStrictEqual(normalizationOf(agreeing, 'track'), {
    db: -8,
    source: 'track',
    tagIgnored: false,
  });
  assert.equal(normalizationOf({ ...agreeing, albumGainDb: -6 }, 'album').source, 'album');
  // Album mode with no album tag says it used the track tag.
  assert.equal(normalizationOf(agreeing, 'album').source, 'track');
  const wrong = normalizationOf({ trackGainDb: -16.6, lufs: -16.1, peakDb: -3 }, 'track');
  assert.equal(wrong.source, 'measurement');
  assert.equal(wrong.tagIgnored, true);
  assert.deepStrictEqual(normalizationOf(null, 'track'), {
    db: 0,
    source: null,
    tagIgnored: false,
  });
});

test('Opus R128 gains move from -23 to the ReplayGain reference; ReplayGain tags win', () => {
  assert.equal(
    replayGainOf({ vorbis: [{ id: 'R128_TRACK_GAIN', value: '-2560' }] })?.trackGainDb,
    -5
  );
  assert.equal(replayGainOf({ vorbis: [{ id: 'R128_ALBUM_GAIN', value: '0' }] })?.albumGainDb, 5);
  const both = replayGainOf({
    vorbis: [
      { id: 'R128_TRACK_GAIN', value: '-2560' },
      { id: 'REPLAYGAIN_TRACK_GAIN', value: '-7.0 dB' },
    ],
  });
  assert.equal(both?.trackGainDb, -7);
});

test('songs with neither tags nor a measurement get the preamp, never a boost', () => {
  assert.deepStrictEqual(normalizationOf(null, 'track', -16, -6), {
    db: -6,
    source: 'preamp',
    tagIgnored: false,
  });
  assert.equal(normalizationOf({}, 'album', -16, -6).source, 'preamp');
  assert.equal(normalizationOf(null, 'off', -16, -6).db, 0);
  assert.equal(normalizationOf(null, 'track', -16, 3).db, 0);
  // A song with something to go on ignores the preamp.
  assert.equal(normalizationOf({ lufs: -8, peakDb: 0 }, 'track', -16, -6).source, 'measurement');
});

test('Auto takes album gain only for the album being played, in order', () => {
  const album = '/main_window/albums/12';
  assert.equal(gainMode('auto', album, 12, false), 'album');
  assert.equal(gainMode('auto', `${album}?sort=disc`, '12', false), 'album');
  assert.equal(gainMode('auto', album, 12, true), 'track');
  assert.equal(gainMode('auto', album, 13, false), 'track');
  assert.equal(gainMode('auto', '/main_window/songs', 12, false), 'track');
  assert.equal(gainMode('auto', null, 12, false), 'track');
  assert.equal(gainMode('album', '/main_window/songs', 12, true), 'album');
  assert.equal(gainMode('off', album, 12, false), 'off');
});

test('the volume curve spreads loudness evenly and round-trips saved gains', () => {
  const db = (p: number) => 20 * Math.log10(volumeGain(p));
  assert.equal(volumeGain(0), 0);
  assert.equal(volumeGain(100), 1);
  // Each tenth of the travel is a few dB, not 20 dB at the bottom and 1 at the top.
  near(db(50) - db(40), 40 * Math.log10(50 / 40));
  assert.ok(db(20) - db(10) < 20 && db(100) - db(90) > 1.5);
  // 10% stays audible.
  near(db(10), -40);
  // A volume saved as linear 30% still plays at 30%.
  near(volumeGain(volumePosition(0.3)), 0.3);
  near(volumePosition(volumeGain(46)), 46);
  assert.equal(volumeGain(150), 1);
  assert.equal(volumeGain(NaN), 0);
  assert.equal(volumePosition(-1), 0);
});

test('a Quality Check report yields its loudness, or nothing', () => {
  const report = JSON.stringify({ metrics: { lufs: -6.2, peakDb: 0 } });
  assert.deepStrictEqual(measuredLoudness(report), { lufs: -6.2, peakDb: 0 });
  assert.equal(measuredLoudness(JSON.stringify({ metrics: {} })), null);
  assert.equal(measuredLoudness('{not json'), null);
  assert.equal(measuredLoudness(null), null);
});

test('a louder target moves tags and measurements alike, still under the peak', () => {
  assert.equal(normalizationDb({ trackGainDb: -10, trackPeak: 1 }, 'track', -14), -6);
  assert.equal(normalizationDb({ lufs: -8, peakDb: 0 }, 'track', -14), -6);
  assert.equal(normalizationDb({ lufs: -8, peakDb: 0 }, 'track', -16), -8);
  // A dynamic master peaking at -2 dBFS can rise 2 dB, not the 4 the target asks for.
  assert.equal(normalizationDb({ lufs: -18, peakDb: -2 }, 'track', -14), 2);
  // Off and unknown stay at unity whatever the target.
  assert.equal(normalizationDb({ trackGainDb: -10, trackPeak: 1 }, 'off', -14), 0);
  assert.equal(normalizationDb(null, 'track', -14), 0);
});

test('fade length is the setting, cut to a third of the shorter track', () => {
  assert.equal(crossfadeSeconds(0, 200, 200), 0);
  assert.equal(crossfadeSeconds(8, 200, 200), 8);
  assert.equal(crossfadeSeconds(8, 12, 200), 4);
  assert.equal(crossfadeSeconds(8, 200, 9), 3);
  assert.equal(crossfadeSeconds(8, 200, NaN), 8);
  assert.equal(crossfadeSeconds(8, Infinity, 200), 0);
  assert.equal(crossfadeSeconds(8, NaN, 200), 0);
});

test('fade curves run end to end and keep the summed power constant', () => {
  const out = fadeCurve('out');
  const inn = fadeCurve('in');
  near(out[0], 1);
  near(out[out.length - 1], 0);
  near(inn[0], 0);
  near(inn[inn.length - 1], 1);
  for (let i = 0; i < out.length; i++) near(out[i] ** 2 + inn[i] ** 2, 1);
});

const join = { shuffle: false, sameAlbum: false, outgoingS: 200, incomingS: 200 };
const t = (over: Partial<typeof DEFAULT_TRANSITION_SETTINGS>) => ({
  ...DEFAULT_TRANSITION_SETTINGS,
  crossfadeSeconds: 6,
  ...over,
});

test('automatic crossfade follows the mode', () => {
  assert.equal(autoFadeSeconds(t({ auto: 'off' }), join), 0);
  assert.equal(autoFadeSeconds(t({ auto: 'all' }), { ...join, sameAlbum: true }), 6);
  assert.equal(autoFadeSeconds(t({ auto: 'albums' }), { ...join, sameAlbum: true }), 0);
  assert.equal(autoFadeSeconds(t({ auto: 'albums' }), join), 6);
  assert.equal(autoFadeSeconds(t({ auto: 'shuffle' }), join), 0);
  assert.equal(autoFadeSeconds(t({ auto: 'shuffle' }), { ...join, shuffle: true }), 6);
  // Still cut to a third of a short song.
  assert.equal(autoFadeSeconds(t({ auto: 'all' }), { ...join, outgoingS: 9 }), 3);
});

test('a skip crossfades over the short or the full length', () => {
  assert.equal(manualFadeSeconds(t({ manual: 'off' })), 0);
  assert.equal(manualFadeSeconds(t({ manual: 'short', shortCrossfadeMs: 300 })), 0.3);
  assert.equal(manualFadeSeconds(t({ manual: 'full' })), 6);
});

test('defaults stay off the Web Audio graph', () => {
  assert.equal(needsGraph(DEFAULT_TRANSITION_SETTINGS), false);
  assert.equal(needsGraph(t({ seekFade: true })), true);
  assert.equal(needsGraph(t({ manual: 'short' })), true);
});

test('stored transitions are checked, clamped and snapped', () => {
  assert.deepEqual(parseTransitions(undefined), DEFAULT_TRANSITION_SETTINGS);
  assert.deepEqual(parseTransitions('junk'), DEFAULT_TRANSITION_SETTINGS);
  const p = parseTransitions({
    auto: 'sometimes',
    manual: 'full',
    crossfadeSeconds: 40,
    shortCrossfadeMs: 333,
    pauseFade: 'yes',
    seekFadeMs: Number.NaN,
  });
  assert.equal(p.auto, 'off');
  assert.equal(p.manual, 'full');
  assert.equal(p.crossfadeSeconds, 12);
  assert.equal(p.shortCrossfadeMs, 350);
  assert.equal(p.pauseFade, true);
  assert.equal(p.seekFadeMs, DEFAULT_TRANSITION_SETTINGS.seekFadeMs);
});
