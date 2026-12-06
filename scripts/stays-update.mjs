// The lodging cards' sample prices, read once a day (stays.yml) by a headless
// browser into data/rec.json: stays, ci / co (the sample stay, Sunday to
// Friday, 5 nights) and checked. Couple = 2 adults; family = 2 adults and 2
// children aged 8 and 10. The window moves a month on when its Sunday is less
// than a week away. Exits non-zero, writing nothing, when the reading looks
// wrong - the failed run is GitHub's e-mail to Yossi.
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { booking, airbnb } from './stays-lib.mjs';
puppeteerExtra.use(StealthPlugin());

const FILE = 'data/rec.json';
// the places on the cards (REC in index.html): Booking slug or Airbnb room,
// and the parties each is priced for
const PLACES = [
  { id: '3chalets', slug: 'it/3chalet-suite-amp-spa', who: ['family'] },
  { id: 'aimone', room: '1204316196862133188', who: ['family'] },
  { id: 'maen', slug: 'it/casa-di-maen', who: ['family'] },
  { id: 'cian', slug: 'it/punta-cian', who: ['couple', 'family'] },
  { id: 'dama', slug: 'it/dama-bianca', who: ['couple'] },
  { id: 'miramonti', slug: 'it/miramonti-valtournenche', who: ['couple'] }
];

const iso = d => d.toISOString().slice(0, 10);
const day = s => new Date(s + 'T12:00:00Z');
const today = day(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }));
const rec = JSON.parse(readFileSync(FILE, 'utf8'));
let ci = day(rec.ci);
while ((ci - today) / 864e5 < 7) {
  const m = new Date(ci); m.setUTCMonth(m.getUTCMonth() + 1);
  const back = m.getUTCDay(), fwd = (7 - back) % 7;
  m.setUTCDate(m.getUTCDate() + (fwd <= back ? fwd : -back));
  ci = m;
}
const co = new Date(ci); co.setUTCDate(co.getUTCDate() + 5);
const CI = iso(ci), CO = iso(co), moved = CI !== rec.ci;
console.log('window', CI, CO, moved ? '(moved)' : '');

const browser = await puppeteerExtra.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-blink-features=AutomationControlled', '--lang=en-GB'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36');
await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-GB,en;q=0.9' });
await page.setViewport({ width: 1366, height: 900 });
const stays = {};
for (const p of PLACES) {
  const row = {};
  for (const who of p.who) {
    let r;
    try { r = p.room ? await airbnb(page, p, who, CI, CO) : await booking(page, p, who, CI, CO); }
    catch (e) { r = { price: 0, note: 'error ' + e.message.slice(0, 120) }; }
    console.log(p.id, who, r.price || '-', r.note);
    if (r.price) row[who] = r.price;
    // Airbnb's box does not always draw for a headless browser: for the same
    // window its last price stands rather than the card vanishing
    else if (p.room && !moved && rec.stays && rec.stays[p.id] && rec.stays[p.id][who]) {
      row[who] = rec.stays[p.id][who];
      console.log(p.id, who, 'kept', row[who]);
    }
  }
  // a place with no price for these dates is left out; its card hides
  if (Object.keys(row).length) stays[p.id] = row;
}
await browser.close();

const bad = [];
if (Object.keys(stays).length < 3) bad.push('only ' + Object.keys(stays).length + ' places read');
for (const [id, r] of Object.entries(stays)) {
  const was = (rec.stays || {})[id] || {};
  for (const k of Object.keys(r)) if (was[k] && (r[k] > was[k] * 3 || r[k] < was[k] / 3)) bad.push(`${id}.${k} ${was[k]} → ${r[k]}`);
}
if (bad.length) { console.error('::error::lodging prices not written: ' + bad.join('; ')); process.exit(1); }

rec.stays = stays; rec.ci = CI; rec.co = CO; rec.checked = iso(today);
rec._comment = 'Sample prices for the picked places and rental desks, read daily on GitHub by a headless browser. stays/ci/co/checked: the lodging (stays.yml, Booking and Airbnb), Sunday to Friday. cars/cars_ci/cars_co/cars_checked: the rental desks at Malpensa (cars.yml, EconomyBookings). A place or company without a price is left out and its card hides.';
writeFileSync(FILE, JSON.stringify(rec, null, 1) + '\n');
console.log('written', CI, CO);
