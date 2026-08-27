import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { scanAll } from '../src/scanner/index.js';
import { launchGame } from '../src/launch.js';
import { readLibrary, writeLibrary } from '../src/store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEV_SERVER = 'http://localhost:5173';
const isDev = !app.isPackaged;

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0b0c10',
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0b0c10', symbolColor: '#8b8fa3', height: 40 },
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Wait for the first paint so the window never flashes empty chrome.
  win.once('ready-to-show', () => win.show());

  // Cover art is remote; anything else trying to open a window is not ours.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) win.loadURL(DEV_SERVER);
  else win.loadFile(join(__dirname, '..', 'dist', 'index.html'));
}

ipcMain.handle('games:scan', () => scanAll());

ipcMain.handle('games:launch', (_event, game) => {
  launchGame(game);
  return true;
});

ipcMain.handle('library:read', () => readLibrary(app.getPath('userData')));

ipcMain.handle('library:write', (_event, library) =>
  writeLibrary(app.getPath('userData'), library),
);

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
