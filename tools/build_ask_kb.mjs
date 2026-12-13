// The assistant's knowledge: the site's own text, and nothing else (Yossi, 13.12).
//
// The assistant (tf-translate, kind "ask") answers only from what the site
// says. This collects what it says: every panel reached by a #name address,
// opened in a real browser so the parts drawn at run time (texts.json, the
// guides, the help centre) are there too, folds and all - closed rows are
// read, not skipped. Hebrew from the Hebrew page, English from /en/. Each
// panel is cut into short pieces, so a question brings only the few that
// bear on it to the model.
//
//   node tools/build_ask_kb.mjs          writes data/ask-kb.json
//
// Run it before a push that changes what the site says (it is in the
// routine). Serve the page first: python3 -m http.server 8765
import fs from 'fs';
import path from 'path';
let pw;
try { pw = (await import('playwright')).default ?? await import('playwright'); }
catch { pw = (await import('/opt/npm-tools/node_modules/playwright/index.js')).default; }

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.dirname(HERE);
const BASE = process.env.KB_BASE || 'http://localhost:8765';
const OUT = path.join(ROOT, 'data', 'ask-kb.json');
const CHUNK = 1400;

const LOCAL_CHROME = (() => {
  const root = '/opt/pw-browsers';
  if (!fs.existsSync(root)) return null;
  for (const d of fs.readdirSync(root)) for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-linux/headless_shell']) {
    const f = path.join(root, d, rel); if (fs.existsSync(f)) return f;
  }
  return null;
})();
const browser = await pw.chromium.launch(LOCAL_CHROME ? { executablePath: LOCAL_CHROME } : {});

// panels the assistant should not read from: account, admin, forms, votes
const SKIP = new Set(['vote', 'contact', 'alerts', 'sources', 'why', 'gear', 'ask']);

async function readSite(url) {
  const p = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await p.route(/supabase|devtherocks|zgo\.at|googletagmanager|youtube|ipcamlive|skylinewebcams|feratel|tomtom/, r => r.abort());
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(2500);
  const out = await p.evaluate(async (SKIP) => {
    const BLOCK = /^(DIV|P|LI|UL|OL|H1|H2|H3|H4|H5|H6|TR|TABLE|DETAILS|SUMMARY|SECTION|ARTICLE|BR|HR|BUTTON|LABEL|DD|DT)$/;
    function text(el) {
      let s = '';
      (function walk(n) {
        if (n.nodeType === 3) { s += n.nodeValue; return; }
        if (n.nodeType !== 1) return;
        const t = n.tagName;
        if (t === 'SCRIPT' || t === 'STYLE' || t === 'SVG' || t === 'svg' || t === 'TEMPLATE' || t === 'IFRAME' || t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
        if (n.classList && (n.classList.contains('close-btn'))) return;
        // a table row stays one line, its cells side by side - a price
        // list cut into loose cells loses which price belongs to what (13.12:
        // a full-day lesson got the afternoon price)
        if (t === 'TR') {
          const cells = [...n.children].filter(c => c.tagName === 'TD' || c.tagName === 'TH')
            .map(c => text(c).replace(/\s*\n\s*/g, ' ').trim());
          if (cells.some(Boolean)) s += '\n' + cells.join(' | ') + '\n';
          return;
        }
        const blk = BLOCK.test(t);
        if (blk) s += '\n';
        for (const c of n.childNodes) walk(c);
        if (blk) s += '\n';
      })(el);
      return s.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n')
        // placeholders the page fills from the network (the forecast, live
        // numbers): read here they look like a fault (13.12)
        .split('\n').filter(l => !/^(⏳\s*)?(טוען|בטעינה|Loading)[^\n]{0,40}$/i.test(l.trim())).join('\n')
        .replace(/\n{3,}/g, '\n\n').trim();
    }
    const res = [];
    const seen = new Set();
    for (const key of Object.keys(PANEL_LINKS)) {
      const id = PANEL_LINKS[key];
      if (SKIP.includes(key) || seen.has(id) || !document.getElementById(id)) continue;
      seen.add(id);
      try { openM(id); } catch (e) {}
      await new Promise(r => setTimeout(r, 700));
      const m = document.getElementById(id);
      m.querySelectorAll('details').forEach(d => { d.open = true; });
      const h = m.querySelector('h2,h3');
      res.push({ key, id, title: h ? h.textContent.trim().slice(0, 80) : key, text: text(m) });
      try { closeM(id); } catch (e) {}
      await new Promise(r => setTimeout(r, 150));
    }
    return res;
  }, [...SKIP]);
  await p.close();
  return out;
}

function chunks(text) {
  const parts = [];
  let cur = '';
  for (const para of text.split(/\n{2,}|\n(?=\S)/)) {
    const t = para.trim();
    if (!t) continue;
    if (cur.length + t.length + 1 > CHUNK && cur.length > 200) { parts.push(cur); cur = ''; }
    if (t.length > CHUNK) {
      for (let i = 0; i < t.length; i += CHUNK) parts.push(t.slice(i, i + CHUNK));
      continue;
    }
    cur += (cur ? '\n' : '') + t;
  }
  if (cur.trim()) parts.push(cur);
  return parts.filter(x => x.replace(/\s/g, '').length > 40);
}

const he = await readSite(BASE + '/index.html?lang=he');
const en = await readSite(BASE + '/en/index.html');
await browser.close();

const panels = {};
const items = [];
let n = 0;
for (const [lang, list] of [['he', he], ['en', en]]) {
  for (const pn of list) {
    if (lang === 'en' && pn.key === 'hermon') continue;   // the English site leaves the Hermon out
    if (!panels[pn.key]) panels[pn.key] = { he: '', en: '' };
    panels[pn.key][lang] = pn.title;
    for (const c of chunks(pn.text)) items.push({ i: n++, p: pn.key, l: lang, t: c });
  }
}
const kb = { built: new Date().toISOString(), panels, items };
fs.writeFileSync(OUT, JSON.stringify(kb));
const size = fs.statSync(OUT).size;
console.log(`ask-kb: ${Object.keys(panels).length} panels, ${items.length} pieces, ${(size / 1024).toFixed(0)} KB`);
