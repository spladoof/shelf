import { execFile } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { unpackedPath } from '../unpacked.js';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Launchers for games we already list are not separately interesting, and
// neither are the vendor helpers that install beside them.
const VENDOR_NOISE =
  /^(steam|epic games launcher|ubisoft connect|rockstar games launcher|riot client|ea( app| desktop)?|gog galaxy|battle\.net|xbox|minecraft launcher)$/i;

export async function scanApps(games = []) {
  let list;
  try {
    const { stdout } = await run(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', unpackedPath(join(here, 'list-apps.ps1'))],
      { windowsHide: true, maxBuffer: 32 * 1024 * 1024 },
    );
    const parsed = JSON.parse(stdout.trim() || '[]');
    list = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }

  // A game that also has a Start Menu shortcut should stay a game. "Roblox
  // Player" is the same entry as "Roblox", but "Roblox Studio" is a separate
  // application, so only launcher-ish suffixes count as a duplicate.
  const LAUNCHER_SUFFIX = /^(player|launcher|client|game|app)$/;
  const known = games.map((g) => normalize(g.name)).filter((n) => n.length > 3);
  const isKnownGame = (name) =>
    known.some((g) => name === g || (name.startsWith(g) && LAUNCHER_SUFFIX.test(name.slice(g.length))));

  const seen = new Set();
  const apps = [];

  for (const app of list) {
    if (!app.name) continue;
    const name = app.name.trim();
    if (VENDOR_NOISE.test(name) || name === 'Shelf') continue;

    const key = normalize(name);
    // The same app is often pinned in both the machine-wide and per-user
    // Start Menu, arriving twice under one name.
    if (!key || seen.has(key) || isKnownGame(key)) continue;
    seen.add(key);

    apps.push({
      id: `app:${key}`,
      kind: 'app',
      source: 'app',
      name,
      installDir: app.installDir || null,
      exePath: app.exePath || null,
      sizeBytes: null,
      lastPlayed: null,
      launch: app.launch,
      launchArgs: null,
      cover: null,
      hero: null,
    });
  }

  return apps;
}
