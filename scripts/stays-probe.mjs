// A hand-run check (stays-probe.yml): can a headless browser on GitHub's
// runners read Booking's and Airbnb's prices for the lodging cards? For each
// picked place and each party (couple = 2 adults, family = 2 adults + 2
// children aged 8 and 10) it reads the 5-night total in EUR. Prints only;
// nothing is written. If it works, the weekly lodging refresh can run here.
import { appendFileSync } from 'node:fs';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
puppeteerExtra.use(StealthPlugin());

const CI = process.env.CI_DATE || '2027-01-10', CO = process.env.CO_DATE || '2027-01-15';
// the places on the cards and the parties each is priced for
const PLACES = [
  { id: '3chalets', name: '3 Chalets', match: /3\s*chalet/i, who: ['family'] },
  { id: 'maen', name: 'Casa di Maen', match: /casa di maen/i, who: ['family'] },
  { id: 'cian', name: 'Hotel Punta Cian', match: /punta cian/i, who: ['couple', 'family'] },
  { id: 'dama', name: 'Hotel Dama Bianca', match: /dama bianca/i, who: ['couple'] },
  { id: 'miramonti', name: 'Hotel Miramonti Valtournenche', match: /miramonti/i, who: ['couple'] },
  { id: 'aimone', room: '1204316196862133188', who: ['family'] }
];
const out = [];
const say = s => { console.log(s); out.push(s); };
const wait = ms => new Promise(r => setTimeout(r, ms));

function bookingUrl(p, who) {
  const kids = who === 'family' ? '&group_children=2&age=8&age=10' : '&group_children=0';
  return 'https://www.booking.com/searchresults.en-gb.html?ss=' + encodeURIComponent(p.name + ', Valtournenche, Italy')
    + `&checkin=${CI}&checkout=${CO}&group_adults=2${kids}&no_rooms=1&selected_currency=EUR&lang=en-gb`;
}
async function booking(page, p, who) {
  await page.goto(bookingUrl(p, who), { waitUntil: 'domcontentloaded', timeout: 60000 });
  for (let i = 0; i < 20; i++) {
    if (await page.$('[data-testid="property-card"]')) break;
    await wait(1000);
  }
  await wait(1500);
  const r = await page.evaluate(() => ({
    title: document.title,
    cards: [...document.querySelectorAll('[data-testid="property-card"]')].slice(0, 8).map(c => ({
      name: (c.querySelector('[data-testid="title"]') || {}).textContent || '',
      price: ((c.querySelector('[data-testid="price-and-discounted-price"]') || {}).textContent || '').replace(/\s+/g, ' '),
      text: c.innerText.replace(/\s+/g, ' ').slice(0, 160)
    }))
  }));
  const hit = r.cards.find(c => p.match.test(c.name));
  const num = hit && hit.price ? +(hit.price.match(/[\d,.]+(?!.*\d)/) || [''])[0].replace(/,/g, '') : 0;
  return { price: Math.round(num) || 0, note: hit ? hit.name.trim() + ' · ' + (hit.price.trim() || 'no price: ' + hit.text) : 'not in the first ' + r.cards.length + ' (' + r.title.slice(0, 60) + ') ' + r.cards.slice(0, 3).map(c => c.name.trim()).join(' | ') };
}
async function airbnb(page, p, who) {
  const kids = who === 'family' ? '&children=2' : '';
  await page.goto(`https://www.airbnb.com/rooms/${p.room}?check_in=${CI}&check_out=${CO}&adults=2${kids}&currency=EUR&locale=en`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(9000);
  const t = await page.evaluate(() => document.body.innerText.replace(/[⁦-⁩‏ ]/g, ' ').replace(/\s+/g, ' '));
  const tot = t.match(/Total(?: before taxes)?\s*€\s?([\d,]+)/i) || t.match(/€\s?([\d,]+)\s*total/i);
  return { price: tot ? +tot[1].replace(/,/g, '') : 0, note: tot ? tot[0] : 'no total · ' + t.slice(0, 160) };
}

const browser = await puppeteerExtra.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-blink-features=AutomationControlled', '--lang=en-GB'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36');
await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-GB,en;q=0.9' });
await page.setViewport({ width: 1366, height: 900 });
say(`# Lodging, 5 nights: ${CI} to ${CO}`);
say('');
say('| id | party | € total | what was read |');
say('|---|---|---|---|');
const res = {};
for (const p of PLACES) {
  res[p.id] = {};
  for (const who of p.who) {
    let r;
    try { r = p.room ? await airbnb(page, p, who) : await booking(page, p, who); }
    catch (e) { r = { price: 0, note: 'error ' + e.message.slice(0, 100) }; }
    if (r.price) res[p.id][who] = r.price;
    say(`| ${p.id} | ${who} | ${r.price || '—'} | ${String(r.note).replace(/\|/g, '/').slice(0, 220)} |`);
  }
}
say('');
say('```json');
say(JSON.stringify(res));
say('```');
await browser.close();
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
