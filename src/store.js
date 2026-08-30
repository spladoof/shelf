import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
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

async function writeNow(userDataDir, library) {
  const target = path(userDataDir);
  // A temp name unique to this write. Sharing one name meant two overlapping
  // saves raced: the first rename moved the file away, and the second failed
  // with ENOENT - losing that save silently, which is how a collection can
  // vanish after you made it.
  const temp = `${target}.${randomUUID().slice(0, 8)}.tmp`;

  try {
    // Write then rename, so a crash mid-save can't truncate the real file.
    await writeFile(temp, JSON.stringify(library, null, 2), 'utf8');
    await rename(temp, target);
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {});
    throw error;
  }
}

let queue = Promise.resolve();

/**
 * Saves are fire-and-forget from the renderer and arrive faster than the disk
 * can take them, so they are chained. Without that, the file reflects whichever
 * rename happened to land last rather than whichever change happened last.
 */
export function writeLibrary(userDataDir, library) {
  const run = () => writeNow(userDataDir, library);
  // Continue the chain whether the previous write succeeded or not - one
  // failure must not wedge every save that follows it.
  queue = queue.then(run, run);
  return queue;
}
