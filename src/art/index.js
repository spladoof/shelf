import { execFile } from 'node:child_process';
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { unpackedPath } from '../unpacked.js';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));

const CACHE_DIR = 'art';
const INDEX = 'index.json';
const SEARCH = 'https://steamcommunity.com/actions/SearchApps';
const portrait = (appid) => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`;

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const safeName = (id) => id.replace(/[^a-z0-9]/gi, '_');

async function mapLimit(items, limit, fn) {
  const results = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const index = i++;
        results[index] = await fn(items[index]);
      }
    }),
  );
  return results;
}

/**
 * Find a Steam appid for a game that isn't installed through Steam.
 *
 * Plenty of Ubisoft/Rockstar/Xbox titles also ship on Steam, and Steam is the
 * only source here publishing portrait art. The match is deliberately strict -
 * a wrong cover is worse than no cover, and fuzzy matching happily pairs
 * "Minecraft Launcher" with something unrelated.
 */
async function steamAppId(name) {
  let results;
  try {
    const res = await fetch(`${SEARCH}/${encodeURIComponent(name)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    results = await res.json();
  } catch {
    return null;
  }
  if (!Array.isArray(results)) return null;

  const target = normalize(name);
  const hit = results.find((r) => {
    const candidate = normalize(r.name ?? '');
    return candidate === target || candidate.startsWith(target) || target.startsWith(candidate);
  });
  return hit?.appid ?? null;
}

