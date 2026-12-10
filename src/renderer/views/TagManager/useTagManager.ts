import { useCallback, useEffect, useRef, useState } from 'react';
import { ipcRenderer } from 'electron';
import type { HeardResult } from '../../../main/ipc/tagLookup';
import type { TmFilesRequest, TmPath, TmWriteJob } from '../../../main/ipc/tagManager';
import {
  assignReleases,
  isMbid,
  matchTracks,
  type HeardFile,
  type LookupStatus,
  type Release,
  type ReleaseSummary,
  type TrackHit,
} from '../../../main/utils/tagLookup';
import { getTagManagerWrites } from '../../utils/LocStoreUtil';
import { readFiles } from './files';
import * as M from './model';

const invoke = (channel: string, payload?: unknown) => ipcRenderer.invoke(channel, payload);

/** Why a lookup stopped, naming the service that refused. */
export function problemText(service: 'MusicBrainz' | 'AcoustID', status: string): string {
  if (status === 'offline') return "You're offline.";
  if (status === 'off') return 'MusicBrainz lookups are off.';
  if (status === 'no-key') return 'AcoustID needs this computer connected again.';
  if (status === 'busy') {
    return `${service} is busy and turned the lookup away. Try again in a few minutes.`;
  }
  return `Couldn't reach ${service}. Try again.`;
}

export interface Busy {
  label: string;
  done: number;
  total: number;
}

export interface Writing {
  stage: 'covers' | 'tags' | 'library';
  total: number;
  done: number;
  coversDone: number;
  coversTotal: number;
  /** The file being written. */
  current: number | null;
  /** When the tags stage started: time left comes from elapsed time, not from counting events. */
  tagStart: number;
  stop: boolean;
  inLibrary: boolean;
}

export interface WriteResult {
  written: number;
  failed: number;
  stopped: boolean;
  reindexed: boolean;
  /** Files that were to get a cover the Cover Art Archive didn't have. */
  noCover: number;
}

const methodLabel = (m: M.Method) =>
  m === 'tags'
    ? 'Looking up by tags'
    : m === 'sound'
      ? 'Identifying by sound'
      : 'Looking up: tags first, then sound';

