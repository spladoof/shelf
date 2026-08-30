import { app, BrowserWindow, dialog, ipcMain, protocol, shell } from 'electron';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { basename, dirname, extname, join } from 'node:path';
import { scanAll } from '../src/scanner/index.js';
import { resolveArt } from '../src/art/index.js';
import { launchGame } from '../src/launch.js';
import { readLibrary, writeLibrary } from '../src/store.js';
import { initUpdater } from './updater.js';
import { fetchNotices } from './notices.js';
import { launchedAtLogin, reconcile, setStartOnBoot } from './autostart.js';
import { createTray } from './tray.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEV_SERVER = 'http://localhost:5173';
const ART_SCHEME = 'shelf-art';
const isDev = !app.isPackaged;

let mainWindow = null;

// Cached icons live outside the app bundle, so they need a scheme of their own
// rather than relaxing webSecurity to allow file:// reads from the renderer.
protocol.registerSchemesAsPrivileged([
  { scheme: ART_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function createWindow({ show = true } = {}) {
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

  mainWindow = win;

  // Wait for the first paint so the window never flashes empty chrome. When
  // Windows started us at login we stay hidden in the tray instead - nobody
  // wants a launcher taking over the screen every time they boot.
  win.once('ready-to-show', () => {
    if (show) win.show();
  });

  // Cover art is remote; anything else trying to open a window is not ours.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) win.loadURL(DEV_SERVER);
  else win.loadFile(join(__dirname, '..', 'dist', 'index.html'));
}

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
};

// shelf-art://<file>.png serves cached icons; shelf-art://bg/<file> serves a
// background the user chose. Both live under userData, never the app bundle.
function serveArt() {
  const roots = {
    art: join(app.getPath('userData'), 'art'),
    bg: join(app.getPath('userData'), 'backgrounds'),
  };

  protocol.handle(ART_SCHEME, async (request) => {
    const raw = decodeURIComponent(request.url.slice(`${ART_SCHEME}://`.length).split(/[?#]/)[0]);
    const [head, ...rest] = raw.split('/');
    const inBackgrounds = head === 'bg' && rest.length > 0;

    // basename() alone settles path traversal - both stores are flat, so any
    // request naming a directory is malformed by definition.
    const file = basename(inBackgrounds ? rest.join('/') : raw);
    const type = MIME[extname(file).toLowerCase()];
    if (!file || !type) return new Response('bad request', { status: 400 });

    const path = join(inBackgrounds ? roots.bg : roots.art, file);
    try {
      await stat(path);
    } catch {
      return new Response('not found', { status: 404 });
    }
    return new Response(Readable.toWeb(createReadStream(path)), {
      headers: { 'Content-Type': type },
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

ipcMain.handle('app:quit', () => {
  // A moment's grace before quitting: the game is spawned detached and
  // unref'd, but tearing the process down in the same tick has no upside and
  // the launcher visibly handing over reads better than it vanishing mid-click.
  setTimeout(() => app.quit(), 600);
});

// The picker runs in the main process so the renderer never receives a real
// filesystem path - it gets back a shelf-art:// url and nothing else.
ipcMain.handle('background:pick', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Choose a background',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }],
  });
  if (canceled || filePaths.length === 0) return null;

  const source = filePaths[0];
  const dir = join(app.getPath('userData'), 'backgrounds');
  await mkdir(dir, { recursive: true });

  // Copied in rather than referenced, so the background survives the original
  // being moved or deleted. The name changes each time to defeat caching.
  const file = `bg-${Date.now()}${extname(source).toLowerCase()}`;
  await copyFile(source, join(dir, file));
  return `${ART_SCHEME}://bg/${file}`;
});

const EXT_FOR_TYPE = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/bmp': '.bmp',
};
const MAX_BACKGROUND_BYTES = 25 * 1024 * 1024;

// Downloaded rather than hot-linked: the background then survives the page it
// came from going away, and works offline like any other.
ipcMain.handle('background:fromUrl', async (_event, url) => {
  let parsed;
  try {
    parsed = new URL(String(url).trim());
  } catch {
    return { error: 'That doesn’t look like a web address.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { error: 'Only http and https addresses can be used.' };
  }

  let response;
  try {
    response = await fetch(parsed, { signal: AbortSignal.timeout(20000) });
  } catch {
    return { error: 'Couldn’t reach that address.' };
  }
  if (!response.ok) return { error: `That address returned ${response.status}.` };

  const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const ext = EXT_FOR_TYPE[type];
  // A page that renders an image is not the image; without this check the
  // background silently becomes a few kilobytes of HTML.
  if (!ext) return { error: 'That address isn’t an image.' };

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > MAX_BACKGROUND_BYTES) return { error: 'That image is too large (25MB max).' };

  const dir = join(app.getPath('userData'), 'backgrounds');
  await mkdir(dir, { recursive: true });
  const file = `bg-${Date.now()}${ext}`;
  await writeFile(join(dir, file), buffer);
  return { url: `${ART_SCHEME}://bg/${file}` };
});

ipcMain.handle('notices:fetch', () => fetchNotices());

ipcMain.handle('library:read', () => readLibrary(app.getPath('userData')));

ipcMain.handle('library:write', async (_event, library) => {
  await writeLibrary(app.getPath('userData'), library);
  // Applied from the same write that stores it, so the registry entry and the
  // saved preference cannot disagree.
  setStartOnBoot(library.settings?.startOnBoot !== false);
});

app.whenReady().then(async () => {
  serveArt();
  initUpdater(() => mainWindow);

  const library = await readLibrary(app.getPath('userData'));
  const settings = reconcile(library.settings ?? {});
  // reconcile() can hand back a corrected preference when the entry was turned
  // off outside the app - in Windows' own Startup Apps list, say.
  if (settings !== library.settings) {
    await writeLibrary(app.getPath('userData'), { ...library, settings });
  }

  // Hidden only when Windows started us and the user hasn't asked otherwise.
  // Opening Shelf yourself always shows the window.
  const startHidden = launchedAtLogin() && settings.startMinimized !== false;

  createWindow({ show: !startHidden });
  createTray(() => mainWindow, () => app.quit());

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
