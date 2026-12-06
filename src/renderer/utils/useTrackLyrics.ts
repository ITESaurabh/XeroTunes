import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LrclibResult, LrclibStatus } from '../../main/utils/lrclib';
import {
  classify,
  resolveLyricSources,
  type LyricsOption,
  type LyricsSource,
} from './lyricsSource';
import { getLrclibLookup, setLrclibLookup } from './LocStoreUtil';
import { bestLyrics } from './lrc';

const { ipcRenderer } = window.require('electron');

/** Where an LRCLIB lookup stands. 'ask' is the first-time prompt. */
export type LrclibState =
  'idle' | 'loading' | 'ask' | Exclude<LrclibStatus, 'found' | 'not-cached'>;

/** What to say when LRCLIB came back empty-handed, as a heading and a line under it. */
export const LRCLIB_NOTES: Partial<Record<LrclibState, [string, string]>> = {
  off: [
    'No lyrics found',
    'Add a .lrc file next to the track, or turn on Online lyrics in Settings',
  ],
  'not-found': [
    'No lyrics found',
    'LRCLIB has none for this song. Try adding a .lrc file next to the track',
  ],
  instrumental: ['Instrumental', 'LRCLIB lists this song as having no lyrics'],
  private: ['Private mode is on', 'Online lyrics are paused until you turn it off'],
  offline: ["You're offline", 'Connect to the internet to look up lyrics on LRCLIB'],
  'no-tags': ['No lyrics found', 'This song needs a title and artist tag to look it up on LRCLIB'],
  busy: ['LRCLIB is busy', 'Try again in a minute from the source menu'],
  error: ["Couldn't reach LRCLIB", 'Try again later from the source menu'],
};

export interface TrackLyrics {
  /** Null while the song's own sources are still being read. */
  options: LyricsOption[] | null;
  /** The picked source, else the best (bestLyrics). Null when there are none, or LRCLIB is pending. */
  shown: LyricsOption | null;
  /** What the menu marks: LRCLIB while it is being looked up or asked about. */
  current: LyricsSource | null;
  lrclib: LrclibState;
  /** Picking LRCLIB when it isn't cached looks it up, prompt first if it's not turned on. */
  choose: (_source: LyricsSource | null) => void;
  /** 'later' closes the prompt and leaves the setting as it was. */
  answerPrompt: (_answer: 'on' | 'off' | 'later') => void;
  /** Re-reads the sources after a save and shows `source`, the one just written. */
  reload: (_source?: LyricsSource) => void;
}

/**
 * A song's lyrics from every source, and its LRCLIB lookup. With `autoFetch`, a
 * song with no synced lyrics is looked up straight away; the play bar sets it
 * only while the lyrics panel is open, so a song leaves the computer when asked for.
 */
export function useTrackLyrics(
  songPath: string | undefined,
  trackId: string | number | undefined,
  autoFetch: boolean
): TrackLyrics {
  const key = `${songPath ?? ''}|${trackId ?? ''}`;
  const keyRef = useRef(key);
  keyRef.current = key;

  // Tagged with the song they belong to: on the render a song changes, the last
  // song's empty list would otherwise start a lookup before this one's files are read.
  const [found, setFound] = useState<{ key: string; options: LyricsOption[] } | null>(null);
  const options = found?.key === key ? found.options : null;
  const [pick, setPick] = useState<LyricsSource | null>(null);
  const [lrclib, setLrclib] = useState<LrclibState>('idle');
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    setPick(null);
    setLrclib('idle');
  }, [key]);

  useEffect(() => {
    if (!songPath) return;
    let cancelled = false;
    const k = `${songPath}|${trackId ?? ''}`;
    void resolveLyricSources(songPath, trackId).then(list => {
      if (!cancelled) setFound({ key: k, options: list });
    });
    return () => {
      cancelled = true;
    };
  }, [songPath, trackId, reloads]);

  const fetchLrclib = useCallback(
    async (mode: 'auto' | 'force') => {
      const setting = getLrclibLookup();
      if (setting !== 'on') {
        // A song with no lyrics asks once; picking LRCLIB from the menu asks while it's off.
        setLrclib(setting === 'ask' || mode === 'force' ? 'ask' : 'off');
        return;
      }
      // A lookup that ends after the song changed must not land on the next one.
      const asked = keyRef.current;
      setLrclib('loading');
      let res: LrclibResult;
      try {
        res = (await ipcRenderer.invoke('lrclib-lyrics', { trackId, mode })) as LrclibResult;
      } catch {
        res = { status: 'error' };
      }
      if (keyRef.current !== asked) return;
      if (res.status === 'found' && res.lyrics) {
        const option = { ...classify(res.lyrics, 'LRCLIB'), at: res.fetchedAt ?? Date.now() };
        setFound(prev => ({
          key: asked,
          options: [
            ...(prev?.key === asked ? prev.options : []).filter(o => o.source !== 'LRCLIB'),
            option,
          ],
        }));
        // An automatic lookup competes on quality, so plain LRCLIB text doesn't hide plain local text.
        if (mode === 'force') setPick('LRCLIB');
        setLrclib('idle');
      } else {
        setLrclib(res.status === 'found' || res.status === 'not-cached' ? 'not-found' : res.status);
      }
    },
    [trackId]
  );

  // An LRCLIB option already says what LRCLIB has, so it also ends the loop after a plain answer.
  const upgradeable = !!options && !options.some(o => o.type === 'synced' || o.source === 'LRCLIB');

  useEffect(() => {
    if (autoFetch && upgradeable && lrclib === 'idle') void fetchLrclib('auto');
  }, [autoFetch, upgradeable, lrclib, fetchLrclib]);

  // Plain lyrics wait for the lookup, so synced ones don't replace them a moment after they show.
  const upgrading =
    autoFetch &&
    upgradeable &&
    !pick &&
    (lrclib === 'loading' || (lrclib === 'idle' && getLrclibLookup() === 'on'));

  const choose = useCallback(
    (source: LyricsSource | null) => {
      setPick(source);
      if (source === 'LRCLIB' && !options?.some(o => o.source === 'LRCLIB')) {
        void fetchLrclib('force');
      } else {
        setLrclib('idle');
      }
    },
    [options, fetchLrclib]
  );

  const answerPrompt = useCallback(
    (answer: 'on' | 'off' | 'later') => {
      if (answer === 'later') {
        setLrclib('idle');
        return;
      }
      setLrclibLookup(answer);
      if (answer === 'on') void fetchLrclib('force');
      else setLrclib('off');
    },
    [fetchLrclib]
  );

  const reload = useCallback((source: LyricsSource | null = null) => {
    setPick(source);
    setReloads(n => n + 1);
  }, []);

  const shown = useMemo(() => {
    if (!options?.length || upgrading) return null;
    if (pick) return options.find(o => o.source === pick) ?? null;
    return bestLyrics(options);
  }, [options, pick, upgrading]);

  return useMemo(
    () => ({
      options,
      shown,
      current: pick ?? shown?.source ?? null,
      lrclib,
      choose,
      answerPrompt,
      reload,
    }),
    [options, shown, pick, lrclib, choose, answerPrompt, reload]
  );
}
