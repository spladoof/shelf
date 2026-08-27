import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanAll } from './src/scanner/index.js';
import { resolveArt } from './src/art/index.js';

const dir = process.argv[2] ?? (await mkdtemp(join(tmpdir(), 'shelf-art-')));
console.log(`cache dir: ${dir}\n`);

const scanStart = Date.now();
const { games, apps } = await scanAll();
console.log(`scanned ${games.length} games + ${apps.length} apps in ${((Date.now() - scanStart) / 1000).toFixed(1)}s`);

const artStart = Date.now();
const resolved = await resolveArt(dir, [...games, ...apps]);
console.log(`resolved art in ${((Date.now() - artStart) / 1000).toFixed(1)}s\n`);

const kind = (item) => {
  if (item.cover?.includes('/steam/apps/')) return item.source === 'steam' ? 'steam cover' : 'matched cover';
  if (item.cover) return 'cover';
  if (item.icon) return 'icon';
  return 'NONE';
};

const tally = {};
for (const item of resolved) {
  const k = `${item.kind} / ${kind(item)}`;
  tally[k] = (tally[k] ?? 0) + 1;
}
console.log('coverage:');
for (const [k, n] of Object.entries(tally).sort()) console.log(`  ${k.padEnd(26)} ${n}`);

const missing = resolved.filter((i) => kind(i) === 'NONE');
if (missing.length) {
  console.log(`\nno art (${missing.length}):`);
  missing.forEach((i) => console.log(`  [${i.kind}] ${i.name}`));
}
