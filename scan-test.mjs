import { scanAll } from './src/scanner/index.js';

const { games, errors } = await scanAll();

if (errors.length) console.log('errors:', JSON.stringify(errors, null, 2));
console.log(`found ${games.length} games\n`);

for (const g of games) {
  const size = g.sizeBytes ? `${(g.sizeBytes / 1e9).toFixed(1)}GB` : '—';
  const played = g.lastPlayed ? new Date(g.lastPlayed).toISOString().slice(0, 10) : '—';
  console.log(
    `[${g.source.padEnd(5)}] ${g.name.padEnd(38)} ${size.padStart(7)}  ${played}` +
      (g.launch ? '' : '   << NO LAUNCH TARGET'),
  );
}