async function hasPortrait(appid) {
  try {
    const res = await fetch(portrait(appid), {
      method: 'HEAD',
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// Crash handlers, installers and updaters sit right beside the game and often
// share its name, so they have to be excluded before any matching happens -
// not just as a tiebreaker.
const SUPPORT_EXE = /unins|crash|redist|setup|install|update|helper|launcher|service|report/i;

// Microsoft Store packages ship their own artwork. It's the publisher's real
// logo, which beats anything we could pull out of an executable. Where it
// lives varies by publisher: Assets/, Images/, Content/, or nested a level
// deeper inside those.
const ASSET_DIR = /^(assets|images|resources|media|icons?|art|content)$/i;
const LOGO_FILE = /(logo|icon|tile|appicon)/i;
// Store packages ship monochrome variants for high-contrast accessibility
// themes alongside the real artwork; they are the wrong thing to display.
const CONTRAST_VARIANT = /contrast-(white|black|standard)/i;
const MAX_DIRS = 40;

async function localLogo(installDir) {
  if (!installDir) return null;

  const found = [];
  const queue = [{ dir: installDir, depth: 0 }];
  let visited = 0;

  // Breadth-first, and only into directories that plausibly hold artwork -
  // a package root can contain a locale folder per language, and walking all
  // of those would cost far more than the icon is worth.
  while (queue.length > 0 && visited < MAX_DIRS) {
    const { dir, depth } = queue.shift();
    visited += 1;

    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      continue; // WindowsApps is ACL-restricted for some packages
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (depth < 2 && (depth === 0 || ASSET_DIR.test(entry.name))) {
          queue.push({ dir: join(dir, entry.name), depth: depth + 1 });
        }
        continue;
      }
      const name = entry.name;
      if (!/\.png$/i.test(name) || !LOGO_FILE.test(name) || CONTRAST_VARIANT.test(name)) continue;
      found.push(join(dir, name));
    }
  }

  if (found.length === 0) return null;

  // Packages ship the same logo at several scales (.scale-100 through
  // .scale-400). File size is a reliable stand-in for resolution and avoids
  // parsing Microsoft's naming scheme.
  const sized = await Promise.all(
    found.map(async (path) => {
      try {
        return { path, size: (await stat(path)).size };
      } catch {
        return null;
      }
    }),
  );
  return sized.filter(Boolean).sort((a, b) => b.size - a.size)[0]?.path ?? null;
}

// The launch target isn't always the most representative executable: Riot
// launches everything through RiotClientServices.exe, whose icon is the Riot
// logo rather than the game's. Prefer an executable inside the install
// directory whose name resembles the title.
async function bestExecutable(game) {
  // Scanners that already know the real executable - Epic buries it several
  // directories deep - say so, and that beats guessing.
  if (game.exePath) return game.exePath;

  const launchExe = /\.exe$/i.test(game.launch ?? '') ? game.launch : null;
  if (!game.installDir) return launchExe;

  let entries;
  try {
    entries = await readdir(game.installDir);
  } catch {
    return launchExe;
  }

  const exes = entries.filter((f) => /\.exe$/i.test(f) && !SUPPORT_EXE.test(f));
  if (exes.length === 0) return launchExe;

  const target = normalize(game.name);
  const resembles = exes.find((f) => {
    const base = normalize(f.replace(/\.exe$/i, ''));
    return base.length > 2 && (target.includes(base) || base.includes(target));
  });
  if (resembles) return join(game.installDir, resembles);

  // Otherwise the largest executable is nearly always the game itself.
  const sized = await Promise.all(
    exes.map(async (f) => {
      const path = join(game.installDir, f);
      try {
        return { path, size: (await stat(path)).size };
      } catch {
        return null;
      }
    }),
  );
  const largest = sized.filter(Boolean).sort((a, b) => b.size - a.size)[0];
  return largest?.path ?? launchExe;
}

async function extractIcons(dir, jobs) {
  if (jobs.length === 0) return [];
  const manifest = join(dir, 'jobs.json');
  await writeFile(manifest, JSON.stringify(jobs), 'utf8');
  try {
    const { stdout } = await run(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        unpackedPath(join(here, 'extract-icons.ps1')),
        '-Manifest',
        manifest,
      ],
      { windowsHide: true, maxBuffer: 8 * 1024 * 1024 },
    );
    const done = JSON.parse(stdout.trim() || '[]');
    return Array.isArray(done) ? done : [done];
  } catch {
    return [];
  }
}

/**
 * Resolve artwork for every game that doesn't already have it, and remember
 * what was found so the next launch doesn't repeat the network calls.
 */
export async function resolveArt(userDataDir, games) {
  const dir = join(userDataDir, CACHE_DIR);
  await mkdir(dir, { recursive: true });
  const indexPath = join(dir, INDEX);

  let cache = {};
  try {
    cache = JSON.parse(await readFile(indexPath, 'utf8'));
  } catch {
    // no cache yet
  }

  const needs = games.filter((g) => !g.cover && !cache[g.id]);

  // Step one: does Steam know this game under a name we can trust? Only games
  // are worth asking about - a desktop application is not going to be on Steam,
  // and a library of them would mean hundreds of pointless requests.
  const matched = await mapLimit(needs, 5, async (game) => {
    if (game.kind === 'app') return { game, cover: null };
    const appid = await steamAppId(game.name);
    if (appid && (await hasPortrait(appid))) return { game, cover: portrait(appid) };
    return { game, cover: null };
  });

  for (const { game, cover } of matched) {
    if (cover) cache[game.id] = { cover };
  }

  // Step two: a logo the game already ships beats anything we could extract.
  // Step three: failing that, the icon embedded in its executable.
  const iconJobs = [];
  for (const { game, cover } of matched) {
    if (cover) continue;
    const file = `${safeName(game.id)}.png`;

    const logo = await localLogo(game.installDir);
    if (logo) {
      try {
        await copyFile(logo, join(dir, file));
        cache[game.id] = { icon: file };
        continue;
      } catch {
        // fall through to extraction
      }
    }

    const exe = await bestExecutable(game);
    if (exe) iconJobs.push({ id: game.id, exe, out: join(dir, file), file });
  }

  const extracted = new Set(await extractIcons(dir, iconJobs));
  for (const job of iconJobs) {
    if (extracted.has(job.id)) cache[job.id] = { icon: job.file };
  }

  await writeFile(indexPath, JSON.stringify(cache, null, 2), 'utf8');

  return games.map((game) => {
    const found = cache[game.id];
    if (!found) return game;
    return {
      ...game,
      cover: game.cover ?? found.cover ?? null,
      icon: found.icon ? `shelf-art://${found.icon}` : null,
    };
  });
}
