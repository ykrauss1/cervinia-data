// Mount Hermon: what is open, from the resort's own page (Yossi, 13.12).
//
// skihermon.co.il/גולשים/ lists lifts and runs, each with an icon whose alt
// says "Closed" (an X) or, we expect, "Open". There is no feed behind it:
// the list is in the page itself, so the page is read and the list parsed.
// Ten rows when this was written, not every lift and run - the rest stay
// "unknown" on our map.
//
// Returns { at, rows: [[name, 'O'|'F'|'U', 'l'|'r'|'']] } or null. Never throws: a
// failed read must not cost the Cervinia reading its run.
const URL_HERMON = 'https://skihermon.co.il/%D7%92%D7%95%D7%9C%D7%A9%D7%99%D7%9D/';

function clean(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&quot;|&#8221;|&#8220;/g, '"')
    .replace(/&#039;|&#8217;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

export function parseHermon(html) {
  const m = /<ul[^>]*class="[^"]*routes-cable-cars[^"]*"[^>]*>([\s\S]*?)<\/ul>/i.exec(html || '');
  if (!m) return null;
  const rows = [];
  for (const li of m[1].split(/<li\b/i).slice(1)) {
    const t = /class="[^"]*\btitle\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(li);
    const name = t ? clean(t[1]) : '';
    if (!name) continue;
    const o = /class="[^"]*\bopen\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i.exec(li);
    const box = o ? o[1] : li;
    const img = /<img[^>]*>/i.exec(box);
    const alt = img ? ((/alt="([^"]*)"/i.exec(img[0]) || [])[1] || '') : '';
    const src = img ? ((/src="([^"]*)"/i.exec(img[0]) || [])[1] || '') : '';
    const file = src.split('/').pop().split('?')[0];
    const st = /closed|סגור/i.test(alt) || /^x\.(png|svg)$/i.test(file) ? 'F'
             : /open|פתוח/i.test(alt) || /^v\.(png|svg)$/i.test(file) ? 'O' : 'U';
    // the row's icon: sloaps-icon-1 a T-bar, -2 a chair, -3 a run
    const ic = /sloaps-icon-(\d)/i.exec(li);
    rows.push([name, st, ic ? (ic[1] === '3' ? 'r' : 'l') : '']);
  }
  return rows.length ? rows : null;
}

export async function readHermon() {
  try {
    const ctl = new AbortController();
    const tm = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(URL_HERMON, {
      signal: ctl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (CerviniaLive; +https://cervinialive.co.il)', 'Accept-Language': 'he,en;q=0.8' }
    });
    clearTimeout(tm);
    if (!r.ok) { console.warn('Hermon: HTTP ' + r.status); return null; }
    const html = await r.text();
    const rows = parseHermon(html);
    if (!rows) {
      // what came back instead (13.12: "no list" from GitHub's server, while a
      // browser sees it) - a Cloudflare check, or a page that builds it later
      const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '';
      console.warn('Hermon: no list on the page - ' + html.length + ' chars, title "' + clean(title).slice(0, 80) + '"'
        + (/cf-challenge|challenge-platform|Just a moment/i.test(html) ? ', a Cloudflare check' : '')
        + (/routes-cable-cars/i.test(html) ? ', the list class is there' : ', no list class'));
      return null;
    }
    console.log('Hermon:', rows.map(x => x[0] + '=' + x[1]).join(', '));
    return { at: new Date().toISOString(), rows };
  } catch (e) {
    console.warn('Hermon not read:', e.message);
    return null;
  }
}
