import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  LinearProgress,
  Paper,
  Snackbar,
  Typography,
} from '@mui/material';
import { ipcRenderer, webUtils } from 'electron';
import { Icon } from '@iconify/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import arrowRightIcon from '@iconify/icons-fluent/arrow-right-20-regular';
import arrowLeftIcon from '@iconify/icons-fluent/arrow-left-20-regular';
import flashIcon from '@iconify/icons-fluent/flash-24-filled';
import checkIcon from '@iconify/icons-fluent/checkmark-16-regular';
import type { TmFilesRequest } from '../../../main/ipc/tagManager';
import type { UntaggedTrack } from '../../../main/ipc/tagLookup';
import type { LookupStatus, ReleaseSummary, TrackHit } from '../../../main/utils/tagLookup';
import AddTracksDialog from '../../components/AddTracksDialog';
import { getCoverArtLookup, getMusicBrainzLookup } from '../../utils/LocStoreUtil';
import { refreshCoversOn } from './parts';
import { setNavGuard } from '../../utils/navGuard';
import FilesPane, { type AddSource } from './FilesPane';
import ReleasesPane from './ReleasesPane';
import TagPanel from './TagPanel';
import ReviewStep, { type Filter } from './ReviewStep';
import PreviewBar from './PreviewBar';
import { DoneScreen, WritingScreen } from './screens';
import {
  AutoTagDialog,
  CloseDialog,
  LookupGate,
  TrackSearchDialog,
  type GateNeed,
} from './dialogs';
import { useTagManager, type WriteResult } from './useTagManager';
import { DRILL, paneSx, splitSx } from './sx';
import * as M from './model';

const invoke = (channel: string, payload?: unknown) => ipcRenderer.invoke(channel, payload);

