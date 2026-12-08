// CerviniaLive - the roads between the ski areas of the valley (8.12.2026)
//
// Run by hand (Actions -> "Roads between the ski areas"). For every pair of
// the places below it asks TomTom for the car's route on a weekday morning
// (and the way back in the afternoon), and writes data/resort-roads.json:
//   pts:    the places - key, names, the point a car is driven to
//   pairs:  every pair: minutes there and back, km
//   lines:  the road itself, only from Cervinia and Valtournenche (where
//           people stay) - drawn on the navigation's map
// Weekdays only: the site keeps Shabbat and says nothing of driving then.
// Roads do not move; run again if one is rebuilt or a time looks wrong.

import fs from 'fs';

const KEY = process.env.TOMTOM_KEY;
if (!KEY) { console.error('TOMTOM_KEY missing'); process.exit(1); }

// ll: the bottom of the lift a skier starts from (OpenStreetMap, as in the
// ski router's graph). q: a place not on our map, found by TomTom's search
// with the same words the site's "other ski areas" card links to.
const PTS = [
  { k: 'cervinia',      he: "צ'רוויניה",     en: 'Cervinia',      ll: [45.93428, 7.63366], lines: true },
  { k: 'valtournenche', he: 'ולטורננש',      en: 'Valtournenche', ll: [45.88823, 7.62400], lines: true },
  { k: 'torgnon',       he: 'טורגנון',       en: 'Torgnon',       ll: [45.80450, 7.56770] },
  { k: 'chamois',       he: 'שמואה (הרכבל מ-Buisson)', en: 'Chamois (the cable car from Buisson)', ll: [45.83256, 7.60114] },
  { k: 'pila-aosta',    he: 'פילה — הרכבל מאאוסטה', en: 'Pila — the gondola from Aosta', ll: [45.73192, 7.31926] },
  { k: 'pila',          he: 'פילה — הכפר',   en: 'Pila — the village', ll: [45.68777, 7.31097] },
  { k: 'courmayeur',    he: 'קורמאיור',      en: 'Courmayeur',    ll: [45.78523, 6.97061] },
  { k: 'champoluc',     he: 'שמפולוק (Monterosa Ski)', en: 'Champoluc (Monterosa Ski)', q: 'Funivia Champoluc Crest, Champoluc' },
  { k: 'gressoney',     he: 'גרסוני (Monterosa Ski)', en: 'Gressoney (Monterosa Ski)', q: 'Staffal, Gressoney-La-Trinité' },
  { k: 'lathuile',      he: 'לה טואיל',      en: 'La Thuile',     q: 'Funivia La Thuile, La Thuile' }
];

async function get(url) {
  for (let i = 0; i < 4; i++) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (r.status === 429) { await new Promise(s => setTimeout(s, 3000 * (i + 1))); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  throw new Error('too many requests');
}

// the next Tuesday, Wednesday or Thursday at a given hour, Rome time (UTC+1
// in winter): an ordinary working day, not a Sunday or a Friday rush
function weekday(h) {
  const d = new Date(); d.setUTCDate(d.getUTCDate() + 1);
  while (![2, 3, 4].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(h - 1, 0, 0, 0);
  return d.toISOString().replace(/\.\d+Z$/, 'Z');
}

async function route(a, b, at, points) {
  const url = 'https://api.tomtom.com/routing/1/calculateRoute/' + a.join(',') + ':' + b.join(',') + '/json'
    + '?key=' + encodeURIComponent(KEY) + '&traffic=true&travelMode=car&routeType=fastest&departAt=' + encodeURIComponent(at)
    + (points ? '' : '&routeRepresentation=summaryOnly');
  const r = (await get(url)).routes[0];
  return { min: Math.round(r.summary.travelTimeInSeconds / 60), km: Math.round(r.summary.lengthInMeters / 100) / 10,
           pts: points ? r.legs.flatMap(l => l.points).map(p => [p.latitude, p.longitude]) : null };
}

// Douglas-Peucker, in metres: the road is drawn, not driven, so a point every
// bend of more than ~40 m off the line is enough
function simplify(pts, tol) {
  const kx = 111320 * Math.cos(pts[0][0] * Math.PI / 180), ky = 110540;
  const xy = pts.map(p => [p[1] * kx, p[0] * ky]);
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i, j] = st.pop(); let m = 0, at = -1;
    const [x1, y1] = xy[i], [x2, y2] = xy[j], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    for (let k = i + 1; k < j; k++) { const d = Math.abs(dy * xy[k][0] - dx * xy[k][1] + x2 * y1 - y2 * x1) / L; if (d > m) { m = d; at = k; } }
    if (m > tol) { keep[at] = 1; st.push([i, at], [at, j]); }
  }
  return pts.filter((p, k) => keep[k]).map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]);
}

for (const p of PTS) {
  if (p.ll) continue;
  const r = await get('https://api.tomtom.com/search/2/search/' + encodeURIComponent(p.q) + '.json?key=' + encodeURIComponent(KEY) + '&limit=1&countrySet=IT');
  const x = r.results && r.results[0];
  if (!x) throw new Error('not found: ' + p.q);
  p.ll = [+x.position.lat.toFixed(5), +x.position.lon.toFixed(5)];
  p.found = (x.poi && x.poi.name ? x.poi.name + ', ' : '') + (x.address && x.address.freeformAddress || '');
  console.log(p.k, '->', p.ll, p.found);
}

const morning = weekday(8), afternoon = weekday(16);
const pairs = [], lines = {};
for (let i = 0; i < PTS.length; i++) for (let j = i + 1; j < PTS.length; j++) {
  const a = PTS[i], b = PTS[j];
  const draw = a.lines || b.lines;
  const there = await route(a.ll, b.ll, morning, draw);
  const back = await route(b.ll, a.ll, afternoon, false);
  pairs.push([a.k, b.k, there.min, back.min, there.km]);
  if (draw) lines[a.k + '|' + b.k] = simplify(there.pts, 40);
  console.log(a.k, '->', b.k, there.min, 'min,', back.min, 'back,', there.km, 'km', draw ? lines[a.k + '|' + b.k].length + ' points' : '');
  await new Promise(s => setTimeout(s, 250));
}

const out = {
  made: new Date().toISOString(), source: 'TomTom routing, traffic as on a weekday', morning, afternoon,
  pts: PTS.map(p => Object.assign({ k: p.k, he: p.he, en: p.en, ll: p.ll }, p.found ? { found: p.found } : {})),
  pairs, lines
};
fs.writeFileSync('data/resort-roads.json', JSON.stringify(out));
console.log('wrote data/resort-roads.json', JSON.stringify(out).length, 'bytes');
