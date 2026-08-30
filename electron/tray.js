import { Menu, Tray, app, nativeImage } from 'electron';
import { join } from 'node:path';

let tray = null;

/**
 * A tray icon, so an app that started hidden is still reachable.
 *
 * Without this, starting minimised would mean starting invisible with no way
 * back short of the Start menu - which is how "runs at startup" turns into
 * "silently running for no reason".
 */
export function createTray(getWindow, onQuit) {
  if (tray) return tray;

  // The 256px source scaled down: Windows wants 16px here and will make a mess
  // of it otherwise.
  const icon = nativeImage
    .createFromPath(join(app.getAppPath(), 'build', 'icon.png'))
    .resize({ width: 16, height: 16 });

  tray = new Tray(icon);
  tray.setToolTip('Shelf');

  const show = () => {
    const win = getWindow();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  };

  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Shelf', click: show },
      { type: 'separator' },
      { label: 'Quit', click: onQuit },
    ]),
  );

  // Double-click is what people try first on Windows; single-click opens the
  // menu on its own.
  tray.on('double-click', show);

  return tray;
}

export function destroyTray() {
  tray?.destroy();
  tray = null;
}
