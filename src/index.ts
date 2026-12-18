import './config/appIdentity';
import { app, BrowserWindow, ipcMain, type IpcMainEvent, nativeTheme } from 'electron';
import minimist from 'minimist';
import { IDENTITY } from './config/channel';
import { execSync, execFileSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import mainIpcs, {
  openPaths,
  registerSettingsIpc,
  lastWindowPlacement,
} from './main/utils/mainProcess';
import { SUPPORTED_EXTENSIONS } from './main/utils/libraryRules';
import qualityWorkerIpcs from './main/utils/qualityWorker';
import { registerTagManagerIpc } from './main/ipc/tagManager';
import { registerHelpIpc } from './main/ipc/help';
import { installAppMenu } from './main/utils/appMenu';
import { initUpdater } from './main/modules/Updater';
import { OS_WINDOWS } from './config/constants';
import os from 'os';
const currOS = os.type();

// Webpack-injected entry point URLs
declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MINI_PLAYER_WEBPACK_ENTRY: string;
declare const OVERLAY_WEBPACK_ENTRY: string;
declare const QUALITY_WORKER_WEBPACK_ENTRY: string;
declare const TAG_MANAGER_WEBPACK_ENTRY: string;
declare const HELP_WEBPACK_ENTRY: string;

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.aac', '.flac', '.webm', '.m4a'];

// Scans by extension rather than trusting argv[1], skipping the exe path and
// any Chromium/Squirrel flags Windows may prepend.
function extractFileArg(argv: string[]): string | null {
  for (const arg of argv) {
    if (!arg || arg === '.' || arg.startsWith('-')) continue;
    if (!AUDIO_EXTENSIONS.includes(path.extname(arg).toLowerCase())) continue;
    try {
      const resolved = path.resolve(arg);
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) return resolved;
    } catch {
      /* not a usable path; keep scanning */
    }
  }
  return null;
}

