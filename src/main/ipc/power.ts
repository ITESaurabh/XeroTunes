import { execFile } from 'child_process';
import { app, BrowserWindow, ipcMain } from 'electron';
import { POWER_ACTIONS, powerCommand } from '../utils/powerCommand';

export function registerPowerIpc(mainWin: BrowserWindow): void {
  ipcMain.on('sleep-timer-quit', () => app.quit());
  ipcMain.on('quit-app', () => app.quit());

  // The countdown before sleep, sign out or shutdown has to be seen to be cancelled.
  ipcMain.on('sleep-timer-show-window', () => {
    if (mainWin.isDestroyed()) return;
    if (mainWin.isMinimized()) mainWin.restore();
    mainWin.show();
    mainWin.focus();
  });

  ipcMain.handle('sleep-timer-power', (_e, payload: { action?: unknown; force?: unknown }) => {
    const action = POWER_ACTIONS.find(a => a === payload?.action);
    const command = action && powerCommand(process.platform, action, payload?.force === true);
    if (!command) return { error: 'This isn’t supported on this system.' };
    // Resolves on return, which for sleep is after the computer wakes.
    return new Promise<{ error?: string }>(resolve => {
      execFile(command.file, command.args, err =>
        resolve(err ? { error: err.message.trim() } : {})
      );
    });
  });
}
