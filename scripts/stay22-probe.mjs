// A one-off check of the Stay22 Direct Travel API, run by hand from the
// Actions tab (stay22-probe.yml). It asks for live prices around Cervinia and
// Maen for the sample dates and prints, for each of our picked places, the
// name and the 5-night total per supplier, and then whether the total changes
// with the number of guests. Nothing is written or stored: the output is the
// run's log and summary only (the API terms forbid keeping listings).
// The key comes from the STAY22_KEY secret and is never printed.

import { appendFileSync } from 'node:fs';

const KEY = process.env.STAY22_KEY;
const CI = process.env.CI_DATE || '2027-01-10';
const CO = process.env.CO_DATE || '2027-01-15';
const BASE = 'https://api.stay22.com/v3/accommodations';

const OURS = [
  ['3chalets', /3\s*chalets|three\s*chalets/i],
  ['maen', /casa\s*di\s*maen/i],
  ['cian', /punta\s*cian/i],
  ['dama', /dama\s*bianca/i],
  ['miramonti', /miramonti/i],
  ['aimone', /aimone/i]
];
const AREAS = {
  cervinia: { lat: 45.9339, lng: 7.6302, radius: 3000 },
  maen: { lat: 45.8687, lng: 7.6160, radius: 2500 },
  valtournenche: { lat: 45.8788, lng: 7.6258, radius: 2000 }
};

const out = [];
const say = (s = '') => { console.log(s); out.push(s); };

async function get(params) {
  const q = new URLSearchParams({ checkin: CI, checkout: CO, currency: 'EUR', pageSize: '100', ...params });
  const r = await fetch(BASE + '?' + q, { headers: { 'X-API-KEY': KEY, Accept: 'application/json' } });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) {}
  return { status: r.status, j, text: j ? '' : text.slice(0, 300) };
}

function prices(res) {
  const s = res.suppliers || {};
  return Object.keys(s).map(k => k + ': ' + (s[k] && s[k].price ? (s[k].price.total ?? '—') : (s[k] && s[k].price === null ? 'לא זמין כרגע' : 'אין מחיר'))).join(' · ');
}

async function allPages(params) {
  const rows = [];
  let meta = null;
  for (let page = 1; page <= 5; page++) {
    const r = await get({ ...params, page: String(page) });
    if (r.status !== 200 || !r.j) { say('  שגיאה ' + r.status + ' ' + (r.j ? JSON.stringify(r.j).slice(0, 300) : r.text)); break; }
    meta = r.j.meta || meta;
    rows.push(...(r.j.results || []));
    if (!r.j.meta || !r.j.meta.hasMore) break;
  }
  return { rows, meta };
}

if (!KEY) { say('STAY22_KEY חסר'); process.exit(1); }
say('# בדיקת Stay22 API: ' + CI + ' עד ' + CO);

const found = {};
for (const [area, p] of Object.entries(AREAS)) {
  const { rows, meta } = await allPages({ lat: String(p.lat), lng: String(p.lng), radius: String(p.radius) });
  say('');
  say('## ' + area + ': ' + rows.length + ' תוצאות' + (meta ? ' (סה"כ ' + meta.total + ', ' + meta.currency + ', ' + meta.nights + ' לילות)' : ''));
  for (const res of rows) {
    const hit = OURS.find(([, re]) => re.test(res.name || ''));
    if (hit && !found[hit[0]]) { found[hit[0]] = res; say('- **' + hit[0] + '** = ' + res.name + ' [' + res.type + '] id ' + res.id + ' → ' + prices(res)); }
  }
  const priced = rows.filter(r => Object.values(r.suppliers || {}).some(s => s && s.price && s.price.total));
  say('  עם מחיר: ' + priced.length + ' מתוך ' + rows.length);
  priced.slice(0, 8).forEach(r => say('  · ' + r.name + ' → ' + prices(r)));
}

say('');
say('## לא נמצאו: ' + (OURS.map(o => o[0]).filter(k => !found[k]).join(', ') || 'אין'));

// does the total change with the number of guests? (parameter names are
// not in the v3 docs, so a few spellings are tried)
say('');
say('## אורחים');
const probe = { lat: String(AREAS.maen.lat), lng: String(AREAS.maen.lng), radius: String(AREAS.maen.radius) };
const tries = [
  ['ברירת מחדל', {}],
  ['adults=1', { adults: '1' }],
  ['adults=2', { adults: '2' }],
  ['adults=4', { adults: '4' }],
  ['adults=2 children=2', { adults: '2', children: '2', childrenAges: '8,10' }],
  ['guests=4', { guests: '4' }],
  ['rooms=2 adults=4', { rooms: '2', adults: '4' }]
];
for (const [label, extra] of tries) {
  const r = await get({ ...probe, ...extra });
  if (r.status !== 200 || !r.j) { say('- ' + label + ': שגיאה ' + r.status + ' ' + (r.j ? JSON.stringify(r.j).slice(0, 200) : r.text)); continue; }
  const first = (r.j.results || []).filter(x => Object.values(x.suppliers || {}).some(s => s && s.price && s.price.total)).slice(0, 4);
  say('- ' + label + ': ' + first.map(x => x.name.slice(0, 24) + ' ' + prices(x)).join(' | '));
}

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n');
