// The crossing to Zermatt in winter: how often it was shut all day, from our
// own readings (Yossi, 16.12: "every update should be made automatically").
// Run once a day by .github/workflows/link-stats.yml; writes
// data/link-stats.json, from which the site builds the sentences in the
// ski-pass panel and the night-in-Zermatt warning.
//
// Winter only (14.12 and 16.12, Yossi: summer is no guide - the summer ski
// ends at midday by timetable and the link is shut for weeks at a time):
// November to April, and May up to the end of the winter season (3 May).
// A day counts as shut when no reading between 9:00 and 15:00 in Cervinia
// showed the link open.
//
//   node tools/link_stats.mjs   (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or SUPABASE_KEY)

import fs from 'fs';
import path from 'path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(HERE, '..', 'data', 'link-stats.json');
const URL_ = (process.env.SUPABASE_URL || 'https://cdgqodtbdhsqkvcgcdlm.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_B4HOCQF3IxN_6Ojz1_ctnA_k6JEAR4g';
const TZ = 'Europe/Rome';

const winter = (day) => {
  const m = +day.slice(5, 7), d = +day.slice(8, 10);
  return m >= 11 || m <= 4 || (m === 5 && d <= 3);
};
// the part of the season: early (Nov-Dec), heart (Jan-Feb), spring (Mar-May)
const part = (day) => { const m = +day.slice(5, 7); return m >= 11 ? 'early' : m <= 2 ? 'heart' : 'spring'; };

async function rows() {
  if (process.env.LINK_ROWS) return JSON.parse(fs.readFileSync(process.env.LINK_ROWS, 'utf8'));   // a saved copy, for testing
  let all = [], off = 0;
  for (;;) {
    const u = `${URL_}/rest/v1/ski_status_history?select=created_at,zermatt_link,lifts_open_local&order=created_at.asc&offset=${off}&limit=1000`;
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
  const o = days[day] || (days[day] = { open: false, lifts: 0 });
  if (String(r.zermatt_link || '').toUpperCase() === 'OPEN') o.open = true;
  o.lifts = Math.max(o.lifts, r.lifts_open_local || 0);
}
const keys = Object.keys(days).sort();
if (keys.length < 30) { console.log('too few winter days:', keys.length); process.exit(0); }

// spans of days in a row we have readings for, to name the period
const spans = [];
keys.forEach((k) => {
  const last = spans[spans.length - 1];
  const gap = last ? (new Date(k) - new Date(last[1])) / 864e5 : 99;
  if (gap <= 3) last[1] = k; else spans.push([k, k]);
});
// long runs of shut days (4 or more)
const runs = [];
let cur = null, prev = null;
keys.forEach((k) => {
  const next = prev && (new Date(k) - new Date(prev)) / 864e5 === 1;
  if (!days[k].open) { if (cur && next) { cur.to = k; cur.n++; } else { cur = { from: k, to: k, n: 1 }; runs.push(cur); } }
  else cur = null;
  prev = k;
});
const parts = {};
keys.forEach((k) => { const p = parts[part(k)] || (parts[part(k)] = { n: 0, shut: 0 }); p.n++; if (!days[k].open) p.shut++; });

const out = {
  at: today,
  spans,
  n: keys.length,
  shut: keys.filter((k) => !days[k].open).length,
  parts,
  long: runs.filter((r) => r.n >= 4).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => (a.from < b.from ? -1 : 1)),
  cervShut: keys.filter((k) => days[k].lifts <= 2).length,
  // the months of the heart of winter not yet measured (fewer than 15 days)
  missing: [1, 2].filter((m) => keys.filter((k) => +k.slice(5, 7) === m).length < 15)
};
const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
const txt = JSON.stringify(out, null, 1) + '\n';
if (old.replace(/"at": "[^"]*"/, '') !== txt.replace(/"at": "[^"]*"/, '')) { fs.writeFileSync(OUT, txt); console.log('updated', out.n, 'days,', out.shut, 'shut'); }
else console.log('no change');
