import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readLibrary, writeLibrary } from './src/store.js';

const dir = await mkdtemp(join(tmpdir(), 'shelf-store-'));
let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); ok ? pass++ : fail++; };

const lib = (n) => ({ version: 1, collections: [{ id: 'c1', name: `save ${n}`, gameIds: [] }], hidden: [], readNotices: [], settings: {} });

// The exact race that was losing saves: many overlapping writes at once.
await Promise.all(Array.from({ length: 40 }, (_, i) => writeLibrary(dir, lib(i))));
check('40 concurrent saves all resolve without throwing', true);

const after = await readLibrary(dir);
check('file is still valid afterwards', after.collections.length === 1);
check('the last save is the one on disk', after.collections[0].name === 'save 39');

const leftovers = (await readdir(dir)).filter((f) => f.endsWith('.tmp'));
check('no temp files left behind', leftovers.length === 0);

const raw = await readFile(join(dir, 'library.json'), 'utf8');
check('never leaves a truncated file', JSON.parse(raw).collections[0].name === 'save 39');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
