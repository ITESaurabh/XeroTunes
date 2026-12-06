/**
 * Where a track's lyrics come from: a sidecar .lrc beside the file, the file's own
 * tags, the server, and LRCLIB's cache. The player and Lyric Studio list them all
 * and show the best (bestLyrics); the mood scan takes the first local one.
 *
 * One resolver rather than one per screen. Lyric Studio has to edit exactly what
 * the play bar is showing, and a second copy of this order would drift from it.
 */
import { ipcRenderer } from 'electron';
import { parseFile } from 'music-metadata';
import { toLrc } from './lrc';
import type { LrclibResult } from '../../main/utils/lrclib';

export type LyricsSource = 'LRC file' | 'Embedded' | 'Server' | 'LRCLIB';

/** Menu order, and the names people see. */
export const SOURCE_LABELS: Record<LyricsSource, string> = {
  'LRC file': '.lrc file',
  Embedded: 'Embedded',
  Server: 'Server',
  LRCLIB: 'LRCLIB',
};

export interface ResolvedLyrics {
  content: string;
  source: LyricsSource;
  type: 'synced' | 'unsynced';
}

/** One place a song's lyrics were found, and when that place last changed. */
export interface LyricsOption extends ResolvedLyrics {
  /** Epoch ms; 0 when there's no date to read, which sorts it oldest. */
  at: number;
}

/** An LRC line carrying a timestamp, i.e. lyrics that can follow playback. */
export const SYNCED_LRC = /\[\d{2}:\d{2}[.:]\d{2}/;

/** A streamed track: no local bytes to read, and no folder to hold a sidecar. */
export const isRemotePath = (songPath: string): boolean => /^https?:\/\//i.test(songPath);

export const classify = (content: string, source: LyricsSource): ResolvedLyrics => ({
  content,
  source,
  type: SYNCED_LRC.test(content) ? 'synced' : 'unsynced',
});

/** The `.lrc` beside the track: read first here, and where the studio saves. */
export function sidecarPathFor(songPath: string): string {
  const nodePath = window.require('path') as typeof import('path');
  const dir = nodePath.dirname(songPath);
  const base = nodePath.basename(songPath, nodePath.extname(songPath));
  return nodePath.join(dir, `${base}.lrc`);
}

export function syltToLrc(synchronisedText: Array<{ text: string; timestamp: number }>): string {
  return toLrc(synchronisedText.map(({ text, timestamp }) => ({ text, timeMs: timestamp })));
}

// A streamed track has no local file, but the server keeps its lyrics and
// hands them back as LRC, so everything downstream is the same.
async function readServer(trackId: string | number | undefined): Promise<ResolvedLyrics | null> {
  if (trackId == null) return null;
  try {
    const lrc = await ipcRenderer.invoke('get-remote-lyrics', { trackId });
    return typeof lrc === 'string' && lrc.trim() ? classify(lrc, 'Server') : null;
  } catch {
    return null;
  }
}

export async function resolveLyrics(
  songPath: string,
  trackId: string | number | undefined
): Promise<ResolvedLyrics | null> {
  if (isRemotePath(songPath)) return readServer(trackId);

  const fs = window.require('fs') as typeof import('fs');

  const lrcPath = sidecarPathFor(songPath);
  if (fs.existsSync(lrcPath)) {
    try {
      return classify(fs.readFileSync(lrcPath, 'utf8'), 'LRC file');
    } catch {
      /* unreadable sidecar; fall through to the tags */
    }
  }

  return readEmbedded(songPath);
}

/**
 * Every source a song has, LRCLIB's cache included, for the lyrics menu. Unlike
 * resolveLyrics it reads them all, and never goes online.
 */
export async function resolveLyricSources(
  songPath: string,
  trackId: string | number | undefined
): Promise<LyricsOption[]> {
  const options: LyricsOption[] = [];
  const fs = window.require('fs') as typeof import('fs');
  const mtime = (file: string) => {
    try {
      return fs.statSync(file).mtimeMs;
    } catch {
      return 0;
    }
  };

  if (isRemotePath(songPath)) {
    const server = await readServer(trackId);
    if (server) options.push({ ...server, at: 0 });
  } else {
    const lrcPath = sidecarPathFor(songPath);
    try {
      const content = fs.readFileSync(lrcPath, 'utf8');
      if (content.trim()) options.push({ ...classify(content, 'LRC file'), at: mtime(lrcPath) });
    } catch {
      /* no sidecar */
    }
    // The audio file's own date: tags carry none, so any tag edit counts as newer.
    const embedded = await readEmbedded(songPath);
    if (embedded) options.push({ ...embedded, at: mtime(songPath) });
  }

  if (trackId != null) {
    try {
      const cached = (await ipcRenderer.invoke('lrclib-lyrics', {
        trackId,
        mode: 'cache',
      })) as LrclibResult;
      if (cached.status === 'found' && cached.lyrics) {
        options.push({ ...classify(cached.lyrics, 'LRCLIB'), at: cached.fetchedAt ?? 0 });
      }
    } catch {
      /* the cache is a bonus */
    }
  }
  return options;
}

async function readEmbedded(songPath: string): Promise<ResolvedLyrics | null> {
  try {
    const metadata = await parseFile(songPath, { skipCovers: true });
    const nativeFrames = [
      ...(metadata.native['ID3v2.3'] ?? []),
      ...(metadata.native['ID3v2.4'] ?? []),
    ];

    const sylt = nativeFrames.find(f => f.id === 'SYLT');
    const syltVal = sylt?.value as
      | { synchronisedText?: Array<{ text: string; timestamp: number }> }
      | undefined;
    if (syltVal?.synchronisedText?.length) {
      return { content: syltToLrc(syltVal.synchronisedText), source: 'Embedded', type: 'synced' };
    }

    const uslt = nativeFrames.find(f => f.id === 'USLT');
    const usltVal = uslt?.value as { text?: string } | undefined;
    if (usltVal?.text) return classify(usltVal.text, 'Embedded');

    const commonLyrics = (metadata.common as unknown as Record<string, unknown>).lyrics;
    const lyricText = Array.isArray(commonLyrics)
      ? (commonLyrics as Array<{ text?: string } | string>)
          .map(l => (typeof l === 'string' ? l : (l?.text ?? '')))
          .filter(Boolean)
          .join('\n')
      : typeof commonLyrics === 'string'
        ? commonLyrics
        : null;
    // Whatever container carried this had nowhere to put timings.
    if (lyricText) return { content: lyricText, source: 'Embedded', type: 'unsynced' };
  } catch {
    /* unreadable tags */
  }

  return null;
}
