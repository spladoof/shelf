import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const FILE = 'library.json';
const EMPTY = { version: 1, collections: [], hidden: [], readNotices: [], settings: {} };

const path = (userDataDir) => join(userDataDir, FILE);

export async function readLibrary(userDataDir) {
  let raw;
  try {
    raw = await readFile(path(userDataDir), 'utf8');
  } catch {
    return EMPTY; // first run
  }

  try {
    const parsed = JSON.parse(raw);
    // Tolerate a hand-edited or partially written file rather than wiping
    // someone's collections because one field came back the wrong shape.
    return {
      version: 1,
      collections: Array.isArray(parsed.collections)
        ? parsed.collections.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
            .map((c) => ({ ...c, gameIds: Array.isArray(c.gameIds) ? c.gameIds : [] }))
        : [],
      hidden: Array.isArray(parsed.hidden) ? parsed.hidden.filter((id) => typeof id === 'string') : [],
      readNotices: Array.isArray(parsed.readNotices)
        ? parsed.readNotices.filter((id) => typeof id === 'string')
        : [],
      settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {},
    };
  } catch {
    return EMPTY;
  }
}

export async function writeLibrary(userDataDir, library) {
  const target = path(userDataDir);
  const temp = `${target}.tmp`;
  // Write then rename, so a crash mid-save can't truncate the real file.
  await writeFile(temp, JSON.stringify(library, null, 2), 'utf8');
  await rename(temp, target);
}