function Step(props: {
  n: number;
  title: string;
  sub: string;
  on?: boolean;
  ok?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const lit = props.on || props.ok;
  return (
    <ButtonBase
      disabled={props.disabled}
      onClick={props.onClick}
      sx={{
        minHeight: 44,
        gap: 1.25,
        py: 0.25,
        pl: 1,
        pr: 2,
        borderRadius: 0.5,
        textAlign: 'left',
        transition: 'background-color 0.15s',
        bgcolor: props.on ? 'surfaces.selection' : undefined,
        opacity: props.disabled ? 0.5 : 1,
        '&:hover': { bgcolor: props.on ? 'surfaces.selection' : 'action.hover' },
      }}
    >
      <Box
        sx={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 13,
          fontWeight: 600,
          flexShrink: 0,
          bgcolor: props.ok ? 'success.main' : lit ? 'primary.main' : 'action.selected',
          color: lit ? 'primary.contrastText' : 'text.secondary',
        }}
      >
        {props.ok ? <Icon icon={checkIcon} width={16} /> : props.n}
      </Box>
      <Box>
        <Typography
          variant="body2"
          sx={{ fontWeight: 600, color: props.on ? 'primary.main' : undefined }}
        >
          {props.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {props.sub}
        </Typography>
      </Box>
    </ButtonBase>
  );
}

type Gate = { need: GateNeed; skipLabel?: string; resume: (skip: boolean) => void };

export default function TagManagerView() {
  const tm = useTagManager();
  const { s, update } = tm;
  const [sel, setSel] = useState<Set<number>>(() => new Set());
  const anchor = useRef<number | null>(null);
  // Folders start closed; one opens when tapped, or when a file in it is selected from
  // elsewhere (the review table, a release card) so the selection is in view.
  const [openFolders, setOpenFolders] = useState<Set<string>>(() => new Set());
  const [view, setView] = useState<'work' | 'review' | 'done'>('work');
  const [filter, setFilter] = useState<Filter>('all');
  const [preview, setPreview] = useState<{ key: number; playing: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [overFiles, setOverFiles] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [trackFor, setTrackFor] = useState<number | null>(null);
  const [gate, setGate] = useState<Gate | null>(null);
  const [closeAsk, setCloseAsk] = useState(false);
  const closeAnswer = useRef<((ok: boolean) => void) | null>(null);
  const [lastWrite, setLastWrite] = useState<WriteResult | null>(null);
  const writeRun = useRef<Promise<unknown> | null>(null);
  const [panelH, setPanelH] = useState(300);
  // The Files column's share of the row, so it keeps its proportion as the window resizes.
  const [filesFr, setFilesFr] = useState(1 / 2.35);
  const colsRef = useRef<HTMLDivElement | null>(null);
  const drillX = useReducedMotion() ? 0 : 24;
  const workRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => M.groupByFolder(s.files), [s.files]);
  const order = useMemo(() => groups.flatMap(g => g.files.map(f => f.key)), [groups]);
  const selKeys = order.filter(k => sel.has(k));
  const busy = !!tm.busy;
  const unmatched = s.files.filter(f => !s.pair[f.key]);
  const changesN = s.files.filter(f => M.hasChanges(s, f)).length;
  const toWrite = s.files.filter(f => M.included(s, f));

  const addAndSay = useCallback(
    async (req: TmFilesRequest, folder?: string) => {
      try {
        const { found, added, outside } = await tm.add(req);
        if (!found) {
          setToast(folder ? `No files that can be tagged in ${folder}.` : 'Nothing to add.');
        } else if (!added) {
          setToast(
            folder ? `${folder} is already in the list.` : 'Those files are already in the list.'
          );
        } else if (folder && outside) {
          setToast(
            `Added ${M.plural(added, 'file')} from ${folder}. They stay where they are and aren't added to your library.`
          );
        } else {
          setToast(`Added ${M.plural(added, 'file')}.`);
        }
      } catch (err) {
        setToast(`Couldn't add files: ${(err as Error).message}`);
      }
    },
    // tm.add is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const onAdd = async (source: AddSource) => {
    if (source === 'search') return setSearching(true);
    if (source === 'no-cover') return addAndSay({ source });
    if (source === 'untagged') {
      const rows = (await invoke('get-untagged-tracks')) as UntaggedTrack[];
      return addAndSay({ trackIds: rows.map(r => r.Id) });
    }
    const folder = (await invoke('tag-manager-pick-folder', {
      library: source === 'library-folder',
    }).catch(() => null)) as string | null;
    if (folder) await addAndSay({ paths: [folder] }, folder);
  };

  // Main holds the files the window was opened with until this listens.
  useEffect(() => {
    let live = true;
    const onOpenWith = (_e: Electron.IpcRendererEvent, trackIds: number[]) =>
      void addAndSay({ trackIds });
    ipcRenderer.on('tag-manager-add', onOpenWith);
    invoke('tag-manager-ready')
      .then(async (trackIds: number[]) => {
        if (!live) return;
        if (trackIds.length) return tm.add({ trackIds });
        const rows = (await invoke('get-untagged-tracks')) as UntaggedTrack[];
        if (!live) return;
        await tm.add({ trackIds: rows.map(r => r.Id), source: 'no-cover' });
      })
      .catch(err => setToast(`Couldn't read the library: ${(err as Error).message}`));
    return () => {
      live = false;
      ipcRenderer.removeListener('tag-manager-add', onOpenWith);
    };
    // tm.add is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addAndSay]);

  // A folder dropped from Explorer or Finder lands in Files wherever it's let go.
  useEffect(() => {
    const fromDisk = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const onOver = (e: DragEvent) => {
      if (!fromDisk(e)) return;
      e.preventDefault();
      e.dataTransfer!.dropEffect = 'copy';
      setDropping(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!e.relatedTarget) setDropping(false);
    };
    const onDrop = (e: DragEvent) => {
      setDragging(false);
      if (!fromDisk(e)) return;
      e.preventDefault();
      setDropping(false);
      const paths = [...e.dataTransfer!.files].map(f => webUtils.getPathForFile(f)).filter(Boolean);
      if (paths.length) void addAndSay({ paths }, paths.length === 1 ? paths[0] : undefined);
    };
    const onEnd = () => {
      setDragging(false);
      setOverFiles(false);
    };
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('dragend', onEnd);
    return () => {
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('dragend', onEnd);
    };
  }, [addAndSay]);

  const selectOnly = (keys: number[]) => {
    setSel(new Set(keys));
    anchor.current = keys[0] ?? null;
    const folders = keys.map(k => M.byKey(s, k)?.folder).filter((d): d is string => !!d);
    setOpenFolders(prev =>
      folders.every(d => prev.has(d)) ? prev : new Set([...prev, ...folders])
    );
  };
  const onPick = useCallback(
    (key: number, e: React.MouseEvent) => {
      setSel(prev => {
        const next = M.pick(order, prev, anchor.current, key, {
          shift: e.shiftKey,
          toggle: e.ctrlKey || e.metaKey,
        });
        anchor.current = next.anchor;
        return next.sel;
      });
      // A file picked on a release card shows in Files too.
      const folder = M.byKey(s, key)?.folder;
      if (folder) setOpenFolders(prev => (prev.has(folder) ? prev : new Set(prev).add(folder)));
    },
    [order, s]
  );
  const onTick = useCallback((key: number) => {
    anchor.current = key;
    setSel(prev => M.pick([], prev, null, key, { toggle: true }).sel);
  }, []);
  const onTickFolder = useCallback((g: M.FolderGroup) => {
    setSel(prev => {
      const next = new Set(prev);
      const all = g.files.every(f => prev.has(f.key));
      for (const f of g.files) {
        if (all) next.delete(f.key);
        else next.add(f.key);
      }
      return next;
    });
  }, []);
  const onFold = useCallback((folder: string) => {
    setOpenFolders(prev => {
      const next = new Set(prev);
      if (!next.delete(folder)) next.add(folder);
      return next;
    });
  }, []);
  const onPlay = useCallback((key: number) => {
    setPreview(p => (p?.key === key ? { key, playing: !p.playing } : { key, playing: true }));
  }, []);
  const onStep = (dir: 1 | -1) => {
    if (!order.length) return;
    const at = preview ? order.indexOf(preview.key) : -1;
    const key = order[(at + dir + order.length) % order.length];
    setPreview({ key, playing: true });
    if (view === 'work') selectOnly([key]);
  };
  const onDragFile = useCallback((key: number) => {
    // After the drag image is taken: a layout change inside dragstart cancels the drag.
    setTimeout(() => setDragging(true));
    setSel(prev => (prev.has(key) ? prev : new Set([key])));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !preview) return;
      // A focused control already answers Space itself.
      if ((e.target as HTMLElement).closest('input, textarea, button, [role="button"]')) return;
      e.preventDefault();
      setPreview(p => p && { ...p, playing: !p.playing });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview]);

  /** What's switched off that this needs; null when nothing is. */
  const missing = async (method: M.Method | null, covers: boolean): Promise<GateNeed | null> => {
    const mb = method !== null && !getMusicBrainzLookup();
    let sound = false;
    if (method && method !== 'tags') {
      const acct = (await invoke('acoustid-account').catch(() => null)) as {
        linked?: boolean;
        fpcalcReady?: boolean;
      } | null;
      sound = !(acct?.linked && acct.fpcalcReady);
    }
    const cov = covers && !getCoverArtLookup();
    return mb || sound || cov ? { mb, sound, covers: cov } : null;
  };

  /** Runs `then` once the lookups the method needs are on, asking in place when they're not. */
  const withLookups = async (method: M.Method, then: (m: M.Method) => Promise<void> | void) => {
    const need = await missing(method, false);
    if (!need) return then(method);
    const resume = async (skip: boolean) => {
      const m = skip ? 'tags' : method;
      const again = await missing(m, false);
      if (again) return setGate(g => g && { ...g, need: again });
      setGate(null);
      await then(m);
    };
    setGate({
      need,
      skipLabel: method === 'tags+sound' && need.sound && !need.mb ? 'Tags only' : undefined,
      resume: skip => void resume(skip),
    });
  };

  const say = (out: M.RunResult | null, after = '') => {
    if (!out) return;
    setToast([M.summary(out) + after, out.problem].filter(Boolean).join('. '));
  };

  const onLookup = (method: M.Method) => {
    const keys = selKeys.filter(k => !s.pair[k]);
    if (!keys.length) {
      setToast('Those files are already matched. Unpair them to look them up again.');
      return;
    }
    void withLookups(method, async m => say(await tm.run(keys, m)));
  };

  const onAutoStart = (scope: 'all' | 'sel', method: M.Method, policy: M.TmState['policy']) => {
    setAutoOpen(false);
    update(st => ({ ...st, policy, cover: {} }));
    const keys = (scope === 'sel' ? selKeys : order).filter(k => !s.pair[k]);
    void withLookups(method, async m => {
      const out = await tm.run(
        keys,
        m,
        m === 'sound' ? 'Auto tag: identifying by sound' : 'Auto tag: tags first, then sound'
      );
      // Stays on step 1: checking the matches comes first, and moving on is the person's call.
      if (!out) return;
      if (out.stopped || out.problem) return say(out);
      say(out, '. Nothing is written yet: check the matches, then press Next: review changes');
    });
  };

  const searchReleases = useCallback(async (query: string) => {
    if (!getMusicBrainzLookup()) return { status: 'off' as LookupStatus };
    return (await invoke('tag-lookup-search', { query })) as {
      status: LookupStatus;
      releases?: ReleaseSummary[];
    };
  }, []);
  const searchTracks = useCallback(async (title: string, artist: string) => {
    if (!getMusicBrainzLookup()) return { status: 'off' as LookupStatus };
    return (await invoke('tag-lookup-recordings', { title, artist })) as {
      status: LookupStatus;
      hits?: TrackHit[];
    };
  }, []);

  const startWrite = async (keys: number[], covers: boolean) => {
    const run = tm.write(keys, covers);
    writeRun.current = run;
    const result = await run;
    writeRun.current = null;
    if (!result) return;
    setLastWrite(result);
    setView('done');
    setSel(new Set());
    setPreview(p => (p && keys.includes(p.key) ? null : p));
  };

  const onWrite = async (keys = toWrite.map(f => f.key)) => {
    if (!keys.length) return;
    const wantsCovers = keys.some(k => {
      const f = M.byKey(s, k);
      return f && M.coverNew(s, f);
    });
    const need = await missing(null, wantsCovers);
    if (!need) return startWrite(keys, true);
    setGate({
      need,
      skipLabel: 'Write without covers',
      resume: skip => {
        if (!skip && !getCoverArtLookup()) return;
        setGate(null);
        void startWrite(keys, !skip);
      },
    });
  };

  const guarded = changesN > 0 || !!tm.writing;
  useEffect(() => {
    if (!guarded) return;
    return setNavGuard(
      () =>
        new Promise<boolean>(resolve => {
          closeAnswer.current = resolve;
          setCloseAsk(true);
        })
    );
  }, [guarded]);

  const answerClose = async (ok: boolean) => {
    setCloseAsk(false);
    if (ok && tm.writing) {
      tm.stopWrite();
      await writeRun.current;
    }
    closeAnswer.current?.(ok);
    closeAnswer.current = null;
  };

  /** Follows a drag from the grip it started on, with the distance moved. */
  const dragFrom = (e: React.PointerEvent<HTMLElement>, move: (dx: number, dy: number) => void) => {
    const grip = e.currentTarget;
    const x0 = e.clientX;
    const y0 = e.clientY;
    grip.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => move(ev.clientX - x0, ev.clientY - y0);
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', () => grip.removeEventListener('pointermove', onMove), {
      once: true,
    });
  };

  const onSplit = (e: React.PointerEvent<HTMLDivElement>) => {
    const h0 = panelH;
    const max = (workRef.current?.offsetHeight ?? 600) - 220;
    dragFrom(e, (_dx, dy) => setPanelH(Math.max(120, Math.min(h0 - dy, max))));
  };

  // The grid's minimums (360px Files, 480px releases) bound the drag.
  const onSplitCols = (e: React.PointerEvent<HTMLDivElement>) => {
    const w0 = e.currentTarget.previousElementSibling?.getBoundingClientRect().width ?? 0;
    const room = (colsRef.current?.clientWidth ?? 1200) - 8;
    dragFrom(e, dx => setFilesFr(Math.max(360, Math.min(w0 + dx, room - 480)) / room));
  };

  const W = tm.writing;
  const shown = W ? 'writing' : view;
  const reviewing = shown === 'review';
  const lookN = s.files.filter(f => M.category(s, f) === 'look').length;
  const status = W
    ? `Writing ${W.done} of ${W.total}…`
    : reviewing
      ? `${toWrite.length} of ${M.plural(changesN, 'changed file')} ticked${
          lookN
            ? `. ${lookN === 1 ? '1 needs a look and starts' : `${lookN} need a look and start`} unticked.`
            : '.'
        }`
      : changesN
        ? `${M.plural(changesN, 'file')} with unwritten changes`
        : shown === 'done'
          ? ''
          : 'No changes yet';
  const previewFile = (preview && M.byKey(s, preview.key)) || null;
  const playing = preview?.playing ? preview.key : null;
  const failed = s.files.filter(f => s.status[f.key] === 'failed');

  return (
    // A Paper like the main window's content panel: in dark mode MUI lightens a Paper by
    // its elevation, so a plain box in the paper colour comes out darker than the main window.
    <Paper
      square
      sx={{
        height: '100vh',
        pt: '32px',
        display: 'flex',
        flexDirection: 'column',
        // Steps slide in from the right; unclipped, the window shows scrollbars mid-slide.
        overflow: 'clip',
      }}
    >
      <Box component="nav" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 1 }}>
        <Step
          n={1}
          on={shown === 'work'}
          disabled={!!W}
          title="Match and edit"
          sub="Find releases, check pairings, edit tags"
          onClick={() => setView('work')}
        />
        <Box sx={{ width: 36, height: 2, bgcolor: 'divider', flexShrink: 0 }} />
        <Step
          n={2}
          on={reviewing || shown === 'writing'}
          ok={shown === 'done'}
          disabled={!((changesN || shown !== 'work') && !busy)}
          title="Review and write"
          sub={
            shown === 'done' && lastWrite
              ? `Wrote ${M.plural(lastWrite.written, 'file')}`
              : 'See every change, then write it to the files'
          }
          onClick={() => {
            setView('review');
            setFilter('all');
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Typography variant="body2" color={changesN ? 'text.primary' : 'text.secondary'}>
          {status}
        </Typography>
        {reviewing && (
          <>
            <Button
              variant="outlined"
              startIcon={<Icon icon={arrowLeftIcon} width={20} />}
              onClick={() => setView('work')}
            >
              Back
            </Button>
            <Button variant="contained" disabled={!toWrite.length} onClick={() => void onWrite()}>
              Write tags to {M.plural(toWrite.length, 'file')}
            </Button>
          </>
        )}
        {shown === 'work' && (
          <>
            <Button
              variant="contained"
              startIcon={<Icon icon={flashIcon} width={20} />}
              disabled={busy || !unmatched.length}
              onClick={() => setAutoOpen(true)}
              title="Looks up every file by its tags, then by sound for the ones the tags can't place, and pairs them with release tracks. Nothing is written until you press Write tags."
            >
              Auto tag
            </Button>
            <Button
              variant="outlined"
              disabled={!changesN || busy}
              endIcon={<Icon icon={arrowRightIcon} width={20} />}
              onClick={() => {
                setView('review');
                setFilter('all');
              }}
            >
              Next: review changes{changesN ? ` (${changesN})` : ''}
            </Button>
          </>
        )}
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', px: 1, pb: 1 }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={shown}
            initial={{ opacity: 0, x: drillX }}
            animate={{ opacity: 1, x: 0, transition: DRILL }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
          >
            {shown === 'work' && (
              <Box
                ref={workRef}
                sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
              >
                <AnimatePresence initial={false}>
                  {tm.busy && (
                    <Box
                      key="busy"
                      component={motion.div}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={DRILL}
                      sx={{ overflow: 'hidden', flexShrink: 0 }}
                    >
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          mb: 1,
                          pl: 2,
                          pr: 1,
                          py: 0.5,
                          borderRadius: 0.5,
                          bgcolor: 'surfaces.selection',
                        }}
                      >
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {tm.busy.label}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {tm.busy.done} of {tm.busy.total}
                        </Typography>
                        <LinearProgress
                          variant={tm.busy.total ? 'determinate' : 'indeterminate'}
                          value={tm.busy.total ? (100 * tm.busy.done) / tm.busy.total : 0}
                          sx={{ flex: 1, maxWidth: 320 }}
                        />
                        <Box sx={{ flex: 1 }} />
                        <Button variant="outlined" onClick={tm.stopLookup}>
                          Stop
                        </Button>
                      </Box>
                    </Box>
                  )}
                </AnimatePresence>
                <Box
                  ref={colsRef}
                  sx={{
                    flex: 1,
                    minHeight: 0,
                    display: 'grid',
                    gridTemplateColumns: `minmax(360px, ${filesFr}fr) 8px minmax(480px, ${1 - filesFr}fr)`,
                  }}
                >
                  <FilesPane
                    s={s}
                    groups={groups}
                    sel={sel}
                    openFolders={openFolders}
                    reading={tm.reading}
                    dropping={dropping || overFiles}
                    busy={busy}
                    playing={playing}
                    onPick={onPick}
                    onTick={onTick}
                    onTickFolder={onTickFolder}
                    onFold={onFold}
                    onPlay={onPlay}
                    onRemove={() => {
                      const keys = selKeys;
                      update(st => M.removeFiles(st, keys));
                      setPreview(p => (p && keys.includes(p.key) ? null : p));
                      setSel(new Set());
                      setToast(
                        `Removed ${M.plural(keys.length, 'file')} from Tag Manager. Nothing on disk changed; Add brings them back.`
                      );
                    }}
                    onAdd={source => void onAdd(source)}
                    onLookup={onLookup}
                    onFindTrack={setTrackFor}
                    onDragFile={onDragFile}
                    onDragOverFiles={setOverFiles}
                    onDropFile={key => {
                      setDragging(false);
                      update(st => M.unpair(st, key));
                      selectOnly([key]);
                    }}
                  />
                  <Box
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Drag to resize the files list"
                    onPointerDown={onSplitCols}
                    sx={splitSx('col')}
                  />
                  <ReleasesPane
                    s={s}
                    sel={sel}
                    playing={playing}
                    dragging={dragging}
                    busy={busy}
                    unmatched={unmatched.length}
                    onAuto={() => setAutoOpen(true)}
                    onPick={onPick}
                    onPlay={onPlay}
                    onDragFile={onDragFile}
                    onUnpair={key => update(st => M.unpair(st, key))}
                    onDropFile={(key, rel, track) => {
                      setDragging(false);
                      update(st => M.moveTo(st, key, rel, track));
                      selectOnly([key]);
                    }}
                    onPut={(rel, track) => {
                      const keys = selKeys.filter(k => !s.pair[k]);
                      const { state, placed } = M.putFiles(s, keys, rel, track);
                      update(() => state);
                      if (keys.length > placed.length) {
                        setToast(
                          `${keys.length - placed.length} didn't fit: the tracks after this one are taken.`
                        );
                      }
                      selectOnly(placed);
                    }}
                    onSelectRelease={rel => selectOnly(M.onRel(s, rel))}
                    onDropRelease={rel => update(st => M.dropRelease(st, rel))}
                    onVersions={groupId =>
                      invoke('tag-lookup-versions', { releaseGroupId: groupId }) as Promise<{
                        status: LookupStatus;
                        releases?: ReleaseSummary[];
                      }>
                    }
                    onSwitchVersion={(from, to) =>
                      void tm.switchTo(from, to).then(st => {
                        if (st !== 'ok') setToast("Couldn't load that version. Try again.");
                      })
                    }
                    onSearch={searchReleases}
                    onMatch={id => {
                      const keys = selKeys.filter(k => !s.pair[k]);
                      void tm.matchWith(id, keys).then(r => {
                        if (!r.title) return setToast("Couldn't load that release. Try again.");
                        setToast(
                          r.paired === r.total
                            ? `Paired ${M.plural(r.paired, 'file')} with ${r.title}.`
                            : `Paired ${r.paired} of ${r.total} with ${r.title}. The rest didn't fit its tracks.`
                        );
                      });
                    }}
                    onLoad={id =>
                      void tm
                        .showRelease(id)
                        .then(({ release }) =>
                          setToast(
                            release
                              ? `Loaded ${release.title}. Drag files onto its tracks, or select files and use Put selected here.`
                              : "Couldn't load that release. Try again."
                          )
                        )
                    }
                  />
                </Box>
                <Box
                  role="separator"
                  aria-label="Drag to resize the tag panel"
                  onPointerDown={onSplit}
                  sx={splitSx('row')}
                />
                <Box
                  sx={{
                    ...(paneSx as object),
                    flex: `0 0 ${selKeys.length ? panelH : 84}px`,
                  }}
                >
                  <TagPanel
                    s={s}
                    keys={selKeys}
                    heardOf={tm.heardOf}
                    onEdit={(keys, k, v) => update(st => M.editField(st, keys, k, v))}
                    onKeep={(keys, k) => update(st => M.keepCurrent(st, keys, k))}
                    onUseMb={(keys, k) => update(st => M.takeMusicBrainz(st, keys, k))}
                    onCover={(keys, on) =>
                      update(st => ({
                        ...st,
                        cover: { ...st.cover, ...Object.fromEntries(keys.map(k => [k, on])) },
                      }))
                    }
                    onFindTrack={setTrackFor}
                    onPlay={onPlay}
                    onMoveHeard={(key, rel) => void tm.moveHeard(key, rel)}
                  />
                </Box>
              </Box>
            )}

            {shown === 'review' && (
              <ReviewStep
                s={s}
                filter={filter}
                playing={playing}
                onFilter={setFilter}
                onTick={key => {
                  const f = M.byKey(s, key);
                  if (f) update(st => ({ ...st, tick: { ...st.tick, [key]: !M.included(st, f) } }));
                }}
                onTickGroup={(keys, on) =>
                  update(st => ({
                    ...st,
                    tick: { ...st.tick, ...Object.fromEntries(keys.map(k => [k, on])) },
                  }))
                }
                onEdit={(key, k, v) => update(st => M.editField(st, [key], k, v))}
                onKeep={(key, k) => update(st => M.keepCurrent(st, [key], k))}
                onToggleCover={key => {
                  const f = M.byKey(s, key);
                  if (f)
                    update(st => ({ ...st, cover: { ...st.cover, [key]: !M.coverNew(st, f) } }));
                }}
                onPolicy={policy => update(st => ({ ...st, policy, cover: {} }))}
                onSkip={(ks, skip) => update(st => M.setSkip(st, ks, skip))}
                onPlay={onPlay}
                onShow={keys => {
                  setView('work');
                  selectOnly(keys);
                }}
              />
            )}

            {shown === 'writing' && W && (
              <WritingScreen
                W={W}
                current={W.current != null ? M.byKey(s, W.current) : undefined}
                onStop={tm.stopWrite}
              />
            )}

            {shown === 'done' && lastWrite && (
              <DoneScreen
                result={lastWrite}
                left={s.files.length}
                unwritten={
                  s.files.filter(f => M.hasChanges(s, f) && s.status[f.key] !== 'failed').length
                }
                free={unmatched.length}
                failed={failed}
                notes={s.note}
                onRetry={() => void onWrite(failed.map(f => f.key))}
                onReview={() => {
                  setView('review');
                  setFilter('all');
                }}
                onAuto={() => {
                  setView('work');
                  setAutoOpen(true);
                }}
                onBack={() => setView('work')}
                onClose={() => ipcRenderer.send('closeWindow')}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </Box>

      <PreviewBar
        file={previewFile}
        playing={!!preview?.playing}
        onPlayingChange={on => setPreview(p => p && { ...p, playing: on })}
        onStep={onStep}
        onClose={() => setPreview(null)}
      />
      <Snackbar
        open={!!toast}
        message={toast}
        autoHideDuration={6000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        // Clear of the title bar, which MUI's own top offset would sit under.
        sx={{ top: '40px !important' }}
      />
      <AddTracksDialog
        open={searching}
        onClose={() => setSearching(false)}
        onAdd={ids =>
          addAndSay({ trackIds: ids.filter((id): id is number => typeof id === 'number') })
        }
      />
      <AutoTagDialog
        open={autoOpen}
        freeAll={unmatched.length}
        freeSel={selKeys.filter(k => !s.pair[k]).length}
        policy={s.policy}
        onClose={() => setAutoOpen(false)}
        onStart={onAutoStart}
      />
      <TrackSearchDialog
        s={s}
        file={trackFor != null ? (M.byKey(s, trackFor) ?? null) : null}
        playing={playing === trackFor}
        onPlay={() => trackFor != null && onPlay(trackFor)}
        onClose={() => setTrackFor(null)}
        onSearch={searchTracks}
        onUse={hit => {
          const key = trackFor!;
          void tm.takeHit(key, hit).then(r => {
            if (!('release' in r) || !r.release || !r.track) {
              setToast("Couldn't load that release. Try again.");
              return;
            }
            setTrackFor(null);
            selectOnly([key]);
            setToast(
              `${M.byKey(s, key)?.name} is now on ${r.release.title}, track ${M.trackLabel(r.release, r.track)}.`
            );
          });
        }}
      />
      <LookupGate
        need={gate?.need ?? null}
        skipLabel={gate?.skipLabel}
        onClose={() => {
          refreshCoversOn();
          setGate(null);
        }}
        onContinue={skip => {
          refreshCoversOn();
          gate?.resume(skip);
        }}
      />
      <CloseDialog
        open={closeAsk}
        changes={changesN}
        writing={W ? { done: W.done, total: W.total } : null}
        onKeep={() => void answerClose(false)}
        onClose={() => void answerClose(true)}
      />
    </Paper>
  );
}
