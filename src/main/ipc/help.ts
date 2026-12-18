import { BrowserWindow, ipcMain, nativeTheme, screen } from 'electron';
import { IDENTITY } from '../../config/channel';

let entry = '';
let win: BrowserWindow | null = null;

/** Does nothing in the mini player, which never registers the help window. */
export function openHelp() {
  if (!entry) return;
  if (win && !win.isDestroyed()) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    return;
  }
  // On the screen the user is looking at, not always the primary one.
  const from = BrowserWindow.getFocusedWindow();
  const { workArea } = from
    ? screen.getDisplayMatching(from.getNormalBounds())
    : screen.getPrimaryDisplay();
  const width = Math.min(1000, workArea.width);
  const height = Math.min(720, workArea.height);
  const help = new BrowserWindow({
    width,
    height,
    minWidth: Math.min(720, width),
    minHeight: Math.min(480, height),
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
  win = help;
  help.setMenu(null);
  if (process.platform === 'win32') {
    help.setAppDetails({ appId: IDENTITY.appId, relaunchDisplayName: IDENTITY.productName });
  }
  const sendMaximized = () => help.webContents.send('expand-state', help.isMaximized());
  help.on('maximize', sendMaximized);
  help.on('unmaximize', sendMaximized);
  help.webContents.on('before-input-event', (event, input) => {
    if ((input.control && input.shift && input.key.toLowerCase() === 'i') || input.key === 'F12') {
      help.webContents.openDevTools();
      event.preventDefault();
    }
  });
  help.once('ready-to-show', () => help.show());
  help.on('closed', () => {
    if (win === help) win = null;
  });
  help.loadURL(entry).catch(err => console.error('[help] Load failed:', err));
}

export function registerHelpIpc(main: BrowserWindow, helpEntry: string) {
  entry = helpEntry;
  ipcMain.on('open-help', () => openHelp());
  // Left open, it would keep the app running with no player.
  main.on('closed', () => win?.close());
}
