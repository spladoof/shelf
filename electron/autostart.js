import { app } from 'electron';

// Passed to the copy Windows launches at login, so the app can tell a boot
// from someone opening it deliberately and stay out of the way in the first
// case.
export const AUTOSTART_FLAG = '--autostart';

export const launchedAtLogin = () => process.argv.includes(AUTOSTART_FLAG);

/**
 * Register or remove Shelf from Windows startup.
 *
 * Electron writes the registry Run key for us, which means Windows' own
 * Startup Apps list can switch it off - and anything a user can find and
 * disable in the obvious place is a setting rather than an infestation.
 */
export function setStartOnBoot(enabled) {
  // Nothing to register in development: it would point at the electron binary
  // in node_modules rather than an installed app.
  if (!app.isPackaged) return;

  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: process.execPath,
    args: [AUTOSTART_FLAG],
  });
}

export function startsOnBoot() {
  if (!app.isPackaged) return false;
  return app.getLoginItemSettings({ path: process.execPath, args: [AUTOSTART_FLAG] }).openAtLogin;
}

/**
 * Bring the stored preference and the actual registry entry back into
 * agreement.
 *
 * They drift: Windows' Startup Apps screen and Task Manager both switch the
 * registry entry off without telling the app, and a settings toggle that
 * disagrees with what the system is doing is worse than no toggle at all.
 */
export function reconcile(settings) {
  if (!app.isPackaged) return settings;

  const wanted = settings.startOnBoot !== false; // default on for new installs
  const actual = startsOnBoot();

  if (wanted !== actual) {
    // The system wins when the user turned it off outside the app - they said
    // no somewhere Windows offered, and re-adding ourselves would be exactly
    // the behaviour that gets software distrusted.
    if (settings.startOnBoot === undefined) setStartOnBoot(wanted);
    else return { ...settings, startOnBoot: actual };
  }
  return settings;
}
