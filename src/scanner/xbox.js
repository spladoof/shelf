import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const GAMES_DIR = 'C:/XboxGames';

// Store/Xbox games expose no manifest we can read. They launch by AUMID
// through the shell, and Get-StartApps is the only reliable way to map a
// display name onto one.
async function startApps() {
  const { stdout } = await run(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', 'Get-StartApps | ConvertTo-Json -Compress'],
    { windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
  );
  const parsed = JSON.parse(stdout);
  return Array.isArray(parsed) ? parsed : [parsed];
}

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export async function scanXbox() {
  let dirs;
  try {
    dirs = await readdir(GAMES_DIR, { withFileTypes: true });
  } catch {
    return []; // no Xbox games installed
  }

  let apps = [];
  try {
    apps = await startApps();
  } catch {
    // Shell query failed; still list the games, just without launch targets.
  }

  return dirs
    .filter((d) => d.isDirectory())
    .map((entry) => {
      const name = entry.name;
      const match = apps.find((a) => a.Name && normalize(a.Name) === normalize(name));
      if (!match) return null; // e.g. the GameSave folder — not a launchable app
      return {
        id: `xbox:${match.AppID}`,
        source: 'xbox',
        name,
        installDir: `${GAMES_DIR}/${name}`,
        sizeBytes: null,
        lastPlayed: null,
        launch: `shell:AppsFolder\\${match.AppID}`,
        cover: null,
        hero: null,
      };
    })
    .filter(Boolean);
}
