import { app, BrowserWindow, ipcMain, protocol, shell } from 'electron';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join } from 'node:path';
import { scanAll } from '../src/scanner/index.js';
import { resolveArt } from '../src/art/index.js';
import { launchGame } from '../src/launch.js';
import { readLibrary, writeLibrary } from '../src/store.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEV_SERVER = 'http://localhost:5173';
const ART_SCHEME = 'shelf-art';
const isDev = !app.isPackaged;

// Cached icons live outside the app bundle, so they need a scheme of their own
// rather than relaxing webSecurity to allow file:// reads from the renderer.
protocol.registerSchemesAsPrivileged([
  { scheme: ART_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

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

function serveArt() {
  const dir = join(app.getPath('userData'), 'art');

  protocol.handle(ART_SCHEME, async (request) => {
    // basename() alone settles path traversal - the cache is flat, so any
    // request naming a directory is malformed by definition.
    const raw = request.url.slice(`${ART_SCHEME}://`.length).split(/[?#]/)[0];
    const file = basename(decodeURIComponent(raw));
    if (!file || !file.endsWith('.png')) return new Response('bad request', { status: 400 });

    const path = join(dir, file);
    try {
      await stat(path);
    } catch {
      return new Response('not found', { status: 404 });
    }
    return new Response(Readable.toWeb(createReadStream(path)), {
      headers: { 'Content-Type': 'image/png' },
    });
  });
}

ipcMain.handle('games:scan', async () => {
  const result = await scanAll();
  // Artwork resolution touches the network and the shell, so it runs after the
  // scan rather than blocking it. A failure here costs art, not the library.
  try {
    const withArt = await resolveArt(app.getPath('userData'), [...result.games, ...result.apps]);
    result.games = withArt.filter((item) => item.kind === 'game');
    result.apps = withArt.filter((item) => item.kind === 'app');
  } catch (error) {
    result.errors.push({ source: 'artwork', error: String(error) });
  }
  return result;
});

ipcMain.handle('games:launch', (_event, game) => {
  launchGame(game);
  return true;
});

ipcMain.handle('library:read', () => readLibrary(app.getPath('userData')));

ipcMain.handle('library:write', (_event, library) =>
  writeLibrary(app.getPath('userData'), library),
);

app.whenReady().then(() => {
  serveArt();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
