// Run-state watch: is the open / closed state the navigation trusts still sound?
//
// Yossi, 15.12: "this is very sensitive and changes - keep a hand on the
// pulse, often". The router sends a skier only onto runs it believes open,
// and a numbered run that the operator's list does not name counts as
// closed. Both rest on the lift companies' pages being read whole, and on
// their run numbers being the numbers on our map. This checks, every two
// hours while the lifts run, with the site's own code on the latest
// reading:
//
//   * the reading is fresh (the scraper is running);
//   * the Italian list and Zermatt's list were read whole, not half a page;
//   * every run the operators name has a run with that number on our map -
//     a renumbered or new run would otherwise be closed by mistake on the
//     map and in the router;
//   * no numbered run on the map is left "unknown" where a list covers it.
//
// A finding is reported once, when it first appears, in runwatch-report.md;
// the workflow turns it into a GitHub issue, which GitHub e-mails. What it
// has seen is kept in runwatch-state.json so the same thing is not sent
// again every two hours.
//
//   node runwatch.mjs          (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or SUPABASE_KEY)

let pw;
try { pw = (await import('playwright')).default ?? await import('playwright'); }
catch { pw = (await import('/opt/npm-tools/node_modules/playwright/index.js')).default; }
import fs from 'fs';
import http from 'http';
import path from 'path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const STATE = path.join(HERE, 'runwatch-state.json');
const REPORT = path.join(HERE, 'runwatch-report.md');
const URL_ = (process.env.SUPABASE_URL || 'https://cdgqodtbdhsqkvcgcdlm.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_B4HOCQF3IxN_6Ojz1_ctnA_k6JEAR4g';

const romeMin = () => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  const [h, m] = p.split(':').map(Number); return h * 60 + m;
};

// RUNWATCH_ROW=file.json tests it on a saved reading
const row = process.env.RUNWATCH_ROW ? JSON.parse(fs.readFileSync(process.env.RUNWATCH_ROW, 'utf8'))
  : (await (await fetch(URL_ + '/rest/v1/ski_status_history?select=created_at,lifts_detail&order=created_at.desc&limit=1',
      { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } })).json())[0];
const found = [];   // [key, Hebrew line]
const add = (k, t) => found.push([k, t]);