/** Tag Manager's state and the steps that change it: adding files, lookups, writing. */
export function useTagManager() {
  const [s, setS] = useState<M.TmState>(() => {
    const w = getTagManagerWrites();
    return { ...M.emptyState(), skip: M.skipFor(w.moreTags, w.musicBrainzIds) };
  });
  // The source of truth: the async steps read what they just wrote before React renders it.
  const ref = useRef(s);
  const alive = useRef(true);
  // Set on every mount: StrictMode's dev remount runs the cleanup once in between.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const update = useCallback((fn: (s: M.TmState) => M.TmState) => {
    ref.current = fn(ref.current);
    setS(ref.current);
  }, []);

  const [reading, setReading] = useState<{ done: number; total: number } | null>(null);
  const progress = useRef({ done: 0, total: 0 });

  /** Lists the files a request names, skipping ones already listed. */
  const add = useCallback(
    async (req: TmFilesRequest) => {
      const found = (await invoke('tag-manager-files', req)) as TmPath[];
      const have = new Set(ref.current.files.map(f => f.path));
      const fresh = found.filter(p => !have.has(p.path));
      if (fresh.length) {
        const p = progress.current;
        p.total += fresh.length;
        setReading({ ...p });
        const read = await readFiles(
          fresh,
          () => {
            // A render per file would crawl through a large library.
            if (++p.done % 25 === 0) setReading({ ...p });
          },
          () => alive.current
        );
        if (p.done >= p.total) {
          progress.current = { done: 0, total: 0 };
          setReading(null);
        } else {
          setReading({ ...p });
        }
        update(st => {
          const listed = new Set(st.files.map(f => f.path));
          return { ...st, files: [...st.files, ...read.filter(f => !listed.has(f.path))] };
        });
      }
      return {
        found: found.length,
        added: fresh.length,
        outside: fresh.every(p => p.trackId == null),
      };
    },
    [update]
  );

  const getRelease = useCallback(
    async (id: string): Promise<{ release: Release | null; status: LookupStatus }> => {
      const cached = ref.current.rels[id];
      if (cached) return { release: cached, status: 'ok' };
      const res = (await invoke('tag-lookup-release', { id })) as {
        status: LookupStatus;
        release?: Release;
      };
      if (res.release) update(st => M.addRelease(st, res.release!));
      return { release: res.release ?? null, status: res.status };
    },
    [update]
  );

  /** What AcoustID heard per file, for the tag panel's "also on" list. */
  const heard = useRef(new Map<number, HeardFile>());
  const heardLength = useRef(new Map<number, number>());

  /** Pairs files with a release by what was heard, their numbers, then their lengths. */
  const pairWith = useCallback(
    (files: M.TmFile[], release: Release, how?: M.How) => {
      const local = files.map(f => M.toLocal(f, heard.current.get(f.key)?.recordingIds));
      const pairs = matchTracks(local, release.tracks);
      update(st => {
        let next = M.addRelease(st, release);
        for (const l of local) {
          const t = pairs.get(l.id);
          if (t) {
            const way = how ?? M.howPaired(l, t);
            const f = M.byKey(next, l.id)!;
            const audio = heardLength.current.get(l.id);
            // fpcalc decodes the audio; a header can claim more than the file holds.
            const warn =
              way === 'audio' && audio != null && audio < f.duration - 10
                ? `AcoustID heard ${M.mmss(audio)} of audio, but the file says ${M.mmss(f.duration)}.`
                : undefined;
            next = M.pairFile(next, l.id, release.id, M.trackKey(t), way, warn);
            continue;
          }
          // Heard as a recording on this release whose track another file holds: a second copy.
          const ids = l.recordingIds ?? [];
          const own = release.tracks.find(x => ids.includes(x.recordingId));
          if (own) next = M.pairFile(next, l.id, release.id, M.trackKey(own), 'audio');
        }
        return next;
      });
    },
    [update]
  );

  const [busy, setBusy] = useState<Busy | null>(null);
  const running = useRef(false);
  const stopRun = useRef(false);

  /**
   * The version of an album that fits a folder best. The search's first result can be
   * a vinyl or deluxe edition with a track more or less, which shifts every file after
   * it; versions are tried until one takes every file on its own track number.
   */
  const fittest = useCallback(
    async (
      files: M.TmFile[],
      found: ReleaseSummary[],
      onProblem: (status: LookupStatus) => void
    ): Promise<Release | null> => {
      const local = files.map(f => M.toLocal(f, heard.current.get(f.key)?.recordingIds));
      const numbered = local.filter(l => l.track != null).length;
      // MusicBrainz can hold the same edition twice; one already here keeps a folder together.
      const here = new Set(ref.current.loaded);
      const candidates = M.releaseCandidates(found, files.length).sort(
        (a, b) => Number(here.has(b.id)) - Number(here.has(a.id))
      );
      let best: { release: Release; pairs: number; byNumber: number } | null = null;
      for (const c of candidates) {
        const { release, status } = await getRelease(c.id);
        if (!release) {
          onProblem(status);
          break;
        }
        const pairs = matchTracks(local, release.tracks);
        const byNumber = local.filter(l => {
          const t = pairs.get(l.id);
          return t && M.howPaired(l, t) === 'number';
        }).length;
        if (
          !best ||
          pairs.size > best.pairs ||
          (pairs.size === best.pairs && byNumber > best.byNumber)
        ) {
          best = { release, pairs: pairs.size, byNumber };
        }
        if (pairs.size === files.length && byNumber === numbered) break;
      }
      return best?.release ?? null;
    },
    [getRelease]
  );

  const run = useCallback(
    async (
      keys: number[],
      method: M.Method,
      label = methodLabel(method)
    ): Promise<M.RunResult | null> => {
      if (running.current) return null;
      const targets = keys.filter(k => !ref.current.pair[k] && M.byKey(ref.current, k));
      if (!targets.length) return null;
      running.current = true;
      stopRun.current = false;
      const out: M.RunResult = { paired: 0, notfound: 0, dup: 0, stopped: false };
      const open = () =>
        targets
          .map(k => M.byKey(ref.current, k))
          .filter(
            (f): f is M.TmFile =>
              !!f && !ref.current.pair[f.key] && ref.current.status[f.key] !== 'dup'
          );
      const halt = () => stopRun.current || !!out.problem || !alive.current;
      update(st => M.setStatus(st, targets, 'busy'));
      try {
        if (method !== 'sound') {
          // 0. Tagged before, by Tag Manager or Picard: the release the file names, no search.
          // A search could land on a duplicate edition and offer to rewrite every file.
          const tagged = new Map<string, M.TmFile[]>();
          for (const f of open()) {
            const id = f.cur.more?.mbReleaseId;
            if (isMbid(id)) tagged.set(id, [...(tagged.get(id) ?? []), f]);
          }
          for (const [i, [id, files]] of [...tagged].entries()) {
            if (halt()) break;
            setBusy({ label, done: i, total: tagged.size });
            const { release, status } = await getRelease(id);
            if (release) pairWith(files, release);
            else if (status !== 'not-found') out.problem = problemText('MusicBrainz', status);
          }
          // 1. One search per folder and album tag.
          const groups = M.albumGroups(open());
          const total = groups.reduce((n, g) => n + g.files.length, 0);
          let done = 0;
          for (const g of groups) {
            if (halt()) break;
            setBusy({ label, done, total });
            const res = (await invoke('tag-lookup-search', {
              artist: g.artist,
              album: g.album,
            })) as { status: LookupStatus; releases?: ReleaseSummary[] };
            if (res.status === 'ok' && res.releases?.length) {
              const release = await fittest(g.files, res.releases, status => {
                if (status !== 'not-found') out.problem = problemText('MusicBrainz', status);
              });
              if (release) pairWith(g.files, release);
            } else if (res.status !== 'not-found') {
              out.problem = problemText('MusicBrainz', res.status);
            }
            done += g.files.length;
          }
          // 2. Title and artist: the track closest in length.
          const byTitle = open().filter(f => f.cur.title && f.cur.artists?.length);
          for (const [i, f] of byTitle.entries()) {
            if (halt()) break;
            setBusy({ label, done: i, total: byTitle.length });
            const res = (await invoke('tag-lookup-recordings', {
              title: f.cur.title,
              artist: f.cur.artists![0],
            })) as { status: LookupStatus; hits?: TrackHit[] };
            if (res.status !== 'ok') {
              if (res.status !== 'not-found') out.problem = problemText('MusicBrainz', res.status);
              continue;
            }
            const hit = M.closestHit(res.hits ?? [], f.duration);
            if (!hit) continue;
            const { release } = await getRelease(hit.release.id);
            const t = release?.tracks.find(x => x.recordingId === hit.recordingId);
            if (release && t) {
              update(st =>
                M.pairFile(M.addRelease(st, release), f.key, release.id, M.trackKey(t), 'title')
              );
            }
          }
        }
        if (method !== 'tags' && !halt()) {
          // 3. Sound, one file at a time, then the release most of them are on.
          const files = open();
          const entries: { id: number; heard: HeardFile }[] = [];
          for (const [i, f] of files.entries()) {
            if (halt()) break;
            setBusy({
              label: method === 'sound' ? label : 'Identifying by sound',
              done: i,
              total: files.length,
            });
            const res = (await invoke('tag-lookup-hear', { path: f.path })) as HeardResult;
            if (res.heard?.recordingIds.length) {
              heard.current.set(f.key, res.heard);
              if (res.duration) heardLength.current.set(f.key, res.duration);
              entries.push({ id: f.key, heard: res.heard });
            } else if (res.status !== 'ok' && res.status !== 'unreadable') {
              out.problem = problemText('AcoustID', res.status);
            }
          }
          const byRelease = new Map<string, number[]>();
          for (const [id, rel] of assignReleases(entries)) {
            byRelease.set(rel, [...(byRelease.get(rel) ?? []), id]);
          }
          for (const [rel, ids] of byRelease) {
            if (stopRun.current || !alive.current) break;
            const { release } = await getRelease(rel);
            if (release) pairWith(ids.map(k => M.byKey(ref.current, k)!).filter(Boolean), release);
          }
        }
      } finally {
        out.stopped = stopRun.current;
        const left = open().map(f => f.key);
        const finished = !out.stopped && !out.problem;
        update(st => {
          let next = M.setStatus(
            st,
            targets.filter(k => st.status[k] === 'busy'),
            null
          );
          if (finished) {
            for (const k of left) {
              const f = M.byKey(next, k);
              if (f) next = M.setStatus(next, [k], 'notfound', M.notFoundNote(f, method));
            }
          }
          return next;
        });
        out.paired = targets.filter(k => ref.current.pair[k]).length;
        out.dup = targets.filter(k => ref.current.status[k] === 'dup').length;
        out.notfound = finished ? left.length : 0;
        running.current = false;
        setBusy(null);
      }
      return out;
    },
    [fittest, getRelease, pairWith, update]
  );

  const stopLookup = useCallback(() => {
    stopRun.current = true;
  }, []);

  /** Search › Match: pair the unmatched files given with this release. */
  const matchWith = useCallback(
    async (releaseId: string, keys: number[]) => {
      const { release, status } = await getRelease(releaseId);
      if (!release) return { status, paired: 0, total: keys.length, title: '' };
      const files = keys
        .map(k => M.byKey(ref.current, k))
        .filter((f): f is M.TmFile => !!f && !ref.current.pair[f.key]);
      pairWith(files, release);
      update(st => M.loadRelease(st, release.id));
      return {
        status,
        paired: files.filter(f => ref.current.pair[f.key]).length,
        total: files.length,
        title: release.title,
      };
    },
    [getRelease, pairWith, update]
  );

  const showRelease = useCallback(
    async (releaseId: string) => {
      const { release, status } = await getRelease(releaseId);
      if (release) update(st => M.loadRelease(st, release.id));
      return { release, status };
    },
    [getRelease, update]
  );

  const switchTo = useCallback(
    async (from: string, to: string) => {
      const { release, status } = await getRelease(to);
      if (release) update(st => M.switchVersion(st, from, to));
      return status;
    },
    [getRelease, update]
  );

  /** Search for this track › Use this. */
  const takeHit = useCallback(
    async (key: number, hit: TrackHit) => {
      const { release, status } = await getRelease(hit.release.id);
      const t =
        release?.tracks.find(x => x.recordingId === hit.recordingId) ??
        release?.tracks.find(x => x.disc === hit.disc && x.position === hit.position);
      if (!release || !t) return { status: release ? 'not-found' : status };
      update(st => M.moveTo(st, key, release.id, M.trackKey(t)));
      return { status: 'ok' as LookupStatus, release, track: t };
    },
    [getRelease, update]
  );

  /** The tag panel's "also on": the file goes to its recording on another release. */
  const moveHeard = useCallback(
    async (key: number, releaseId: string) => {
      const ids = heard.current.get(key)?.recordingIds ?? [];
      const { release } = await getRelease(releaseId);
      const t = release?.tracks.find(x => ids.includes(x.recordingId));
      if (release && t) update(st => M.moveTo(st, key, release.id, M.trackKey(t), 'audio'));
    },
    [getRelease, update]
  );

  const [writing, setWriting] = useState<Writing | null>(null);
  const writingRef = useRef<Writing | null>(null);

  const write = useCallback(
    /** `covers` false writes the tags alone, when cover lookups are off. */
    async (keys: number[], covers = true): Promise<WriteResult | null> => {
      if (writingRef.current) return null;
      const st = ref.current;
      const files = keys.map(k => M.byKey(st, k)).filter((f): f is M.TmFile => !!f);
      const wants = (f: M.TmFile) => covers && M.coverNew(st, f);
      const coverRels = [...new Set(files.filter(wants).map(f => st.pair[f.key].rel))];
      let W: Writing = {
        stage: coverRels.length ? 'covers' : 'tags',
        total: files.length,
        done: 0,
        coversDone: 0,
        coversTotal: coverRels.length,
        current: null,
        tagStart: Date.now(),
        stop: false,
        inLibrary: files.some(f => f.trackId != null),
      };
      const put = (patch: Partial<Writing>) => {
        W = { ...W, ...patch };
        writingRef.current = W;
        setWriting(W);
      };
      put({});
      const coverPath = new Map<string, string>();
      for (const rel of coverRels) {
        const res = (await invoke('tag-lookup-cover', {
          releaseId: rel,
          releaseGroupId: st.rels[rel]?.releaseGroupId,
        })) as { status: LookupStatus; path?: string };
        if (res.path) coverPath.set(rel, res.path);
        put({ coversDone: W.coversDone + 1 });
      }
      let noCover = 0;
      const jobs: TmWriteJob[] = files
        .map(f => {
          const fields = M.fieldsToWrite(st, f);
          const wantsCover = wants(f);
          const art = wantsCover ? coverPath.get(st.pair[f.key].rel) : undefined;
          if (wantsCover && !art) noCover++;
          return {
            key: f.key,
            path: f.path,
            trackId: f.trackId,
            fields: art ? { ...fields, artPath: art } : fields,
          };
        })
        .filter(j => Object.keys(j.fields).length);
      put({ stage: 'tags', tagStart: Date.now(), total: jobs.length });
      const onProgress = (
        _e: Electron.IpcRendererEvent,
        p: { stage: 'tags' | 'library'; done?: number; key?: number | null }
      ) =>
        put(
          p.stage === 'library'
            ? { stage: 'library', current: null }
            : { done: p.done ?? 0, current: p.key ?? null }
        );
      ipcRenderer.on('tag-manager-write-progress', onProgress);
      let res: {
        written: number[];
        failed: { key: number; error: string }[];
        stopped: boolean;
        reindexed: boolean;
      };
      try {
        res = await invoke('tag-manager-write', { jobs });
      } catch (err) {
        res = {
          written: [],
          failed: jobs.map(j => ({ key: j.key, error: (err as Error).message })),
          stopped: false,
          reindexed: true,
        };
      } finally {
        ipcRenderer.removeListener('tag-manager-write-progress', onProgress);
      }
      update(cur => {
        let next = M.afterWrite(cur, res.written);
        for (const f of res.failed) next = M.setStatus(next, [f.key], 'failed', f.error);
        return next;
      });
      writingRef.current = null;
      setWriting(null);
      return {
        written: res.written.length,
        failed: res.failed.length,
        stopped: res.stopped,
        reindexed: res.reindexed,
        noCover,
      };
    },
    [update]
  );

  const stopWrite = useCallback(() => {
    if (!writingRef.current) return;
    writingRef.current = { ...writingRef.current, stop: true };
    setWriting(writingRef.current);
    ipcRenderer.send('tag-manager-write-stop');
  }, []);

  return {
    s,
    update,
    add,
    reading,
    busy,
    run,
    stopLookup,
    matchWith,
    showRelease,
    switchTo,
    takeHit,
    moveHeard,
    heardOf: (key: number) => heard.current.get(key),
    writing,
    write,
    stopWrite,
    getRelease,
  };
}
