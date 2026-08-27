import electronUpdater from 'electron-updater';
import { app, ipcMain } from 'electron';

const { autoUpdater } = electronUpdater;

/**
 * Update checking, reported to the renderer so it can show a banner rather
 * than a native dialog.
 *
 * The check runs on every launch, so someone who dismisses the banner is told
 * again next time they open Shelf - an update nobody ever hears about twice is
 * an update most people never install.
 *
 * Downloading is explicit rather than automatic: pulling ~80MB in the
 * background without asking is rude on a metered connection.
 */
export function initUpdater(getWindow) {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  const send = (channel, payload) => {
    const win = getWindow();
    if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  };

  autoUpdater.on('update-available', (info) => {
    send('update:available', { version: info.version, notes: info.releaseNotes ?? null });
  });

  autoUpdater.on('download-progress', (progress) => {
    send('update:progress', { percent: Math.round(progress.percent) });
  });

  autoUpdater.on('update-downloaded', (info) => {
    send('update:ready', { version: info.version });
  });

  autoUpdater.on('error', (error) => {
    // A failed check must never block the app - being offline is not an error
    // worth interrupting anyone over.
    send('update:error', { message: String(error?.message ?? error) });
  });

  ipcMain.handle('update:check', async () => {
    // The updater has no release feed to read in development, and an unpacked
    // build cannot replace itself anyway.
    if (!app.isPackaged) return { skipped: 'development' };
    try {
      const result = await autoUpdater.checkForUpdates();
      return { version: result?.updateInfo?.version ?? null };
    } catch (error) {
      return { error: String(error?.message ?? error) };
    }
  });

  ipcMain.handle('update:download', () => autoUpdater.downloadUpdate());

  ipcMain.handle('update:install', () => {
    // isSilent false so the NSIS installer shows progress; forceRunAfter
    // reopens Shelf once it finishes.
    autoUpdater.quitAndInstall(false, true);
  });

  ipcMain.handle('update:version', () => app.getVersion());
}
