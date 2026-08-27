import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { scanSteam } from './steam.js';
import { scanEpic } from './epic.js';
import { scanXbox } from './xbox.js';
import { scanRegistry } from './registry.js';
import { scanApps } from './apps.js';

const run = promisify(execFile);

async function steamPath() {
  try {
    const { stdout } = await run(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "(Get-ItemProperty 'HKCU:\\Software\\Valve\\Steam').SteamPath",
      ],
      { windowsHide: true },
    );
    return stdout.trim() || null;
  } catch {
    return null; // Steam not installed
  }
}

// One broken or slow launcher shouldn't take the whole scan down, so each
// source settles independently and failures are reported rather than thrown.
export async function scanAll() {
  const sp = await steamPath();
  const sources = [
    ['steam', sp ? scanSteam(sp) : Promise.resolve([])],
    ['epic', scanEpic()],
    ['xbox', scanXbox()],
    ['registry', scanRegistry()],
  ];
  const settled = await Promise.allSettled(sources.map(([, p]) => p));

  const games = [];
  const errors = [];
  settled.forEach((result, i) => {
    if (result.status === 'fulfilled') games.push(...result.value.map((g) => ({ ...g, kind: 'game' })));
    else errors.push({ source: sources[i][0], error: String(result.reason) });
  });

  // Apps are scanned last because the list is deduplicated against the games
  // already found - a game with a Start Menu shortcut stays a game.
  let apps = [];
  try {
    apps = await scanApps(games);
  } catch (error) {
    errors.push({ source: 'apps', error: String(error) });
  }

  const byName = (a, b) => a.name.localeCompare(b.name);
  games.sort(byName);
  apps.sort(byName);

  return { games, apps, errors, scannedAt: Date.now() };
}