if (!row) add('no-row', 'לא נמצאה אף קריאה בטבלת ski_status_history.');
else {
  const ageMin = (Date.now() - new Date(row.created_at)) / 60000;
  const now = romeMin(), lifts = now >= 8 * 60 + 30 && now <= 16 * 60;
  if (lifts && ageMin > 90) add('stale', `הקריאה האחרונה ישנה: לפני ${Math.round(ageMin)} דקות. הסורק כנראה לא רץ, והמפה והניווט עובדים על מצב ישן.`);
  const d = row.lifts_detail || {};
  const np = (d.pistes || []).length, nl = (d.lifts || []).length, nz = (d.zermatt_pistes || []).length, nh = Object.keys(d.zermatt_hours || {}).length;
  if (np < 40) add('it-partial', `רשימת המסלולים האיטלקית קצרה מדי (${np} שורות, בדרך כלל כ-70). ייתכן שהדף נקרא חלקית, ואז מסלולים פתוחים ייראו סגורים.`);
  if (nl < 30) add('it-lifts-partial', `רשימת המעליות האיטלקית קצרה מדי (${nl} שורות, בדרך כלל כ-47).`);
  if (nz < 20) add('zr-partial', `רשימת המסלולים של צרמט קצרה מדי (${nz} שורות). כל עוד היא כזאת, מסלולים בצרמט שלא ברשימה נשארים "לא ידוע" ולא נסגרים.`);
  if (lifts && nh < 10) add('zr-hours', `שעות המעליות של צרמט חסרות (${nh} מעליות).`);

  // the site's own code, on this reading
  const srv = http.createServer((q, r) => {
    const f = path.join(HERE, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(HERE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/json' });
    fs.createReadStream(f).pipe(r);
  }).listen(0);
  const port = srv.address().port;
  const LOCAL = (() => { const root = '/opt/pw-browsers'; if (!fs.existsSync(root)) return null;
    for (const d of fs.readdirSync(root)) for (const rel of ['chrome-linux/chrome', 'chrome-linux/headless_shell']) { const f = path.join(root, d, rel); if (fs.existsSync(f)) return f; } return null; })();
  const browser = await pw.chromium.launch(LOCAL ? { executablePath: LOCAL } : {});
  const page = await browser.newPage();
  await page.route(u => !/^http:\/\/localhost:/.test(String(u)), r => r.abort());
  await page.goto(`http://localhost:${port}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const out = await page.evaluate(async (row) => {
    window._liveRow = { updated_at: new Date().toISOString(), lifts_detail: Object.assign({}, row.lifts_detail, { at: new Date().toISOString() }) };
    SKI.clock = 12 * 60;
    await _skiLoad();
    const g = SKI.graph, d = _skiLive();
    const norm = r => String(r || '').toLowerCase().replace(/\s+/g, '');
    const boxOf = i => _skiWayIn(g, i) ? 'it' : _skiWayIn(g, i, SKI_FEED_GLACIER) ? 'gl' : _skiWayIn(g, i, SKI_ZER_BOX) ? 'zr' : '';
    const refs = { it: new Set(), gl: new Set(), zr: new Set() }, unknownNum = [], count = { it: {}, gl: {}, zr: {} };
    g.ways.forEach((w, i) => {
      if (w.k !== 'p') return;
      const b = boxOf(i); if (!b) return;
      String(w.ref || '').split('/').map(norm).filter(Boolean).forEach(r => { refs[b].add(r); refs[b].add(r.split('.')[0]); });
      const st = skiRunState(w, i);
      count[b][st] = (count[b][st] || 0) + 1;
      if (st === 'unknown' && w.ref) unknownNum.push(b + ':' + w.ref + ' ' + (w.name || ''));
    });
    // a run our map draws as one and the operator reports in two parts
    (typeof SKI_RUN_SPLIT !== 'undefined' ? SKI_RUN_SPLIT : []).forEach(sp => refs.it.add(sp.use));
    // the operators' runs with no run of that number on our map
    const orphan = [];
    (d.pistes || []).forEach(r => {
      if (!/^(CERVINIA PISTE|VALTOURNENCHE|ZERMATT)$/.test(r[0])) return;
      if (/snowpark|parco giochi|percorso/i.test(r[1])) return;     // not a run to route on
      const n = norm(_skiRunSplit(r[1])[0]); if (!n) return;
      const b = r[0] === 'ZERMATT' ? ['gl', 'zr'] : ['it'];
      if (!b.some(x => refs[x].has(n) || refs[x].has(n.split('.')[0]))) orphan.push(r[0] + ': ' + r[1]);
    });
    (d.zermatt_pistes || []).forEach(r => {
      const m = /^([0-9]+(?:\.[0-9]+)?[a-z]?)\b/i.exec(String(r[1] || '').trim()); if (!m) return;
      const n = norm(m[1]);
      if (!refs.zr.has(n) && !refs.gl.has(n) && !refs.zr.has(n.split('.')[0]) && !refs.gl.has(n.split('.')[0])) orphan.push('ZERMATT ' + r[0] + ': ' + r[1]);
    });
    return { count, unknownNum, orphan };
  }, row);
  await browser.close(); srv.close();
  out.unknownNum.forEach(x => add('unk:' + x, `מסלול ממוספר בלי מצב, באזור שרשימה מכסה: ${x}. הניווט עלול לשלוח אליו.`));
  out.orphan.forEach(x => add('orph:' + x, `מסלול ברשימה של המפעילה שאין במפה שלנו מסלול עם המספר שלו: ${x}. אם הוא פתוח, המפה והניווט לא יודעים עליו, ואולי סוגרים מסלול שמספרו השתנה.`));
  console.log('state of numbered runs:', JSON.stringify(out.count));
}

// once per finding: what was already reported is not sent again until it
// clears and comes back
let seen = {};
try { seen = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
const now = {}, fresh = [];
for (const [k, t] of found) { now[k] = seen[k] || new Date().toISOString().slice(0, 10); if (!seen[k]) fresh.push(t); }
const cleared = Object.keys(seen).filter(k => !now[k]);
fs.writeFileSync(STATE, JSON.stringify(now, null, 1) + '\n');
if (fresh.length || cleared.length) {
  fs.writeFileSync(REPORT, '## בדיקת מצב המסלולים · ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC\n\n'
    + (fresh.length ? fresh.map(t => '- ' + t).join('\n') + '\n' : '')
    + (cleared.length ? '\nתוקן מאז הבדיקה הקודמת: ' + cleared.length + ' ממצאים.\n' : ''));
  console.log(fs.readFileSync(REPORT, 'utf8'));
} else console.log('nothing new');
