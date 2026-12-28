// The season day by day (Yossi, 28.12: "a graph that always shows how many
// days the crossing was open, how many days runs were shut, lifts..., and
// how well our forecast matched what happened").
//
// Run once a day by .github/workflows/link-stats.yml, after link_stats.mjs.
// Writes data/season.json, from which the site draws the season panel
// (seasonModal, _seasonHtml in index.html).
//
// A day is read from our own readings (ski_status_history) between 9:00 and
// 15:00 in Cervinia, winter only (November to 3 May, as link_stats.mjs):
//   link  1 = the crossing showed open in at least one reading, else 0
//   runs  the most runs open on the Italian side at one reading, of the total
//   lifts the most lifts open on the Italian side at one reading, of the total
//   fc    our Zermatt forecast for that day as it stood the day before (0-100):
//         the ridge forecast Open-Meteo made a day ahead (its Previous Runs
//         archive), put through ZL_OPEN, the same weights the site uses -
//         read from index.html, so a refit there counts here too.
//
//   node tools/season_stats.mjs   (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or SUPABASE_KEY)

import fs from 'fs';
import path from 'path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.join(HERE, '..');
const OUT = path.join(ROOT, 'data', 'season.json');
const URL_ = (process.env.SUPABASE_URL || 'https://cdgqodtbdhsqkvcgcdlm.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_B4HOCQF3IxN_6Ojz1_ctnA_k6JEAR4g';
const TZ = 'Europe/Rome';

// the crossing's point and the model's weights, from the site itself
const site = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const W = JSON.parse(site.match(/var ZL_OPEN = (\[[^\]]+\])/)[1]);
const pt = fs.readFileSync(path.join(ROOT, 'resorts', 'cervinia.js'), 'utf8').match(/CROSS_PT = \{ lat: ([\d.]+), lon: ([\d.]+)/);
const LAT = pt[1], LON = pt[2];

const winter = (day) => {
  const m = +day.slice(5, 7), d = +day.slice(8, 10);
  return m >= 11 || m <= 4 || (m === 5 && d <= 3);
};
// the winter a day belongs to: "2026/27" for 1.11.2026 - 3.5.2027
const seasonOf = (day) => { const y = +day.slice(0, 4), m = +day.slice(5, 7); const a = m >= 11 ? y : y - 1; return a + '/' + String(a + 1).slice(2); };

async function rows() {
  if (process.env.SEASON_ROWS) return JSON.parse(fs.readFileSync(process.env.SEASON_ROWS, 'utf8'));   // a saved copy, for testing
  let all = [], off = 0;
  for (;;) {
    const u = `${URL_}/rest/v1/ski_status_history?select=created_at,zermatt_link,lifts_open_local,lifts_total_local,slopes_open_local,slopes_total_local&order=created_at.asc&offset=${off}&limit=1000`;
    const r = await fetch(u, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
    if (!r.ok) throw new Error('Supabase ' + r.status + ' ' + (await r.text()).slice(0, 200));
    const j = await r.json();
    all = all.concat(j);
    if (j.length < 1000) return all;
    off += 1000;
  }
}

const fmtD = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const fmtH = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false });
const today = fmtD.format(new Date());

const days = {};
for (const r of await rows()) {
  const t = new Date(r.created_at), day = fmtD.format(t), h = +fmtH.format(t);
  if (day >= today || h < 9 || h > 15 || !winter(day)) continue;   // whole days only
  const o = days[day] || (days[day] = { link: 0, lo: 0, lt: 0, so: 0, st: 0 });
  if (String(r.zermatt_link || '').toUpperCase() === 'OPEN') o.link = 1;
  o.lo = Math.max(o.lo, r.lifts_open_local || 0); o.lt = Math.max(o.lt, r.lifts_total_local || 0);
  o.so = Math.max(o.so, r.slopes_open_local || 0); o.st = Math.max(o.st, r.slopes_total_local || 0);
}
const keys = Object.keys(days).sort();
if (!keys.length) { console.log('no winter days'); process.exit(0); }

// the forecast a day ahead, one call per winter
async function forecasts(from, to) {
  const u = 'https://previous-runs-api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON
    + '&hourly=windgusts_10m_previous_day1,weathercode_previous_day1,snowfall_previous_day1'
    + '&start_date=' + from + '&end_date=' + to + '&timezone=' + encodeURIComponent(TZ);
  try {
    const r = await fetch(u);
    if (!r.ok) { console.log('forecast archive', r.status); return {}; }
    const h = (await r.json()).hourly; if (!h || !h.time) return {};
    const by = {};
    h.time.forEach((t, i) => {
      const d = t.slice(0, 10), hr = +t.slice(11, 13);
      if (hr < 9 || hr > 15) return;
      const o = by[d] || (by[d] = { sum: 0, n: 0, max: 0, snowH: 0, snowCm: 0 });
      const g = h.windgusts_10m_previous_day1[i], c = h.weathercode_previous_day1[i];
      if (g != null) { o.sum += g; o.n++; o.max = Math.max(o.max, g); }
      if (c >= 71 && c <= 86) o.snowH++;
      o.snowCm += h.snowfall_previous_day1[i] || 0;
    });
    const out = {};
    for (const d in by) {   // the same sum as _zlDays in index.html
      const o = by[d]; if (!o.n) continue;
      const m = o.sum / o.n;
      const x = [1, m / 50, o.max / 50, Math.max(0, m - 55) / 30, Math.min(o.snowH, 7) / 7, Math.min(o.snowCm, 10) / 10];
      out[d] = Math.round(100 / (1 + Math.exp(-x.reduce((s, v, k) => s + v * W[k], 0))));
    }
    return out;
  } catch (e) { console.log('forecast archive failed', e.message); return {}; }
}

const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const oldFc = {};   // keep forecasts already read if the archive does not answer today
if (old) old.seasons.forEach((s) => s.days.forEach((r) => { if (r[6] != null) oldFc[r[0]] = r[6]; }));

const seasons = [];
for (const k of keys) {
  const s = seasonOf(k);
  let o = seasons[seasons.length - 1];
  if (!o || o.k !== s) seasons.push(o = { k: s, days: [] });
  const d = days[k];
  o.days.push([k, d.link, d.so, d.st, d.lo, d.lt, null]);
}
for (const s of seasons) {
  const fc = await forecasts(s.days[0][0], s.days[s.days.length - 1][0]);
  s.days.forEach((r) => { r[6] = fc[r[0]] != null ? fc[r[0]] : (oldFc[r[0]] != null ? oldFc[r[0]] : null); });
}

const out = { at: today, cols: ['day', 'link', 'runsOpen', 'runsTotal', 'liftsOpen', 'liftsTotal', 'forecast'], seasons };
// one season row per line: small diffs, easy to read
const txt = '{"at":"' + today + '","cols":' + JSON.stringify(out.cols) + ',"seasons":[\n'
  + seasons.map((s) => '{"k":"' + s.k + '","days":[\n' + s.days.map((r) => JSON.stringify(r)).join(',\n') + '\n]}').join(',\n') + '\n]}\n';
const prev = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (prev.replace(/"at":"[^"]*"/, '') !== txt.replace(/"at":"[^"]*"/, '')) {
  fs.writeFileSync(OUT, txt);
  const all = seasons.flatMap((s) => s.days), f = all.filter((r) => r[6] != null);
  console.log('updated', all.length, 'days;', f.filter((r) => (r[6] >= 50) === !!r[1]).length + '/' + f.length, 'forecasts right');
} else console.log('no change');
