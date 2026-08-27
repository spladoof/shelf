import { scanAll } from './src/scanner/index.js';
import { launchGame } from './src/launch.js';

const query = process.argv.slice(2).join(' ').toLowerCase();
const { games } = await scanAll();

if (!query) {
  console.log('usage: node launch-test.mjs <part of a game name>\n');
  games.forEach((g) => console.log(`  ${g.name}`));
  process.exit(0);
}

const matches = games.filter((g) => g.name.toLowerCase().includes(query));

if (matches.length === 0) {
  console.log(`No game matching "${query}".`);
  process.exit(1);
}
if (matches.length > 1) {
  console.log(`"${query}" matches ${matches.length} games — be more specific:\n`);
  matches.forEach((g) => console.log(`  ${g.name}`));
  process.exit(1);
}

const [game] = matches;
console.log(`launching : ${game.name}`);
console.log(`source    : ${game.source}`);
console.log(`target    : ${game.launch}`);
if (game.launchArgs) console.log(`args      : ${game.launchArgs.join(' ')}`);

launchGame(game);
console.log('\nsent. give it a few seconds.');
