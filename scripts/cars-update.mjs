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
// the companies on the cards, as EconomyBookings' filter names them
const SUP = { locauto: 'locauto', sbc: 'sicily by car', goldcar: 'goldcar', icr: 'italy car rent', sixt: 'sixt' };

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

function url(sup, auto) {
  const [py, pm, pd] = CI.split('-'), [dy, dm, dd] = CO.split('-');
  const f = ['pickUpLocations:DeskInTerminal', 'suppliers:' + sup,
             'carSpecificationsTransmission:' + (auto ? 'auto' : 'manual') + 'TransmissionSpec'];
  return 'https://www.economybookings.com/en/cars/results?cr=107&crcy=EUR&lang=en&age=35'
    + `&py=${py}&pm=${pm}&pd=${pd}&dy=${dy}&dm=${dm}&dd=${dd}&pt=1000&dt=1000&plc=2042&dlc=2042&pcntry=IT`
    + '&filters=' + encodeURIComponent(f.join(';') + ';')
    + '&pfilters=' + encodeURIComponent('pickUpLocations:DeskInTerminal');
}
async function read(page, sup, auto) {
  await page.goto(url(sup, auto), { waitUntil: 'domcontentloaded', timeout: 60000 });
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
const cars = {};
for (const [id, sup] of Object.entries(SUP)) {
  const row = { price: 0, comp: 0, auto: 0, autoComp: 0 };
  for (const auto of [false, true]) {
    try {
      const mine = (await read(page, sup, auto)).filter(c => c.sup === sup && c.tr === (auto ? 'Automatic' : 'Manual'));
      const low = a => a.length ? Math.round(Math.min(...a.map(c => c.price))) : 0;
      row[auto ? 'auto' : 'price'] = low(mine);
      row[auto ? 'autoComp' : 'comp'] = low(mine.filter(c => c.cls === 'compact'));
    } catch (e) { console.log(id, auto ? 'auto' : 'manual', 'failed:', e.message); }
  }
  console.log(id, JSON.stringify(row));
  // a company with no car at the terminal this time is left out; its card hides
  if (row.price || row.auto) cars[id] = row;
}
await browser.close();

// sanity: most companies read, and no price wildly off the last reading
const bad = [];
if (Object.keys(cars).length < 3) bad.push('only ' + Object.keys(cars).length + ' companies read');
for (const [id, r] of Object.entries(cars)) {
  const was = (rec.cars || {})[id] || {};
  for (const k of ['price', 'auto']) {
    if (r[k] && was[k] && (r[k] > was[k] * 3 || r[k] < was[k] / 3)) bad.push(`${id}.${k} ${was[k]} → ${r[k]}`);
  }
}
if (bad.length) { console.error('::error::car prices not written: ' + bad.join('; ')); process.exit(1); }

rec.cars = cars;
rec.cars_ci = CI; rec.cars_co = CO;
rec.cars_checked = iso(today);
rec._comment = 'Sample prices for the picked places and rental desks. stays/ci/co/checked: the lodging, refreshed once a week (scheduled task), Sunday to Friday. cars/cars_ci/cars_co/cars_checked: the rental desks at Malpensa, read daily from EconomyBookings (cars.yml). A place or company without a price is left out and its card hides.';
writeFileSync(FILE, JSON.stringify(rec, null, 1) + '\n');
console.log('written', CI, CO);
