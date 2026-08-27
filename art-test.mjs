import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanAll } from './src/scanner/index.js';
import { resolveArt } from './src/art/index.js';

const dir = process.argv[2] ?? (await mkdtemp(join(tmpdir(), 'shelf-art-')));
console.log(`cache dir: ${dir}\n`);

const { games } = await scanAll();
const started = Date.now();
const resolved = await resolveArt(dir, games);
console.log(`resolved ${resolved.length} games in ${((Date.now() - started) / 1000).toFixed(1)}s\n`);

const kind = (g) => {
  if (g.cover?.includes('/steam/apps/')) return g.source === 'steam' ? 'steam cover' : 'MATCHED cover';
  if (g.cover) return 'cover';
  if (g.icon) return 'exe icon';
  return 'initials only';
};

for (const g of resolved) {
  console.log(`${kind(g).padEnd(14)} ${g.source.padEnd(9)} ${g.name}`);
}
