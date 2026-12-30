// The lodging cards, kept up to date by a headless browser (stays.yml, daily)
// in data/rec.json. Every three days the places themselves are picked again
// from Booking by the criteria below (Yossi, 6.12: "the list has to renew
// itself"); on the other days their prices for the sample stay are read again.
// Couple = 2 adults; family = 2 adults and 2 children aged 8 and 10. The
// sample stay is Sunday to Friday, 5 nights, a month on when its Sunday is
// less than a week away. A reading that looks wrong exits non-zero and
// writes nothing - the failed run is GitHub's e-mail to Yossi. PICKS_DRY=1
// prints the picks and writes nothing; PICKS_FORCE=1 picks again today.
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { bookingMin, bookingSearch, bookingLatLng, airbnbSearch } from './stays-lib.mjs';
import { LODGE } from '../roads.mjs';
puppeteerExtra.use(StealthPlugin());

const FILE = 'data/rec.json';
// The criteria (Yossi, 2.12; to be changed from time to time). A night's
// price caps, flat or hotel, for each party; a guest score of 8 and up with
// enough reviews to mean it; four places for each party, hotels and flats
// both where they qualify, at most three from one area; a place that still
// qualifies keeps its card (no shuffling for its own sake).
const CRIT = {
  nightCap: { couple: { apt: 200, hotel: 300 }, family: { apt: 400, hotel: 500 } },
  // a little over the cap still goes in, as search engines do (Yossi, 6.12)
  slack: { couple: 50, family: 100 },
  minScore: 8.0, minReviews: 20, perParty: 4, perArea: 3, everyDays: 3,
  // one of each party's four from Airbnb, for variety (Yossi, 6.12), when one
  // qualifies: Airbnb scores run high, so 4.8 of 5 and 10 reviews at least
  airbnb: { slots: 1, minScore: 4.8, minReviews: 10 },
  areas: ['Breuil-Cervinia', 'Valtournenche']
};
const NIGHTS = 5;
const CERVINIA = [45.9339, 7.6302];
const AREA_NAME = { avouil: 'Avouil', giomein: 'Breuil-Cervinia', cieloalto: 'Breuil-Cervinia', valtournenche: 'Valtournenche',
  maen: 'Maen, Valtournenche', pessey: 'Pessey, Valtournenche', buisson: 'Buisson, Antey-Saint-André',
  antey: 'Antey-Saint-André', lamagdeleine: 'La Magdeleine', torgnon: 'Torgnon', chatillon: 'Châtillon' };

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
const co = new Date(ci); co.setUTCDate(co.getUTCDate() + NIGHTS);
const CI = iso(ci), CO = iso(co), moved = CI !== rec.ci;
const DRY = !!process.env.PICKS_DRY;
const due = !rec.picks || !rec.picks_checked || (today - day(rec.picks_checked)) / 864e5 >= CRIT.everyDays;
const PICK = due || moved || !!process.env.PICKS_FORCE || DRY;
console.log('window', CI, CO, moved ? '(moved)' : '', PICK ? '· picking the places' : '· prices only');

const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dn = r(b[1] - a[1]);
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dn / 2) ** 2)); };
// where a place is: in the village, or the nearest of the valley's villages
function placeOf(ll) {
  if (!ll) return { area: 'Breuil-Cervinia' };
  // a hamlet next to the village is not the village (Avouil, 7.12): within
  // 600 m of one of the valley's places outside the village, it is that place
  for (const [k, p] of Object.entries(LODGE))
    if (k !== 'giomein' && k !== 'cieloalto' && km(ll, p) < 0.6) return { area: AREA_NAME[k] || k, lodge: k };
  if (km(ll, CERVINIA) < 1.6) return { area: 'Breuil-Cervinia' };
  let best = null, d = 1e9;
  for (const [k, p] of Object.entries(LODGE)) { const x = km(ll, p); if (x < d) { d = x; best = k; } }
  return best === 'giomein' || best === 'cieloalto' ? { area: 'Breuil-Cervinia' } : { area: AREA_NAME[best] || 'Valtournenche', lodge: best };
}
// the score that counts: the guests' score pulled toward 8 when few have rated
const bayes = c => (c.score * c.reviews + 8 * 50) / (c.reviews + 50);

const browser = await puppeteerExtra.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-blink-features=AutomationControlled', '--lang=en-GB'] });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36');
await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-GB,en;q=0.9' });
await page.setViewport({ width: 1366, height: 900 });

const prev = rec.picks || [];
const PARTIES = ['couple', 'family'];

