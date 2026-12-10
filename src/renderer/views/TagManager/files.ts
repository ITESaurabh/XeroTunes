import path from 'path';
import { parseFile } from 'music-metadata';
import type { TmPath } from '../../../main/ipc/tagManager';
import { MULTI_SEPARATOR, type TmFile } from './model';

let nextKey = 1;

async function readOne(p: TmPath): Promise<TmFile> {
  const meta = await parseFile(p.path).catch(() => null);
  const c = meta?.common;
  return {
    key: nextKey++,
    path: p.path,
    trackId: p.trackId,
    folder: path.dirname(p.path),
    name: path.basename(p.path),
    duration: meta?.format.duration ?? 0,
    cur: c
      ? {
          title: c.title,
          artists: c.artist ? [c.artist] : [],
          album: c.album,
          albumArtists: c.albumartist ? [c.albumartist] : [],
          year: c.year ?? null,
          track: c.track?.no ?? null,
          disc: c.disk?.no ?? null,
          more: {
            genre: c.genre?.join(MULTI_SEPARATOR),
            trackTotal: c.track?.of ? String(c.track.of) : undefined,
            discTotal: c.disk?.of ? String(c.disk.of) : undefined,
            composer: c.composer?.join(MULTI_SEPARATOR),
            conductor: c.conductor?.join(MULTI_SEPARATOR),
            label: c.label?.join(MULTI_SEPARATOR),
            isrc: c.isrc?.[0],
            albumArtistSort: c.albumartistsort,
            releaseType: c.releasetype?.join('/'),
            releaseStatus: c.releasestatus,
            releaseCountry: c.releasecountry,
            mbRecordingId: c.musicbrainz_recordingid,
            mbReleaseId: c.musicbrainz_albumid,
            mbReleaseGroupId: c.musicbrainz_releasegroupid,
            mbArtistId: c.musicbrainz_artistid?.join('/'),
            mbAlbumArtistId: c.musicbrainz_albumartistid?.join('/'),
          },
        }
      : {},
    hasCover: !!c?.picture?.length,
  };
}

// Read when a tile shows, not when listed, so a library's covers never all sit in memory.
// Keyed by file key, not path: a re-read file gets a new key and its new cover.
// ponytail: LRU of 200; a tile scrolled back after eviction reads its file again.
const coverUrls = new Map<number, Promise<string | null>>();

export function coverUrl(key: number, filePath: string): Promise<string | null> {
  let url = coverUrls.get(key);
  if (url) {
    coverUrls.delete(key);
  } else {
    url = parseFile(filePath)
      .then(m => {
        const pic = m.common.picture?.[0];
        return pic
          ? URL.createObjectURL(new Blob([pic.data as unknown as BlobPart], { type: pic.format }))
          : null;
      })
      .catch(() => null);
  }
  coverUrls.set(key, url);
  if (coverUrls.size > 200) {
    const [oldest, old] = coverUrls.entries().next().value!;
    coverUrls.delete(oldest);
    void old.then(u => u && URL.revokeObjectURL(u));
  }
  return url;
}

/** Reads several files at once: parsing waits on the disk more than it computes. */
export async function readFiles(
  paths: TmPath[],
  onRead: () => void,
  alive: () => boolean
): Promise<TmFile[]> {
  const out: TmFile[] = [];
  let next = 0;
  const worker = async () => {
    while (next < paths.length && alive()) {
      out.push(await readOne(paths[next++]));
      onRead();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}
