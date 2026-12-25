import path from 'path';
import { app, Menu, nativeImage, Tray, type BrowserWindow } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';
import { IDENTITY } from '../../config/channel';

/** Sent by the play bar on every play, pause and song change. */
export interface TrayNowPlaying {
  isPlaying: boolean;
  title?: string;
  artist?: string;
}

/**
 * Windows and Linux only; macOS has the Dock menu.
 *
 * ponytail: Electron can't tell whether a Linux panel shows tray icons (stock GNOME
 * doesn't). There, Close to tray hides the window with no icon; opening the app again
 * brings it back.
 */
let tray: Tray | null = null;
let owner: BrowserWindow | null = null;
let nowPlaying: TrayNowPlaying = { isPlaying: false };

/** Passed in because settings.json is read and written in mainProcess. */
export interface CloseToTraySetting {
  get: () => boolean;
  set: (enabled: boolean) => void;
}
let closeToTray: CloseToTraySetting | null = null;

function trayIcon() {
  // The .ico holds the small sizes Windows picks from.
  const file = process.platform === 'win32' ? 'XeroTunesLogo.ico' : 'XeroTunesLogo.png';
  const full = app.isPackaged
    ? path.join(process.resourcesPath, file)
    : path.join(app.getAppPath(), 'src', 'assets', 'logo', file);
  const img = nativeImage.createFromPath(full);
  return process.platform === 'win32' ? img : img.resize({ width: 24, height: 24 });
}

function showWindow(win: BrowserWindow) {
  if (win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function send(win: BrowserWindow, channel: string) {
  if (!win.isDestroyed()) win.webContents.send(channel);
}

function songLine(): string {
  const { title, artist } = nowPlaying;
  if (!title) return '';
  return artist ? `${title} – ${artist}` : title;
}

/** Safe to call before the tray exists, and on macOS, where it never does. */
export function refreshTray(): void {
  const win = owner;
  if (!tray || !win) return;
  const song = songLine();
  // Windows cuts a tooltip off at 127 characters.
  tray.setToolTip((song ? `${song}\n${IDENTITY.productName}` : IDENTITY.productName).slice(0, 127));
  const items: MenuItemConstructorOptions[] = [
    { label: nowPlaying.isPlaying ? 'Pause' : 'Play', click: () => send(win, 'thumbar-toggle') },
    { label: 'Next', click: () => send(win, 'thumbar-next') },
    { label: 'Previous', click: () => send(win, 'thumbar-prev') },
    { type: 'separator' },
    {
      label: 'Close to tray',
      type: 'checkbox',
      checked: closeToTray?.get() === true,
      click: item => closeToTray?.set(item.checked),
    },
    { type: 'separator' },
    { label: `Show ${IDENTITY.productName}`, click: () => showWindow(win) },
    { label: 'Quit', click: () => app.quit() },
  ];
  if (song) {
    // Windows reads a lone & in a menu label as an access key and hides it.
    const label = process.platform === 'win32' ? song.replace(/&/g, '&&') : song;
    items.unshift({ label, enabled: false }, { type: 'separator' });
  }
  // Linux panels only pick up a change when the menu is set again.
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

export function setTrayNowPlaying(next: TrayNowPlaying): void {
  nowPlaying = {
    isPlaying: next?.isPlaying === true,
    title: typeof next?.title === 'string' ? next.title : undefined,
    artist: typeof next?.artist === 'string' ? next.artist : undefined,
  };
  refreshTray();
}

export function createTray(win: BrowserWindow, setting: CloseToTraySetting): void {
  if (tray || process.platform === 'darwin') return;
  owner = win;
  closeToTray = setting;
  tray = new Tray(trayIcon());
  tray.on('click', () => showWindow(win));
  refreshTray();
}

export function removeTray(): void {
  tray?.destroy();
  tray = null;
  owner = null;
}
