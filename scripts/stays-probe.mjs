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
  // Booking's own page of the place (its slug, as on the cards)
  { id: '3chalets', slug: 'it/3chalet-suite-amp-spa', who: ['family'] },
  { id: 'maen', slug: 'it/casa-di-maen', who: ['family'] },
  { id: 'cian', slug: 'it/punta-cian', who: ['couple', 'family'] },
  { id: 'dama', slug: 'it/dama-bianca', who: ['couple'] },
  { id: 'miramonti', slug: 'it/miramonti-valtournenche', who: ['couple'] },
  { id: 'aimone', room: '1204316196862133188', who: ['family'] }
];
const out = [];
const say = s => { console.log(s); out.push(s); };
const wait = ms => new Promise(r => setTimeout(r, ms));

// The place's page lists only the rooms that fit the party, each with its
// price for the stay; the cheapest is the card's price (checked in Chrome,
// 6.12: Casa di Maen, family, 1,041 €).
async function booking(page, p, who) {
  const kids = who === 'family' ? '&group_children=2&age=8&age=10' : '&group_children=0';
  const need = who === 'family' ? 4 : 2;
  const u = `https://www.booking.com/hotel/${p.slug}.en-gb.html?checkin=${CI}&checkout=${CO}&group_adults=2${kids}&no_rooms=1&selected_currency=EUR&lang=en-gb`;
  let r = null;
  // some pages move once more after loading (3 Chalets did): read again
  for (let a = 0; a < 3 && !r; a++) {
    try {
      await page.goto(u, { waitUntil: 'networkidle2', timeout: 60000 });
      for (let i = 0; i < 15; i++) {
        if (await page.$('#hprt-table tbody tr, #no_availability_msg, .bui-alert--error')) break;
        await wait(1000);
      }
      await wait(1500);
      r = await page.evaluate(() => {
        // each room row: its price for the stay and how many it sleeps -
        // "Max. people: 2", or adults and children counted apart
        const rows = [...document.querySelectorAll('#hprt-table tbody tr')].map(tr => {
          const t = tr.innerText.replace(/\s+/g, ' ');
          const pe = t.match(/(?:max(?:imum)?\.?\s*(?:number of\s*)?(?:people|persons|guests))\D{0,4}(\d+)/i);
          const ad = t.match(/adults?\D{0,4}(\d+)/i), ch = t.match(/child(?:ren)?\D{0,4}(\d+)/i);
          const pr = tr.querySelector('.prco-valign-middle-helper, .bui-price-display__value');
          return { cap: pe ? +pe[1] : (ad ? +ad[1] : 0) + (ch ? +ch[1] : 0),
                   price: pr ? +(pr.textContent.match(/[\d,.]+/) || ['0'])[0].replace(/,/g, '') : 0 };
        }).filter(x => x.price);
        const t = document.body.innerText.replace(/\s+/g, ' ');
        return { rows, title: document.title, none: (t.match(/[^.]*(no availability|not available|sold out|unavailable)[^.]*/i) || [''])[0].slice(0, 120) };
      });
    } catch (e) { if (a === 2) throw e; await wait(4000); }
  }
  const fit = r.rows.filter(x => x.cap >= need);
  if (fit.length) { const low = Math.round(Math.min(...fit.map(x => x.price))); return { price: low, note: fit.length + '/' + r.rows.length + ' rooms sleep ' + need + ', cheapest ' + low + ' €' }; }
  // a family in a place with no room for four: two rooms for two
  const two = r.rows.filter(x => x.cap >= 2);
  if (who === 'family' && two.length) { const low = Math.round(Math.min(...two.map(x => x.price))) * 2; return { price: low, note: 'no room sleeps 4: 2 rooms × ' + low / 2 + ' €' }; }
  return { price: 0, note: 'no price · ' + (r.rows.length ? r.rows.map(x => x.cap + '@' + x.price).join(' ') : (r.none || r.title.slice(0, 80))) };
}
async function airbnb(page, p, who) {
  const kids = who === 'family' ? '&children=2' : '';
  await page.goto(`https://www.airbnb.com/rooms/${p.room}?check_in=${CI}&check_out=${CO}&adults=2${kids}&currency=EUR&locale=en`, { waitUntil: 'networkidle2', timeout: 90000 });
  // the booking box is drawn late, and later still on a slow runner
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(() => /€\s?[\d,]+\s*total/i.test(document.body.innerText.replace(/[\u2066-\u2069\u200f\u00a0]/g, ' ')))) break;
    if (i === 10) await page.evaluate(() => window.scrollBy(0, 600));
    await wait(1000);
  }
  const t = await page.evaluate(() => document.body.innerText.replace(/[⁦-⁩‏ ]/g, ' ').replace(/\s+/g, ' '));
  const tot = t.match(/Total(?: before taxes)?\s*€\s?([\d,]+)/i) || t.match(/€\s?([\d,]+)\s*total/i);
  return { price: tot ? +tot[1].replace(/,/g, '') : 0, note: tot ? tot[0] : 'no total · ' + t.length + ' chars · sections ' + (await page.evaluate(() => [...document.querySelectorAll('[data-section-id]')].map(e => e.getAttribute('data-section-id')).join(','))).slice(0, 120) + ' · ' + t.slice(0, 80) };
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
