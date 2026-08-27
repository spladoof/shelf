import { scanAll } from './src/scanner/index.js';
const { games, apps, errors } = await scanAll();
if (errors.length) console.log('errors:', JSON.stringify(errors));
console.log(`games: ${games.length}   apps: ${apps.length}\n`);
apps.forEach((a) => console.log(`  ${a.name.padEnd(36)} ${a.exePath ? 'exe' : 'uwp'}`));
