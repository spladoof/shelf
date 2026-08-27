import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

// Steam, Epic and Xbox have manifests worth parsing directly. Everything else
// - Ubisoft, Riot, Rockstar, Roblox - has no readable library format, but all
// of them register an uninstall entry. That entry happens to carry the ID each
// launcher needs to start the game, so we read it back out of the uninstaller.
const UNINSTALL_KEYS = [
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
  'HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
];

const RIOT_CLIENT = 'C:/Riot Games/Riot Client/RiotClientServices.exe';

// Launchers, anti-cheat, redistributables and SDKs all register uninstallers
// next to the actual games.
const NOT_A_GAME =
  /^(Riot Client|Riot Vanguard|Rockstar Games (Launcher|SDK)|Ubisoft Connect|Epic (Games Launcher|Online Services)|Steam)\b/i;

async function uninstallEntries() {
  const script =
    `$k = @(${UNINSTALL_KEYS.map((k) => `'${k}'`).join(',')}); ` +
    '$out = foreach ($p in $k) { try { Get-ItemProperty $p -ErrorAction Stop } catch {} }; ' +
    '$out | Where-Object { $_.DisplayName } | ' +
    'Select-Object DisplayName, InstallLocation, UninstallString | ConvertTo-Json -Compress';

  const { stdout } = await run(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { windowsHide: true, maxBuffer: 32 * 1024 * 1024 },
  );
  const parsed = JSON.parse(stdout);
  return Array.isArray(parsed) ? parsed : [parsed];
}

// Rockstar games launch through a Play*.exe stub that boots the launcher for
// us. Fall back to any executable that isn't obviously support tooling.
async function rockstarExe(installDir) {
  let files;
  try {
    files = await readdir(installDir);
  } catch {
    return null;
  }
  const exes = files.filter((f) => f.toLowerCase().endsWith('.exe'));
  const stub = exes.find((f) => /^Play/i.test(f));
  if (stub) return join(installDir, stub);
  const main = exes.find((f) => !/uninstall|crash|redist|launcher|_BE\.exe$/i.test(f));
  return main ? join(installDir, main) : null;
}

const ADAPTERS = [
  {
    source: 'ubisoft',
    // "upc.exe uplay://uninstall/635" -> uplay://launch/635/0
    match: (e) => /uplay:\/\/uninstall\/(\d+)/i.exec(e.UninstallString || ''),
    build: (e, m) => ({ launch: `uplay://launch/${m[1]}/0`, extId: m[1] }),
  },
  {
    source: 'riot',
    // "--uninstall-product=valorant --uninstall-patchline=live"
    match: (e) =>
      /--uninstall-product=(\S+)\s+--uninstall-patchline=(\S+)/i.exec(e.UninstallString || ''),
    build: (e, m) => ({
      launch: RIOT_CLIENT,
      launchArgs: [`--launch-product=${m[1]}`, `--launch-patchline=${m[2]}`],
      extId: m[1],
    }),
  },
  {
    source: 'rockstar',
    match: (e) => (/Rockstar Games[\\/]/i.test(e.InstallLocation || '') ? [] : null),
    build: async (e) => {
      const exe = await rockstarExe(e.InstallLocation);
      return exe ? { launch: exe } : null;
    },
  },
  {
    source: 'roblox',
    match: (e) => (/^Roblox Player/i.test(e.DisplayName) ? [] : null),
    // Registers as "Roblox Player for <windows user>", which would put the
    // account name in the id and break collections if it ever changed.
    // Launching the player with no place ID just exits - you pick an
    // experience on the site, so that's where "play" should take you.
    build: () => ({ extId: 'player', name: 'Roblox', launch: 'https://www.roblox.com/home' }),
  },
];

export async function scanRegistry() {
  const entries = await uninstallEntries();
  const games = [];
  const seen = new Set();

  for (const entry of entries) {
    const name = (entry.DisplayName || '').trim();
    if (!name || NOT_A_GAME.test(name)) continue;
    // Steam and Epic titles also register uninstallers; their own scanners
    // already found them with better metadata.
    if (/steam:\/\/|com\.epicgames\.launcher/i.test(entry.UninstallString || '')) continue;

    for (const adapter of ADAPTERS) {
      const m = adapter.match(entry);
      if (!m) continue;

      const built = await adapter.build(entry, m);
      if (!built) break; // adapter matched but couldn't resolve a launch target

      const id = `${adapter.source}:${built.extId ?? name.toLowerCase()}`;
      if (seen.has(id)) break; // Roblox registers one entry per Windows user
      seen.add(id);

      games.push({
        id,
        source: adapter.source,
        name: built.name ?? name,
        installDir: entry.InstallLocation ? entry.InstallLocation.replace(/[\\/]+$/, '') : null,
        sizeBytes: null,
        lastPlayed: null,
        launchArgs: null,
        cover: null,
        hero: null,
        ...built,
      });
      break;
    }
  }
  return games;
}
