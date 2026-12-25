import { type BrowserWindow, ipcMain, type IpcMainEvent } from 'electron';

/**
 * Asks a screen holding unsaved work before its window closes. The title bar's close
 * button, the frame's X and Alt+F4 all land on `close`. Only while the renderer reports
 * a guard (navGuard.ts), so a wedged renderer can't make the window unclosable. Every
 * window shares the channels, so each guard listens to its own window only.
 */
export function guardClose(win: BrowserWindow) {
  const contents = win.webContents;
  let guarded = false;
  let approved = false;
  const onActive = (e: IpcMainEvent, active: boolean) => {
    if (e.sender === contents) guarded = Boolean(active);
  };
  const onReply = (e: IpcMainEvent, ok: boolean) => {
    if (e.sender !== contents || !ok) return;
    approved = true;
    win.close();
  };
  ipcMain.on('nav-guard-active', onActive);
  ipcMain.on('confirm-close-reply', onReply);
  win.on('close', event => {
    if (approved || !guarded || contents.isDestroyed() || event.defaultPrevented) return;
    event.preventDefault();
    contents.send('confirm-close');
  });
  win.on('closed', () => {
    ipcMain.removeListener('nav-guard-active', onActive);
    ipcMain.removeListener('confirm-close-reply', onReply);
  });
}
