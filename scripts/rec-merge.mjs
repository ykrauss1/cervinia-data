// Puts this run's own keys of data/rec.json over the newest copy on main.
// stays.yml and cars.yml both write the file; a plain `git pull --rebase`
// failed every other day when the two runs met (27.12: a conflict on the
// shared comment line), and the lodging prices were left a day behind.
//
//   node scripts/rec-merge.mjs <this run's rec.json> stays|cars
import { readFileSync, writeFileSync } from 'node:fs';

const KEYS = {
  stays: ['checked', 'ci', 'co', 'stays', 'picks', 'picks_checked', 'hotels'],
  cars: ['cars', 'cars_ap', 'cars_ci', 'cars_co', 'cars_checked'],
};
const [mineFile, kind] = process.argv.slice(2);
if (!KEYS[kind]) { console.error('usage: rec-merge.mjs <file> stays|cars'); process.exit(2); }
const FILE = 'data/rec.json';
const mine = JSON.parse(readFileSync(mineFile, 'utf8'));
const base = JSON.parse(readFileSync(FILE, 'utf8'));
for (const k of KEYS[kind]) if (k in mine) base[k] = mine[k];
base._comment = mine._comment || base._comment;
writeFileSync(FILE, JSON.stringify(base, null, 1) + '\n');
console.log('merged', kind, 'keys into the newest', FILE);
