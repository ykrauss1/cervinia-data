// A one-off check of the KAYAK Cars Search API (sandbox key), run by hand from
// the Actions tab (kayak-probe.yml). It searches Milan Malpensa (MXP) for the
// sample dates, polls until the search completes, and prints for each rental
// company the cheapest manual and automatic car at a terminal desk, plus the
// Compact ones. Nothing is written or stored. The key comes from the
// KAYAK_KEY secret and is never printed.

import { appendFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const KEY = process.env.KAYAK_KEY;
let HOST = process.env.KAYAK_HOST || 'sandbox-en-us.kayakaffiliates.com';
// hosts tried in turn while the answer is 403 (the docs name no API host)
const HOSTS = [HOST, 'sandbox-en-us.kayakaffiliates.com', 'www.kayak.com', 'www.kayak.co.uk'].filter((h, i, a) => a.indexOf(h) === i);
let CLIENT_IP = '8.8.8.8';
try { CLIENT_IP = (await (await fetch('https://api.ipify.org')).text()).trim() || CLIENT_IP; } catch (e) {}
const CI = process.env.CI_DATE || '2027-01-10';
const CO = process.env.CO_DATE || '2027-01-15';
const TRACK = randomUUID();

const out = [];
const say = (s = '') => { console.log(s); out.push(s); };
const done = () => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n'); };

async function poll(body, cluster) {
  const q = new URLSearchParams({ apiKey: KEY, userTrackId: TRACK });
  if (cluster) q.set('cluster', cluster);
  const r = await fetch('https://' + HOST + '/i/api/affiliate/search/car/v1/poll?' + q, {
    method: 'POST',
    // KAYAK wants this exact User-Agent and the end user's IP on every call
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'kayakaffiliateapp', 'x-original-client-ip': CLIENT_IP },
    body: JSON.stringify(body)
  });
  const text = await r.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) {}
  return { status: r.status, j, text: j ? '' : text.slice(0, 300) };
}

if (!KEY) { say('KAYAK_KEY חסר'); done(); process.exit(1); }
say('# בדיקת KAYAK: MXP ' + CI + ' עד ' + CO);

const START = {
  searchStartParameters: {
    pickup: { location: { type: 'airport', value: 'MXP' }, date: CI, hour: 10, minute: 0 },
    dropoff: { location: { type: 'airport', value: 'MXP' }, date: CO, hour: 10, minute: 0 }
  },
  resultParameters: { priceMode: 'total', sort: { key: 'price' }, pageNumber: 0, pageSize: 200, currency: 'EUR' }
};
let r;
for (const h of HOSTS) {
  HOST = h;
  r = await poll(START);
  say('- ' + h + ': ' + r.status + (r.status === 200 ? '' : ' ' + (r.j ? JSON.stringify(r.j).slice(0, 200) : r.text.slice(0, 120))));
  if (r.status !== 403 && r.status !== 404) break;
}
let n = 0;
while (r.status === 200 && r.j && r.j.status !== 'complete' && n < 20) {
  await new Promise(res => setTimeout(res, 2000));
  r = await poll({ searchId: r.j.searchId }, r.j.cluster);
  n++;
}
if (r.status !== 200 || !r.j) {
  say('שגיאה ' + r.status + ' ' + (r.j ? JSON.stringify(r.j).slice(0, 400) : r.text));
  done(); process.exit(0);
}

const j = r.j;
say('סטטוס: ' + j.status + ' · ' + (j.totalCount ?? '?') + ' תוצאות · ' + j.currency + ' · ' + j.days + ' ימים · ' + n + ' סבבים');

// cheapest per company: manual / automatic, any class / Compact, terminal desk only
const best = {};
const types = {};
for (const res of j.results || []) {
  for (const o of res.bookingOptions || []) {
    const loc = (j.carLocations || {})[o.pickupLocationId] || {};
    types[loc.locationType] = (types[loc.locationType] || 0) + 1;
    if (loc.locationType !== 'inTerminal') continue;
    const name = ((j.agencies || {})[o.agencyCode] || {}).displayName || o.agencyCode;
    const via = ((j.providers || {})[o.providerCode] || {}).displayName || o.providerCode;
    const p = o.price && o.price.price;
    if (!p) continue;
    const car = o.car || {};
    const tr = car.transmission === 'automatic' ? 'auto' : car.transmission === 'manual' ? 'man' : 'unk';
    const comp = /compact/i.test((car.type && (car.type.code + ' ' + car.type.displayName)) || '');
    const b = best[name] || (best[name] = {});
    for (const k of [tr, comp ? tr + 'Comp' : null]) {
      if (k && (!b[k] || p < b[k].p)) b[k] = { p: Math.round(p), via };
    }
  }
}
say('סוגי מיקום: ' + JSON.stringify(types));
say('');
say('| חברה | ידני | ידני Compact | אוטומט | אוטומט Compact | ללא סוג | דרך |');
say('|---|---|---|---|---|---|---|');
const f = x => x ? '€' + x.p : '—';
Object.entries(best).sort((a, b) => ((a[1].man || a[1].unk || {}).p || 1e9) - ((b[1].man || b[1].unk || {}).p || 1e9)).forEach(([name, b]) => {
  say('| ' + name + ' | ' + f(b.man) + ' | ' + f(b.manComp) + ' | ' + f(b.auto) + ' | ' + f(b.autoComp) + ' | ' + f(b.unk) + ' | ' + [...new Set(Object.values(b).map(x => x.via))].join(', ') + ' |');
});
done();
