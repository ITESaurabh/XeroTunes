import { BrowserWindow, dialog, ipcMain, nativeTheme, screen } from 'electron';
import fs from 'fs';
import path from 'path';
import db from '../db';
import { IDENTITY } from '../../config/channel';
import { isTaggable } from '../../config/constants';
import { guardClose } from '../utils/closeGuard';
import { openHelp } from './help';
import type { TagFields } from '../utils/tagWriter';

// 1280 × 680 still fits both steps; smaller only when the screen itself is.
const MIN_WIDTH = 1280;
const MIN_HEIGHT = 680;

/** A file Tag Manager can list: library files carry their track id, outside files null. */
export interface TmPath {
  path: string;
  trackId: number | null;
}

/** One file for `tag-manager-write`: only the fields that change, plus the cover's temp path. */
export interface TmWriteJob {
  key: number;
  path: string;
  trackId: number | null;
  fields: TagFields;
}

export interface TmFilesRequest {
  trackIds?: number[];
  /** Files or folders; a folder brings every taggable file under it. */
  paths?: string[];
  source?: 'no-cover';
}

async function taggableUnder(p: string): Promise<string[]> {
  const stat = await fs.promises.stat(p).catch(() => null);
  if (!stat) return [];
  if (!stat.isDirectory()) return isTaggable(p) ? [p] : [];
  const names = await fs.promises.readdir(p, { recursive: true }).catch(() => [] as string[]);
  return names.map(n => path.join(p, n)).filter(isTaggable);
}

async function resolveFiles(req: TmFilesRequest): Promise<TmPath[]> {
  const out = new Map<string, TmPath>();
  const uriOf = db.prepare('SELECT Uri FROM Track WHERE Id = ? AND SourceId IS NULL');
  const idOf = db.prepare('SELECT Id FROM Track WHERE Uri = ? AND SourceId IS NULL');
  const ids = (Array.isArray(req.trackIds) ? req.trackIds : []).filter(Number.isInteger);
  if (req.source === 'no-cover') {
    const rows = db
      .prepare('SELECT Id FROM Track WHERE SourceId IS NULL AND Duration > 0 AND AlbumArt IS NULL')
      .all() as { Id: number }[];
    ids.push(...rows.map(r => r.Id));
  }
  for (const id of ids) {
    const row = uriOf.get(id) as { Uri: string } | undefined;
    if (row && isTaggable(row.Uri)) out.set(row.Uri, { path: row.Uri, trackId: id });
  }
  for (const p of Array.isArray(req.paths) ? req.paths : []) {
    if (typeof p !== 'string') continue;
    for (const file of await taggableUnder(p)) {
      if (out.has(file)) continue;
      const row = idOf.get(file) as { Id: number } | undefined;
      out.set(file, { path: file, trackId: row?.Id ?? null });
    }
  }
  return [...out.values()];
}

export function registerTagManagerIpc(mainWin: BrowserWindow, entry: string) {
  let win: BrowserWindow | null = null;
  // Files asked for before the renderer listens wait here: dom-ready fires
  // before React effects run, so sending then could drop them.
  let pending: number[] = [];
  // Set once the renderer has asked for them; files opened after that are sent.
  let listening = false;

  function open(trackIds: number[] = []) {
    if (trackIds.length) {
      if (listening && win && !win.isDestroyed()) win.webContents.send('tag-manager-add', trackIds);
      else pending.push(...trackIds);
    }
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      return;
    }
    // getNormalBounds: a minimised window's bounds sit off-screen on Windows.
    const { workArea } = screen.getDisplayMatching(mainWin.getNormalBounds());
    const minWidth = Math.min(MIN_WIDTH, workArea.width);
    const minHeight = Math.min(MIN_HEIGHT, workArea.height);
    const width = Math.max(minWidth, Math.round(workArea.width * 0.9));
    const height = Math.max(minHeight, Math.round(workArea.height * 0.9));
    const tm = new BrowserWindow({
      minWidth,
      minHeight,
      width,
      height,
      x: workArea.x + Math.round((workArea.width - width) / 2),
      y: workArea.y + Math.round((workArea.height - height) / 2),
      show: false,
      backgroundColor: '#201e23',
      darkTheme: nativeTheme.shouldUseDarkColors,
      trafficLightPosition: { x: 13, y: 8 },
      frame: false,
      titleBarStyle: 'hidden',
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        webSecurity: process.env.NODE_ENV !== 'development',
      },
    });
    win = tm;
    tm.setMenu(null);
    if (process.platform === 'win32') {
      tm.setAppDetails({ appId: IDENTITY.appId, relaunchDisplayName: IDENTITY.productName });
    }
    guardClose(tm);
    const sendMaximized = () => tm.webContents.send('expand-state', tm.isMaximized());
    tm.on('maximize', sendMaximized);
    tm.on('unmaximize', sendMaximized);
    tm.webContents.on('before-input-event', (event, input) => {
      if (
        (input.control && input.shift && input.key.toLowerCase() === 'i') ||
        input.key === 'F12'
      ) {
        tm.webContents.openDevTools();
        event.preventDefault();
      }
      if (input.key === 'F1' && input.type === 'keyDown') {
        openHelp();
        event.preventDefault();
      }
    });
    tm.webContents.on('did-start-loading', () => {
      listening = false;
    });
    tm.once('ready-to-show', () => tm.show());
    tm.on('closed', () => {
      if (win !== tm) return;
      win = null;
      pending = [];
      listening = false;
    });
    tm.loadURL(entry).catch(err => console.error('[tag-manager] Load failed:', err));
  }

  ipcMain.on('open-tag-manager', (_e, payload?: { trackIds?: unknown }) => {
    const ids = Array.isArray(payload?.trackIds) ? payload.trackIds : [];
    open(ids.filter(Number.isInteger));
  });

  /**
   * The files opened with the window; empty means start from the library's
   * untagged files. Kept, not handed over once: React's dev remount asks twice.
   */
  ipcMain.handle('tag-manager-ready', e => {
    if (!win || e.sender !== win.webContents) return [];
    listening = true;
    return pending;
  });

  ipcMain.handle('tag-manager-files', (_e, req: TmFilesRequest) => resolveFiles(req ?? {}));

  ipcMain.handle('tag-manager-pick-folder', async (e, payload?: { library?: boolean }) => {
    const parent = BrowserWindow.fromWebContents(e.sender);
    const first = payload?.library
      ? (db.prepare('SELECT Uri FROM MusicFolder LIMIT 1').get() as { Uri: string } | undefined)
      : undefined;
    const options: Electron.OpenDialogOptions = {
      properties: ['openDirectory'],
      defaultPath: first?.Uri,
    };
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options);
    return result.canceled ? null : (result.filePaths[0] ?? null);
  });

  // A preview in Tag Manager and the player would otherwise play over each other.
  ipcMain.on('player-pause', () => {
    if (!mainWin.isDestroyed()) mainWin.webContents.send('player-pause');
  });

  // Left open, it would keep the app running with no main window on Windows and Linux.
  mainWin.on('closed', () => {
    if (win && !win.isDestroyed()) win.destroy();
  });
}
