import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const MANIFEST_DIR = 'C:/ProgramData/Epic/EpicGamesLauncher/Data/Manifests';

export async function scanEpic() {
  let entries;
  try {
    entries = await readdir(MANIFEST_DIR);
  } catch {
    return []; // Epic not installed
  }

  const games = [];
  for (const file of entries.filter((f) => f.endsWith('.item'))) {
    let m;
    try {
      m = JSON.parse(await readFile(join(MANIFEST_DIR, file), 'utf8'));
    } catch {
      continue; // manifest half-written during an install
    }
    if (!m.DisplayName || !m.AppName) continue;
    // Epic lists DLC and plugins alongside games; only games have an executable.
    if (!m.LaunchExecutable) continue;

    const target = [m.CatalogNamespace, m.CatalogItemId, m.AppName].join('%3A');
    games.push({
      id: `epic:${m.AppName}`,
      source: 'epic',
      name: m.DisplayName,
      installDir: m.InstallLocation || null,
      // Epic games bury their executable several folders down, so keep the
      // path the manifest already resolved for us - artwork extraction would
      // otherwise find nothing at the top level.
      exePath: m.InstallLocation ? join(m.InstallLocation, m.LaunchExecutable) : null,
      sizeBytes: Number(m.InstallSize) || null,
      lastPlayed: null,
      launch: `com.epicgames.launcher://apps/${target}?action=launch&silent=true`,
      cover: null, // Epic ships no local art; falls back to a generated tile
      hero: null,
    });
  }
  return games;
}
