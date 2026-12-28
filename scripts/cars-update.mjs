// The car cards' sample prices, read once a day (cars.yml) from
// EconomyBookings' Malpensa results by a headless browser, into
// data/rec.json: cars, cars_ci / cars_co (the sample rental, Sunday 10:00 to
// Friday 10:00) and cars_checked. The window moves a month on when its Sunday
// is less than a week away. Exits non-zero, writing nothing, when the
// reading looks wrong - the failed run is GitHub's e-mail to Yossi.
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
puppeteerExtra.use(StealthPlugin());

const FILE = 'data/rec.json';
// the airports (EconomyBookings' place codes) and the companies on each
// airport's cards, as EconomyBookings' filter names them (REC_CARS_AP in
// index.html). cars: Malpensa, as before; cars_ap: every airport.
const AIRPORTS = {
  MXP: { plc: 2042, sup: { locauto: 'locauto', sbc: 'sicily by car', goldcar: 'goldcar', icr: 'italy car rent', sixt: 'sixt' } },
  BGY: { plc: 38805, sup: { locauto: 'locauto', goldcar: 'goldcar', icr: 'italy car rent', alamo: 'alamo', sixt: 'sixt' } },
  TRN: { plc: 11304, sup: { locauto: 'locauto', icr: 'italy car rent', ecovia: 'ecovia', maggiore: 'maggiore', europcar: 'europcar' } }
};

const iso = d => d.toISOString().slice(0, 10);
const day = s => new Date(s + 'T12:00:00Z');
const today = day(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }));

const rec = JSON.parse(readFileSync(FILE, 'utf8'));
let ci = day(rec.cars_ci || rec.ci);
// less than a week to the Sunday: a month on, on the Sunday nearest the same date
while ((ci - today) / 864e5 < 7) {
  const m = new Date(ci); m.setUTCMonth(m.getUTCMonth() + 1);
  const back = m.getUTCDay(), fwd = (7 - back) % 7;
  m.setUTCDate(m.getUTCDate() + (fwd <= back ? fwd : -back));
  ci = m;
}
const co = new Date(ci); co.setUTCDate(co.getUTCDate() + 5);
const CI = iso(ci), CO = iso(co);
console.log('window', CI, CO);

function url(plc, sup, auto) {
  const [py, pm, pd] = CI.split('-'), [dy, dm, dd] = CO.split('-');
  const f = ['pickUpLocations:DeskInTerminal', 'suppliers:' + sup,
             'carSpecificationsTransmission:' + (auto ? 'auto' : 'manual') + 'TransmissionSpec'];
  return 'https://www.economybookings.com/en/cars/results?cr=107&crcy=EUR&lang=en&age=35'
    + `&py=${py}&pm=${pm}&pd=${pd}&dy=${dy}&dm=${dm}&dd=${dd}&pt=1000&dt=1000&plc=${plc}&dlc=${plc}&pcntry=IT`
    + '&filters=' + encodeURIComponent(f.join(';') + ';')
    + '&pfilters=' + encodeURIComponent('pickUpLocations:DeskInTerminal');
}
async function read(page, plc, sup, auto) {
  await page.goto(url(plc, sup, auto), { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 30; i++) {
    if (await page.evaluate(() => /Total price for|no (cars|results)/i.test(document.body.innerText))) break;
    await new Promise(r => setTimeout(r, 1000));
  }
  await new Promise(r => setTimeout(r, 2500));
  return page.evaluate(() => [...document.querySelectorAll('*')]
    .filter(e => e.children.length === 0 && /^Total price for/.test(e.textContent.trim()))
    .map(l => {
      let p = l;
      for (let i = 0; i < 15 && p; i++) { p = p.parentElement; if (p && p.querySelector('img[alt^="Supplier logo"]')) break; }
      if (!p) return null;
      const t = p.innerText.replace(/\s+/g, ' ');
      const pr = (t.match(/€\s?([\d,]+(?:\.\d+)?)\s*Total price/) || [])[1];
      return { sup: p.querySelector('img[alt^="Supplier logo"]').alt.replace('Supplier logo ', '').toLowerCase(),
               cls: ((t.match(/or similar ([a-z ]+?) car/i) || [])[1] || '').toLowerCase(),
               tr: (t.match(/\b(Manual|Automatic)\b/) || [])[1] || '',
               price: pr ? +pr.replace(/,/g, '') : null };
    }).filter(c => c && c.price));
}

const browser = await puppeteerExtra.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-blink-features=AutomationControlled'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36');
await page.setViewport({ width: 1366, height: 900 });
const byAp = {};
for (const [ap, A] of Object.entries(AIRPORTS)) {
  const cars = {};
  for (const [id, sup] of Object.entries(A.sup)) {
    const row = { price: 0, comp: 0, auto: 0, autoComp: 0 };
    for (const auto of [false, true]) {
      try {
        const mine = (await read(page, A.plc, sup, auto)).filter(c => c.sup === sup && c.tr === (auto ? 'Automatic' : 'Manual'));
        const low = a => a.length ? Math.round(Math.min(...a.map(c => c.price))) : 0;
        row[auto ? 'auto' : 'price'] = low(mine);
        row[auto ? 'autoComp' : 'comp'] = low(mine.filter(c => c.cls === 'compact'));
      } catch (e) { console.log(ap, id, auto ? 'auto' : 'manual', 'failed:', e.message); }
    }
    console.log(ap, id, JSON.stringify(row));
    // a company with no car at the terminal this time is left out; its card hides
    if (row.price || row.auto) cars[id] = row;
  }
  byAp[ap] = cars;
}
await browser.close();

// sanity: Malpensa must read; another airport that reads badly keeps its
// last prices rather than failing the run
const bad = [];
const was = rec.cars_ap || { MXP: rec.cars || {} };
const out = {};
for (const [ap, cars] of Object.entries(byAp)) {
  const why = [];
  if (Object.keys(cars).length < 3) why.push(ap + ': only ' + Object.keys(cars).length + ' companies read');
  for (const [id, r] of Object.entries(cars)) {
    const w = (was[ap] || {})[id] || {};
    for (const k of ['price', 'auto']) if (r[k] && w[k] && (r[k] > w[k] * 3 || r[k] < w[k] / 3)) why.push(`${ap}.${id}.${k} ${w[k]} → ${r[k]}`);
  }
  if (!why.length) out[ap] = cars;
  else if (ap === 'MXP') bad.push(...why);
  else { console.log('::warning::' + why.join('; ') + ' - last prices kept'); if (was[ap]) out[ap] = was[ap]; }
}
if (bad.length) { console.error('::error::car prices not written: ' + bad.join('; ')); process.exit(1); }

rec.cars = out.MXP;
rec.cars_ap = out;

rec.cars_ci = CI; rec.cars_co = CO;
rec.cars_checked = iso(today);
rec._comment = 'Sample prices for the picked places and rental desks, read daily on GitHub by a headless browser. picks: the lodging cards, picked again from Booking every 3 days by the criteria in scripts/stays-update.mjs (picks_checked); stays/ci/co/checked: their prices for the sample stay, Sunday to Friday (stays.yml). cars/cars_ap/cars_ci/cars_co/cars_checked: the rental desks (cars.yml, EconomyBookings). A place or company without a price is left out and its card hides. Both jobs merge their own keys into the newest copy (scripts/rec-merge.mjs).';
writeFileSync(FILE, JSON.stringify(rec, null, 1) + '\n');
console.log('written', CI, CO);