// Handle Squirrel.Windows install/uninstall events, write registry entries,
// and manage Desktop + Start Menu shortcuts.
// Must run before anything else so the app can quit cleanly during installer phases.
function handleSquirrelEvent(): boolean {
  if (process.platform !== 'win32') return false;

  const squirrelEvent = process.argv[1];
  if (!squirrelEvent || !squirrelEvent.startsWith('--squirrel-')) return false;

  const exePath = process.execPath;
  const exeName = path.basename(exePath);
  const updateExe = path.resolve(exePath, '..', '..', 'Update.exe');

  const run = (cmd: string) => {
    try {
      execSync(cmd, { windowsHide: true });
    } catch (_) {
      /* ignore */
    }
  };

  // Passed as an argv array, not a shell string: cmd.exe would strip the
  // quotes around "%1", breaking any file path that contains a space.
  const reg = (args: string[]) => {
    try {
      execFileSync('reg', args, { windowsHide: true });
    } catch (_) {
      /* ignore */
    }
  };

  const regWrite = (key: string, name: string | null, value: string, type = 'REG_SZ') => {
    const nameArgs = name ? ['/v', name] : ['/ve'];
    reg(['add', key, ...nameArgs, '/t', type, '/d', value, '/f']);
  };

  const regDelete = (key: string) => reg(['delete', key, '/f']);
  const regDeleteValue = (key: string, name: string) => reg(['delete', key, '/v', name, '/f']);

  // ProgID that owns the audio file class + its Default Programs capabilities key.
  const progId = `${IDENTITY.menuKey}.Audio`;
  const progIdRoot = `HKCU\\Software\\Classes\\${progId}`;
  const capabilitiesRoot = `HKCU\\Software\\${IDENTITY.menuKey}\\Capabilities`;
  const iconPath = path.join(path.dirname(exePath), 'resources', 'XeroTunesLogo.ico');
  const icon = fs.existsSync(iconPath) ? iconPath : exePath;
  const fileIconPath = path.join(path.dirname(exePath), 'resources', 'defaultAA.ico');
  const fileIcon = fs.existsSync(fileIconPath) ? fileIconPath : icon;

  switch (squirrelEvent) {
    case '--squirrel-install':
    case '--squirrel-updated': {
      run(`"${updateExe}" --createShortcut="${exeName}" --shortcut-locations=Desktop,StartMenu`);

      // Icon for the app's entry in Windows' installed-apps list.
      if (fs.existsSync(iconPath)) {
        try {
          fs.copyFileSync(iconPath, path.resolve(exePath, '..', '..', 'app.ico'));
        } catch (_) {
          /* ignore */
        }
      }

      const ctxRoot = `HKCU\\Software\\Classes\\*\\shell\\${IDENTITY.menuKey}`;
      regWrite(ctxRoot, null, `Open with ${IDENTITY.productName}`);
      regWrite(ctxRoot, 'Icon', exePath);
      regWrite(`${ctxRoot}\\command`, null, `"${exePath}" "%1"`);

      // A single ProgID for every audio type: gives XeroTunes an entry in the
      // "Open with" list and a target the Default Apps association can point at,
      // without stealing the current default handler.
      regWrite(progIdRoot, null, `${IDENTITY.productName} Audio File`);
      regWrite(progIdRoot, 'FriendlyTypeName', `${IDENTITY.productName} Audio File`);
      regWrite(`${progIdRoot}\\DefaultIcon`, null, fileIcon);
      regWrite(`${progIdRoot}\\shell\\open\\command`, null, `"${exePath}" "%1"`);

      // Register the ProgID as an opener for each extension, and declare the
      // same set under Capabilities so XeroTunes shows in Settings > Default apps
      // and can be picked as the default music player.
      regWrite(capabilitiesRoot, 'ApplicationName', IDENTITY.productName);
      regWrite(capabilitiesRoot, 'ApplicationDescription', 'Cross-platform music player.');
      for (const ext of AUDIO_EXTENSIONS) {
        regWrite(`HKCU\\Software\\Classes\\${ext}\\OpenWithProgids`, progId, '', 'REG_NONE');
        regWrite(`${capabilitiesRoot}\\FileAssociations`, ext, progId);
      }
      regWrite('HKCU\\Software\\RegisteredApplications', IDENTITY.menuKey, capabilitiesRoot);

      // SMTC reads DisplayName + IconUri off this key for the "Now playing"
      // flyout. IconUri needs a real image file (the EXE renders a placeholder).
      const aumidRoot = `HKCU\\Software\\Classes\\AppUserModelId\\${IDENTITY.appId}`;
      regWrite(aumidRoot, 'DisplayName', IDENTITY.productName);
      regWrite(aumidRoot, 'IconUri', icon);

      app.quit();
      return true;
    }

    case '--squirrel-uninstall': {
      run(`"${updateExe}" --removeShortcut="${exeName}" --shortcut-locations=Desktop,StartMenu`);
      regDelete(`HKCU\\Software\\Classes\\*\\shell\\${IDENTITY.menuKey}`);
      regDelete(`HKCU\\Software\\Classes\\AppUserModelId\\${IDENTITY.appId}`);
      // Drop our opener from each extension's list (leave the extension key and
      // the user's real default untouched), then the ProgID + capabilities.
      for (const ext of AUDIO_EXTENSIONS) {
        regDeleteValue(`HKCU\\Software\\Classes\\${ext}\\OpenWithProgids`, progId);
      }
      regDelete(progIdRoot);
      regDelete(`HKCU\\Software\\${IDENTITY.menuKey}`);
      regDeleteValue('HKCU\\Software\\RegisteredApplications', IDENTITY.menuKey);
      app.quit();
      return true;
    }

    case '--squirrel-obsolete':
      app.quit();
      return true;
  }

  return false;
}

if (handleSquirrelEvent()) {
  // Squirrel lifecycle event handled; the app quits, nothing more to do.
}

// app.setName + setAppUserModelId run in ./config/appIdentity (imported first).

const isDarkMode = nativeTheme.shouldUseDarkColors;

let mainWin: BrowserWindow | null = null;
let miniWin: BrowserWindow | null = null;
let loadingWin: BrowserWindow | null = null;

const parsedArgs = minimist(process.argv.slice(1), {
  boolean: ['help', 'version'],
  string: ['file'],
  alias: { help: 'h', version: 'v', file: 'f' },
});

// Lets tooling drive the dev renderer over CDP (docs/spikes/*.js use it).
if (process.env.NODE_ENV === 'development') {
  app.commandLine.appendSwitch('remote-debugging-port', '9222');
}

// enumerateDevices() starts the video capture service, which then holds a ~15 MB
// process for the app's life. No camera is used, and in-process it measured no bigger.
// Not on macOS: the in-process thread has no CFRunLoop, so enumerateDevices() crashes the app.
if (process.platform !== 'darwin') {
  app.commandLine.appendSwitch('enable-features', 'RunVideoCaptureServiceInBrowserProcess');
}

const isSingleInstance = app.requestSingleInstanceLock();
if (!isSingleInstance) {
  app.quit();
}

