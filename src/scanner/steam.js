import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

// Steam's .acf files are VDF: nested "key" "value" pairs. We only need the
// top-level scalars, so a full parser would be overkill.
function parseAcf(text) {
  const out = {};
  const re = /^\s*"([^"]+)"\s+"([^"]*)"\s*$/gm;
  let m;
  while ((m = re.exec(text)) !== null) out[m[1]] = m[2];
  return out;
}

async function libraryPaths(steamPath) {
  const text = await readFile(join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8');
  const paths = [];
  const re = /"path"\s+"(.+?)"/g;
  let m;
  // Paths inside the vdf are backslash-escaped.
  while ((m = re.exec(text)) !== null) paths.push(m[1].split('\\\\').join('\\'));
  return paths.length ? paths : [steamPath];
}

export async function scanSteam(steamPath) {
  const games = [];
  for (const lib of await libraryPaths(steamPath)) {
    const dir = join(lib, 'steamapps');
    let entries;
    try {
      entries = await readdir(dir);
    } catch {
      continue; // library listed in the vdf but not currently mounted
    }
    for (const file of entries.filter((f) => f.startsWith('appmanifest_'))) {
      const app = parseAcf(await readFile(join(dir, file), 'utf8'));
      if (!app.appid || !app.name) continue;
      // Steam ships non-game appids (Steamworks redistributables) as manifests.
      if (/^(Steamworks|Proton|Steam Linux)/i.test(app.name)) continue;
      games.push({
        id: `steam:${app.appid}`,
        source: 'steam',
        name: app.name,
        appid: app.appid,
        installDir: app.installdir ? join(dir, 'common', app.installdir) : null,
        sizeBytes: Number(app.SizeOnDisk) || null,
        lastPlayed: app.LastPlayed ? Number(app.LastPlayed) * 1000 : null,
        launch: `steam://rungameid/${app.appid}`,
        cover: `https://cdn.cloudflare.steamstatic.com/steam/apps/${app.appid}/library_600x900.jpg`,
        hero: `https://cdn.cloudflare.steamstatic.com/steam/apps/${app.appid}/library_hero.jpg`,
      });
    }
  }
  return games;
}
