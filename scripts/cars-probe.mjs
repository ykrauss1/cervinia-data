// A hand-run check (cars-probe.yml): can a headless browser on GitHub's
// runners read EconomyBookings' Malpensa results? For each company we pick,
// it opens that company's terminal-desk cars, manual and then automatic,
// sorted cheapest first, and reads the cheapest car and the cheapest
// Compact. Prints only; nothing is written. If it works, the weekly price
// refresh can run here instead of in Chrome on Yossi's computer.
import { appendFileSync } from 'node:fs';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
puppeteerExtra.use(StealthPlugin());

const CI = process.env.CI_DATE || '2027-01-10', CO = process.env.CO_DATE || '2027-01-15';
const SUP = { locauto: 'locauto', sbc: 'sicily by car', goldcar: 'goldcar', icr: 'italy car rent', sixt: 'sixt' };
const out = [];
const say = s => { console.log(s); out.push(s); };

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
  // the results arrive a few seconds after the page
  for (let i = 0; i < 30; i++) {
    const n = await page.evaluate(() => /Total price for/.test(document.body.innerText) || /no (cars|results)/i.test(document.body.innerText));
    if (n) break;
    await new Promise(r => setTimeout(r, 1000));
  }
  await new Promise(r => setTimeout(r, 2500));
  return page.evaluate(() => {
    const leaves = [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && /^Total price for/.test(e.textContent.trim()));
    const cards = leaves.map(l => {
      let p = l;
      for (let i = 0; i < 15 && p; i++) { p = p.parentElement; if (p && p.querySelector('img[alt^="Supplier logo"]')) break; }
      if (!p) return null;
      const t = p.innerText.replace(/\s+/g, ' ');
      const pr = (t.match(/€\s?([\d,]+(?:\.\d+)?)\s*Total price/) || [])[1];
      return { sup: p.querySelector('img[alt^="Supplier logo"]').alt.replace('Supplier logo ', '').toLowerCase(),
               cls: ((t.match(/or similar ([a-z ]+?) car/i) || [])[1] || '').toLowerCase(),
               tr: (t.match(/\b(Manual|Automatic)\b/) || [])[1] || '',
               price: pr ? +pr.replace(/,/g, '') : null };
    }).filter(c => c && c.price);
    return { cards, total: (document.body.innerText.match(/\d+ of \d+ cars/) || [''])[0], title: document.title };
  });
}

const browser = await puppeteerExtra.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-blink-features=AutomationControlled'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36');
await page.setViewport({ width: 1366, height: 900 });
say(`# EconomyBookings, Malpensa, terminal desk: ${CI} to ${CO}`);
say('');
say('| id | company | manual | manual Compact | automatic | automatic Compact | cards seen |');
say('|---|---|---|---|---|---|---|');
const res = {};
for (const [id, sup] of Object.entries(SUP)) {
  const row = { price: 0, comp: 0, auto: 0, autoComp: 0 }, seen = [];
  for (const auto of [false, true]) {
    try {
      const r = await read(page, sup, auto);
      const mine = r.cards.filter(c => c.sup === sup && c.tr === (auto ? 'Automatic' : 'Manual'));
      seen.push((auto ? 'A ' : 'M ') + mine.length + '/' + r.cards.length + (r.total ? ' (' + r.total + ')' : ''));
      const low = arr => arr.length ? Math.round(Math.min(...arr.map(c => c.price))) : 0;
      row[auto ? 'auto' : 'price'] = low(mine);
      row[auto ? 'autoComp' : 'comp'] = low(mine.filter(c => c.cls === 'compact'));
    } catch (e) { seen.push((auto ? 'A ' : 'M ') + 'error ' + e.message.slice(0, 80)); }
  }
  res[id] = row;
  say(`| ${id} | ${sup} | ${row.price || '—'} | ${row.comp || '—'} | ${row.auto || '—'} | ${row.autoComp || '—'} | ${seen.join('; ')} |`);
}
say('');
say('```json');
say(JSON.stringify(res));
say('```');
await browser.close();
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