function focusWindow(win: BrowserWindow) {
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function focusExistingWindow() {
  const win =
    mainWin && !mainWin.isDestroyed()
      ? mainWin
      : miniWin && !miniWin.isDestroyed()
        ? miniWin
        : BrowserWindow.getAllWindows()[0];
  if (win) focusWindow(win);
}

app.on('second-instance', (_event, commandLine) => {
  const fileArg = process.platform === 'darwin' ? null : extractFileArg(commandLine);

  if (fileArg) {
    // Prefer an already-open full player; otherwise route to the mini player,
    // reusing one if open.
    if (mainWin && !mainWin.isDestroyed()) {
      void openPaths([fileArg]);
      focusWindow(mainWin);
    } else if (miniWin && !miniWin.isDestroyed()) {
      miniWin.webContents.send('play-mini', fileArg);
      focusWindow(miniWin);
    } else {
      parsedArgs['file'] = fileArg;
      createWindow();
    }
    return;
  }

  focusExistingWindow();
});

const isAudioFile = (p: string) => SUPPORTED_EXTENSIONS.includes(path.extname(p).toLowerCase());

let openedPaths: string[] = [];
let openedTimer: ReturnType<typeof setTimeout> | undefined;
// Both renderers send mini-player-ready once their play listeners are mounted.
const readyRenderers = new WeakSet<Electron.WebContents>();

const isReadyWin = (win: BrowserWindow | null): win is BrowserWindow =>
  !!win && !win.isDestroyed() && readyRenderers.has(win.webContents);

function deliverOpenedPaths() {
  if (!openedPaths.length || !app.isReady()) return;
  const paths = openedPaths;
  const file = paths.find(isAudioFile);
  if (isReadyWin(mainWin)) {
    void openPaths(paths);
    focusWindow(mainWin);
  } else if (isReadyWin(miniWin)) {
    if (file) miniWin.webContents.send('play-mini', file);
    focusWindow(miniWin);
  } else if ([mainWin, miniWin, loadingWin].some(w => w && !w.isDestroyed())) {
    return; // Still starting; mini-player-ready delivers them.
  } else {
    // Like a cold start: a song opens the mini player, a folder the full one.
    parsedArgs['file'] = file;
    createWindow();
    if (!file) return;
  }
  openedPaths = [];
}

// Finder sends one event per file and openPaths replaces the queue, so wait for the last.
function deliverOpenedPathsSoon() {
  clearTimeout(openedTimer);
  openedTimer = setTimeout(deliverOpenedPaths, 100);
}

// Registered before 'ready': on a cold start macOS sends the files before it fires.
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  // Cold start: the first song goes to the mini player, the rest are dropped, as on Windows.
  if (!app.isReady() && isAudioFile(filePath)) {
    parsedArgs['file'] ??= filePath;
    return;
  }
  openedPaths.push(filePath);
  deliverOpenedPathsSoon();
});

ipcMain.on('mini-player-ready', event => {
  readyRenderers.add(event.sender);
  deliverOpenedPathsSoon();
});

// Both modes need settings IPC, and the mini player (--file launch) never calls mainIpcs.
// Registered here, not in createWindow, so macOS 'activate' can't register it twice.
registerSettingsIpc();

// Every window's title bar sends these, so each acts on the window that sent it.
const senderWin = (e: IpcMainEvent) => BrowserWindow.fromWebContents(e.sender);
ipcMain.on('minimize', e => senderWin(e)?.minimize());
ipcMain.on('maximize', e => {
  const win = senderWin(e);
  if (!win) return;
  if (win.isMaximized()) {
    win.unmaximize();
    win.center();
  } else {
    win.maximize();
  }
});
ipcMain.on('closeWindow', e => senderWin(e)?.close());

function samePage(a: string, b: string): boolean {
  try {
    const x = new URL(a);
    const y = new URL(b);
    return x.origin === y.origin && x.pathname === y.pathname;
  } catch {
    return false;
  }
}

// Every window runs with Node, so a page it navigates to (a dropped file, a
// dragged-in link) would too. HashRouter routes and dev reloads stay on the page.
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, url) => {
    if (!samePage(url, contents.getURL())) event.preventDefault();
  });
});

