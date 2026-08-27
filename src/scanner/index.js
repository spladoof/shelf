import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { scanSteam } from './steam.js';
import { scanEpic } from './epic.js';
import { scanXbox } from './xbox.js';
import { scanRegistry } from './registry.js';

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
    if (result.status === 'fulfilled') games.push(...result.value);
    else errors.push({ source: sources[i][0], error: String(result.reason) });
  });

  games.sort((a, b) => a.name.localeCompare(b.name));
  return { games, errors, scannedAt: Date.now() };
}
