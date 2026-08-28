import { app, BrowserWindow, ipcMain } from 'electron';
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));

// The tool edits the working copy it lives in, so it never needs a token of
// its own - pushing uses whatever git credentials this machine already has.
const REPO = join(__dirname, '..', '..');
const FEED = join(REPO, 'notices.json');

const git = (...args) => run('git', args, { cwd: REPO, windowsHide: true });

async function readNotices() {
  try {
    const parsed = JSON.parse(await readFile(FEED, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 620,
    height: 780,
    minWidth: 520,
    minHeight: 560,
    backgroundColor: '#0b0c10',
    autoHideMenuBar: true,
    title: 'Shelf Broadcaster',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(join(__dirname, 'index.html'));
}

ipcMain.handle('notices:read', readNotices);

ipcMain.handle('notices:publish', async (_event, notices) => {
  try {
    await writeFile(FEED, `${JSON.stringify(notices, null, 2)}\n`, 'utf8');

    // Stage only the feed: the working copy may hold unrelated edits, and this
    // tool has no business committing them.
    await git('add', 'notices.json');

    const staged = await git('diff', '--cached', '--quiet').then(
      () => false,
      () => true,
    );
    if (!staged) return { ok: false, error: 'Nothing changed — that notice is already published.' };

    const summary = notices[0]?.title ?? 'notices';
    await git('-c', 'commit.gpgsign=false', 'commit', '-m', `Post notice: ${summary}`);
    await git('push');
    return { ok: true };
  } catch (error) {
    // git puts the useful part on stderr; the thrown message is just the exit.
    const detail = (error?.stderr || error?.message || String(error)).trim();
    return { ok: false, error: detail.split('\n').slice(-4).join('\n') };
  }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