// Every Booking card of both areas, for each party. The card's price is for
// the place's room or rooms Booking recommends for the party - but on
// GitHub's runner it is one night's, though the card says five, and at home
// the whole stay's. One place's own page tells which (calibrate).
const cards = { couple: new Map(), family: new Map() };
for (const who of PARTIES) for (const area of CRIT.areas) {
  let list = [];
  try { list = await bookingSearch(page, area, who, CI, CO); } catch (e) { console.log('search failed', area, who, e.message); }
  console.log(who, area, list.length, 'cards');
  for (const c of list) if (!cards[who].has(c.slug)) cards[who].set(c.slug, c);
}
let factor = 0;
for (const c of [...cards.couple.values()].slice(0, 4)) {
  const low = await bookingMin(page, c.slug, 'couple', CI, CO);
  if (!low) continue;
  factor = low / c.price > 2.5 ? NIGHTS : 1;
  console.log('calibrate:', c.name, 'card', c.price, '· own page from', low, '→ card price ×', factor);
  break;
}
if (!factor) { console.error('::error::lodging not written: could not tell what the search prices are for'); process.exit(1); }
for (const who of PARTIES) for (const c of cards[who].values()) c.stay = Math.round(c.price * factor);

// Airbnb, the village, for each party: the price shown is the whole stay's
const airCards = { couple: new Map(), family: new Map() };
for (const who of PARTIES) {
  let list = [];
  try { list = await airbnbSearch(page, who, CI, CO); } catch (e) { console.log('airbnb search failed', who, e.message); }
  for (const c of list) airCards[who].set('airbnb/' + c.room, { ...c, slug: 'airbnb/' + c.room, score: c.score5 * 2, apt: true, air: true, dist: '', stay: c.price });
  console.log(who, 'airbnb', list.length, 'cards');
}
const within = (who, c) => c.stay / NIGHTS <= CRIT.nightCap[who][c.apt ? 'apt' : 'hotel'] + CRIT.slack[who];

let picks;
if (PICK) {
  const chosen = { couple: [], family: [] };
  const posOf = {};
  for (const p of prev) if (p.ll) posOf[p.slug] = p.ll;
  for (const who of PARTIES) {
    const all = [...cards[who].values()].filter(c => c.score >= CRIT.minScore && c.reviews >= CRIT.minReviews && within(who, c))
      .sort((a, b) => bayes(b) - bayes(a));
    const air = [...airCards[who].values()].filter(c => c.score5 >= CRIT.airbnb.minScore && c.reviews >= CRIT.airbnb.minReviews && within(who, c))
      .sort((a, b) => bayes(b) - bayes(a));
    const was = c => prev.some(p => p.slug === c.slug && p.who.includes(who));
    // the Airbnb slot: last time's place if it still qualifies, else the best
    const airPick = air.filter(was).concat(air).slice(0, CRIT.airbnb.slots);
    const room = CRIT.perParty - airPick.length;
    const take = [], areaCount = {};
    const areaOf = c => placeOf(posOf[c.slug]).area;
    async function tryIt(c) {
      if (take.length >= room || take.some(t => t.slug === c.slug)) return false;
      if (!(c.slug in posOf)) posOf[c.slug] = await bookingLatLng(page, c.slug);
      if ((areaCount[areaOf(c)] || 0) >= CRIT.perArea) return false;
      take.push(c); areaCount[areaOf(c)] = (areaCount[areaOf(c)] || 0) + 1;
      return true;
    }
    for (const c of all.filter(was)) await tryIt(c);
    // a flat and a hotel each, where one qualifies
    if (!take.some(c => c.apt)) for (const c of all.filter(c => c.apt)) if (await tryIt(c)) break;
    if (!take.some(c => !c.apt)) for (const c of all.filter(c => !c.apt)) if (await tryIt(c)) break;
    for (const c of all) { if (take.length >= room) break; await tryIt(c); }
    take.push(...airPick);
    chosen[who] = take;
    console.log(who, '→', take.map(c => `${c.air ? 'Airbnb ' : ''}${c.name} (${c.air ? c.score5 + '/5' : c.score}/${c.reviews}, €${c.stay} = €${Math.round(c.stay / NIGHTS)}/night, ${c.apt ? 'flat' : 'hotel'}, ${c.air ? 'Breuil-Cervinia' : areaOf(c)})`).join(' | '));
  }
  // one card per place, for one party or both
  const bySlug = new Map();
  for (const who of PARTIES) for (const c of chosen[who]) {
    const o = bySlug.get(c.slug) || { c, who: [], price: {} };
    o.who.push(who); o.price[who] = c.stay; bySlug.set(c.slug, o);
  }
  let n = 0;
  picks = [...bySlug.values()].map(({ c, who, price }) => {
    const ll = posOf[c.slug] || null, pl = c.air ? { area: 'Breuil-Cervinia' } : placeOf(ll);
    if (c.air) {
      const n8 = Math.round(Math.min(...Object.values(price)) / NIGHTS);
      return {
        id: 'abnb' + c.room, who, kind: 'apt', name: c.name || c.title, area: pl.area, pic: n++ % 2 ? 'cervSq' : 'cervHi',
        score: c.score5.toFixed(2), of: 5, reviews: c.reviews, src: 'Airbnb',
        tags: [['דירה שלמה', 'Whole home'], ['Airbnb', 'Airbnb']],
        why: [`ציון ${c.score5.toFixed(2)} מתוך 5 מ-${c.reviews} חוות דעת, ובתוך התקציב שקבענו.`,
              `Rated ${c.score5.toFixed(2)} of 5 from ${c.reviews} reviews, within the budget we set.`],
        price, book: 'airbnb', room: c.room, slug: c.slug
      };
    }
    const kind = c.apt ? 'apt' : 'hotel';
    const dist = (c.dist.match(/([\d.]+)\s*km/) || [])[1];
    const n8 = Math.round(Math.min(...Object.values(price)) / NIGHTS);
    return {
      id: c.slug.split('/')[1], who, kind, name: c.name, area: pl.area, ...(pl.lodge ? { lodge: pl.lodge } : {}),
      pic: pl.lodge ? (pl.lodge === 'valtournenche' || pl.lodge === 'maen' || pl.lodge === 'pessey' ? 'valt' : 'cime') : (n++ % 2 ? 'cervSq' : 'cervHi'),
      ll, score: c.score.toFixed(1), of: 10, reviews: c.reviews, src: 'Booking',
      tags: [kind === 'apt' ? ['דירה', 'Flat'] : ['מלון', 'Hotel']].concat(dist ? [[dist + ' ק"מ מהמרכז', dist + ' km from the centre']] : []),
      why: [
        `ציון ${c.score.toFixed(1)} מ-${c.reviews} חוות דעת, ובתוך התקציב שקבענו.`,
        `Scored ${c.score.toFixed(1)} from ${c.reviews} reviews, within the budget we set.`
      ],
      price, book: 'booking', slug: c.slug
    };
  });
} else {
  // prices only: each pick's price from today's search cards
  picks = [];
  for (const p of prev) {
    const price = {};
    for (const who of p.who) {
      const c = (p.book === 'airbnb' ? airCards : cards)[who].get(p.slug);
      if (c && c.stay) price[who] = c.stay;
      else if (!moved && p.price && p.price[who]) price[who] = p.price[who];   // not in today's cards: last price, same stay
      console.log(p.id, who, c ? c.stay : (price[who] ? 'kept ' + price[who] : '-'));
    }
    if (Object.keys(price).length) picks.push({ ...p, price, who: p.who.filter(w => price[w]) });
  }
}
// The village's well-known hotels in the lodging guide (Yossi, 30.12: "an example price"): each one's own
// Booking page, the couple's price for the same sample stay. Six page loads; a hotel with no price is left
// out (its fold then shows only the link) and never fails the run.
const HOTELS = ['it/valtur-cervinia-cristallo-ski-resort-breuil-cervinia', 'it/hermitage-breuil-cervinia', 'it/saint-hubertus-resort',
  'it/excelsior-planet', 'it/bucaneve', 'it/sertorelli-sporthotel'];