function createWindow() {
  loadingWin = new BrowserWindow({
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    width: 400,
    height: 250,
    trafficLightPosition: { x: -20, y: -20 },
    backgroundColor: '#050407',
    backgroundMaterial: 'auto',
    darkTheme: true,
    maximizable: false,
    resizable: false,
    icon: './assets/logo/XeroTunesLogo.png',
  });

  loadingWin
    .loadFile(path.join(__dirname, 'loader.html'))
    .catch(err => console.error('[loader] Load failed:', err));

  loadingWin.once('ready-to-show', () => {
    loadingWin!.show();
  });

  const fileArg = extractFileArg(process.argv);
  if (fileArg) {
    parsedArgs['file'] = fileArg;
  }

  if (parsedArgs['file']) {
    if (!miniWin || miniWin.isDestroyed()) {
      loadingWin.once('show', () => {
        miniWin = new BrowserWindow({
          width: 400,
          height: 250,
          show: false,
          resizable: false,
          backgroundColor: '#2e2c29',
          opacity: 0.98,
          darkTheme: true,
          maximizable: false,
          alwaysOnTop: false,
          frame: false,
          titleBarStyle: 'hidden',
          trafficLightPosition: { x: -20, y: -20 },
          webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            webSecurity: process.env.NODE_ENV !== 'development',
          },
        });
        if (currOS === OS_WINDOWS) {
          miniWin.setAppDetails({
            appId: IDENTITY.appId,
            relaunchDisplayName: `${IDENTITY.productName} Mini`,
          });
        }
        // Wait for the renderer to mount its play-mini listener before sending
        // the track; dom-ready fires before React effects run, so sending
        // there can drop the message and leave the player empty.
        ipcMain.once('mini-player-ready', () => {
          miniWin!.show();
          miniWin!.webContents.send('play-mini', path.resolve(parsedArgs['file']));
          loadingWin!.hide();
          loadingWin!.close();
        });
        miniWin.webContents.on('before-input-event', (event, input) => {
          if (
            (input.control && input.shift && input.key.toLowerCase() === 'i') ||
            input.key === 'F12'
          ) {
            miniWin!.webContents.openDevTools();
            event.preventDefault();
          }
        });
        // Closing the mini player quits, even on macOS, where closing the last window doesn't.
        miniWin.on('closed', () => {
          if (!mainWin || mainWin.isDestroyed()) app.quit();
        });
        ipcMain.on('add-track', (_e, message) => {
          miniWin!.webContents.send('play-mini', message);
        });
        miniWin
          .loadURL(MINI_PLAYER_WEBPACK_ENTRY)
          .catch(err => console.error('[mini-player] Load failed:', err));
      });
    } else {
      miniWin.show();
      miniWin.webContents.send('play-mini', path.resolve(parsedArgs['file']));
    }
    return;
  }

  loadingWin.once('show', () => {
    const { workArea, maximized } = lastWindowPlacement();
    const width = workArea.width - 200;
    const height = workArea.height - 100;
    mainWin = new BrowserWindow({
      minWidth: 450,
      minHeight: 400,
      x: workArea.x + Math.round((workArea.width - width) / 2),
      y: workArea.y + Math.round((workArea.height - height) / 2),
      width,
      height,
      show: false,
      backgroundColor: '#201e23',
      opacity: 1,
      darkTheme: isDarkMode ? true : false,
      trafficLightPosition: { x: 13, y: 8 },
      frame: false,
      titleBarStyle: 'hidden',
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        nodeIntegrationInWorker: true,
        webSecurity: process.env.NODE_ENV !== 'development',
        scrollBounce: true,
      },
    });
    mainWin.setMenu(null);
    if (currOS === OS_WINDOWS) {
      mainWin.setAppDetails({
        appId: IDENTITY.appId,
        relaunchDisplayName: IDENTITY.productName,
      });
    }
    mainWin.once('ready-to-show', () => {
      if (maximized) mainWin!.maximize();
      mainWin!.show();
      loadingWin!.hide();
      loadingWin!.close();
    });

    mainIpcs(mainWin, OVERLAY_WEBPACK_ENTRY);
    qualityWorkerIpcs(mainWin, QUALITY_WORKER_WEBPACK_ENTRY);
    registerTagManagerIpc(mainWin, TAG_MANAGER_WEBPACK_ENTRY);
    registerHelpIpc(mainWin, HELP_WEBPACK_ENTRY);
    mainWin
      .loadURL(MAIN_WINDOW_WEBPACK_ENTRY)
      .catch(err => console.error('[main-window] Load failed:', err));
  });
}

app.on('ready', () => {
  // A getter, not a window: the menu is up before the first window exists.
  installAppMenu(() => mainWin);
  initUpdater(() => mainWin);
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
    return;
  }

  // Focus the existing window when clicking the app icon (macOS dock, etc.)
  focusExistingWindow();
});