const hotels = {};
for (const slug of HOTELS) {
  const v = await bookingMin(page, slug, 'couple', CI, CO);
  console.log('hotel', slug, v || '-');
  if (v > 150 && v < 30000) hotels[slug] = v;
}
await browser.close();

// sanity: two places at least for each party, and no price wildly off
const bad = [];
for (const who of ['couple', 'family']) {
  const k = picks.filter(p => p.who.includes(who)).length;
  if (k < 2) bad.push(`only ${k} places for ${who}`);
}
for (const p of picks) {
  const was = prev.find(x => x.slug === p.slug);
  if (was && !moved) for (const k of Object.keys(p.price))
    if (was.price && was.price[k] && (p.price[k] > was.price[k] * 3 || p.price[k] < was.price[k] / 3)) bad.push(`${p.id}.${k} ${was.price[k]} → ${p.price[k]}`);
}
console.log(JSON.stringify(picks.map(p => ({ id: p.id, who: p.who, area: p.area, price: p.price }))));
if (bad.length) { console.error('::error::lodging not written: ' + bad.join('; ')); process.exit(1); }
if (DRY) { console.log('dry run: nothing written'); process.exit(0); }

rec.picks = picks;
if (PICK) rec.picks_checked = iso(today);
rec.stays = Object.fromEntries(picks.map(p => [p.id, p.price]));
rec.ci = CI; rec.co = CO; rec.checked = iso(today);
rec.hotels = hotels;   // the guide's hotels, couple, whole sample stay (EUR)
rec._comment = 'Sample prices for the picked places and rental desks, read daily on GitHub by a headless browser. picks: the lodging cards, picked again from Booking every 3 days by the criteria in scripts/stays-update.mjs (picks_checked); stays/ci/co/checked: their prices for the sample stay, Sunday to Friday (stays.yml). cars/cars_ap/cars_ci/cars_co/cars_checked: the rental desks (cars.yml, EconomyBookings). A place or company without a price is left out and its card hides. Both jobs merge their own keys into the newest copy (scripts/rec-merge.mjs).';
writeFileSync(FILE, JSON.stringify(rec, null, 1) + '\n');
console.log('written', CI, CO);
