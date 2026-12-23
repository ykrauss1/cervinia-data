// The daily snow report pages, /snow/ (Hebrew) and /en/snow-report/ (English).
// Why (Yossi, 21.12): people search "מצב השלג בצ'רוויניה" / "cervinia snow report",
// and the site is a single page that builds its numbers in the browser, so Google
// never sees them. These two pages are plain HTML, rebuilt each morning from our own
// readings (ski_status_history), with a link into the live site.
// Run by .github/workflows/snow-report.yml after the lifts open (Sun-Fri, not on
// Yom Tov, winter only). Also updates the two lastmod lines in sitemap.xml.
//   node tools/snow_report.mjs            (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY or the public key)
import fs from 'fs';

const URL_ = (process.env.SUPABASE_URL || 'https://cdgqodtbdhsqkvcgcdlm.supabase.co').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || 'sb_publishable_B4HOCQF3IxN_6Ojz1_ctnA_k6JEAR4g';
const SITE = 'https://cervinialive.co.il';
const TZ = 'Europe/Rome';

const since = new Date(Date.now() - 20 * 3600e3).toISOString();
const q = `${URL_}/rest/v1/ski_status_history?select=created_at,temperature,zermatt_link,lifts_open_local,lifts_total_local,slopes_open_local,slopes_total_local,snow_points,last_snowfall,wind_speed,weather_description,forecast_next_days,lifts_detail&created_at=gte.${since}&order=created_at.asc&limit=200`;
const r = await fetch(q, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
if (!r.ok) { console.log('read failed', r.status, await r.text()); process.exit(1); }
const rows = await r.json();
const dayOf = t => new Date(t).toLocaleDateString('en-CA', { timeZone: TZ });
const today = dayOf(Date.now());
const todays = rows.filter(x => dayOf(x.created_at) === today);
if (!todays.length) { console.log('no reading today yet - pages left as they were'); process.exit(0); }
const last = todays[todays.length - 1];
// the most open during the day so far (a reading between two lifts opening can dip)
const runs = Math.max(...todays.map(x => x.slopes_open_local || 0));
const lifts = Math.max(...todays.map(x => x.lifts_open_local || 0));
const runsT = last.slopes_total_local || Math.max(...todays.map(x => x.slopes_total_local || 0)) || null;
const liftsT = last.lifts_total_local || Math.max(...todays.map(x => x.lifts_total_local || 0)) || null;
const romeH = +new Date(last.created_at).toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false });
// nothing open before 10:00 is not news yet: the lifts open between 08:30 and 09:30 (CH.load reads the day the same way)
const early = !runs && !lifts && romeH < 10;
const shut = !runs && !lifts && !early;
// the feed's OPEN for the crossing is believed only when Cervinia itself runs (see _zermattState in index.html)
const zl = String(last.zermatt_link || '').toUpperCase();
const zermatt = early ? 'unknown' : zl === 'OPEN' && !shut ? 'open' : (zl === 'CLOSED' || zl === 'OPEN' ? 'closed' : 'unknown');
const pts = (last.snow_points || []).filter(p => p && p.name).sort((a, b) => (+b.altitude || 0) - (+a.altitude || 0));
const lastFall = (String(last.last_snowfall || '').match(/^(\d\d)\/(\d\d)\/(\d{4})$/) || []).slice(1);

const at = new Date(last.created_at);
const hm = at.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const dmy = d => { const [y, m, dd] = d.split('-'); return `${+dd}.${+m}.${y}`; };
const DOW_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const DOW_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dow = new Date(today + 'T12:00:00Z').getUTCDay();

function sky(icons, en) {
  const s = icons.join(' ').toLowerCase();
  if (/snow/.test(s)) return en ? 'snow' : 'שלג';
  if (/rain|shower/.test(s)) return en ? 'rain' : 'גשם';
  if (/storm|thunder/.test(s)) return en ? 'storms' : 'סערה';
  if (/fog|mist/.test(s)) return en ? 'fog' : 'ערפל';
  if (/sun|clear/.test(s) && /cloud/.test(s)) return en ? 'partly cloudy' : 'מעונן חלקית';
  if (/cloud|overcast/.test(s)) return en ? 'cloudy' : 'מעונן';
  if (/sun|clear/.test(s)) return en ? 'sunny' : 'שמשי';
  return '';
}
const fc = (last.forecast_next_days || []).slice(0, 4).map(d => {
  const w = String(d.date || '').split(/[ ,]+/)[0];
  const i = DOW_EN.indexOf(w);
  const icons = (d.periods || []).map(p => p.icon || '');
  return { i, he: sky(icons, false), en: sky(icons, true) };
}).filter(x => x.i >= 0 && x.he);

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function page(en) {
  const L = (h, e) => (en ? e : h);
  const url = SITE + (en ? '/en/snow-report/' : '/snow/');
  const title = L("מצב השלג בצ'רוויניה היום: מסלולים, רכבלים ועומק השלג · צ׳רוויניה לייב",
    'Cervinia Snow Report Today: open runs, lifts and snow depth · CerviniaLive');
  const desc = L(`מצב השלג בצ'רוויניה ל-${dmy(today)}: ${early ? 'הרכבלים עוד לא נפתחו בשעת העדכון' : shut ? 'האתר סגור היום' : `${runs}${runsT ? '/' + runsT : ''} מסלולים ו-${lifts}${liftsT ? '/' + liftsT : ''} רכבלים פתוחים`}, עומק השלג לפי תחנות, המעבר לצרמט ותחזית. מתעדכן כל בוקר.`,
    `Cervinia snow report for ${dmy(today)}: ${early ? 'the lifts had not opened yet at the update' : shut ? 'the resort is closed today' : `${runs}${runsT ? '/' + runsT : ''} runs and ${lifts}${liftsT ? '/' + liftsT : ''} lifts open`}, snow depth by station, the Zermatt link and the forecast. Updated every morning.`);
  const zTxt = { open: L('פתוח', 'open'), closed: L('סגור', 'closed'), unknown: L('אין מידע', 'no information') }[zermatt];
  const zCol = { open: '#0E7A5A', closed: '#B42318', unknown: '#5A6B7F' }[zermatt];
  const live = `${SITE}/${en ? 'en/' : ''}?utm_source=snowpage`;
  const stat = (lab, val) => `<div class="st"><div class="l">${lab}</div><div class="v">${val}</div></div>`;
  const maxD = Math.max(1, ...pts.map(p => +p.depth || 0));
  return `<!DOCTYPE html>
<html lang="${en ? 'en' : 'he'}" dir="${en ? 'ltr' : 'rtl'}">
<head>
<meta charset="UTF-8">
<!-- GENERATED each morning by tools/snow_report.mjs. Do not edit: it is overwritten. -->
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="he" href="${SITE}/snow/">
<link rel="alternate" hreflang="en" href="${SITE}/en/snow-report/">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-image.png">
<link rel="icon" href="/favicon.ico">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, url, inLanguage: en ? 'en' : 'he', dateModified: at.toISOString(), isPartOf: { '@type': 'WebSite', name: 'CerviniaLive', url: SITE + '/' } })}</script>
<style>
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;background:#F3F5F9;color:#13233A;line-height:1.5}
.w{max-width:720px;margin:0 auto;padding:18px 16px 30px}
h1{font-size:1.45rem;margin:6px 0 2px}
.up{color:#5A6B7F;font-size:.88rem;margin-bottom:14px}
.card{background:#fff;border:1px solid #E3E8EF;border-radius:14px;padding:14px 16px;margin:12px 0}
.card h2{font-size:1rem;margin:0 0 10px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
.st .l{color:#5A6B7F;font-size:.82rem}.st .v{font-size:1.25rem;font-weight:800}
.row{display:flex;align-items:center;gap:10px;margin:7px 0}
.row .n{flex:0 0 46%;font-size:.92rem}.row .n small{color:#5A6B7F}
.bar{flex:1;height:7px;background:#E3E8EF;border-radius:4px;overflow:hidden}.bar i{display:block;height:100%;background:#4fc4ec}
.row .d{flex:0 0 78px;text-align:end;font-weight:800;white-space:nowrap}
.note{color:#5A6B7F;font-size:.8rem;margin-top:8px}
.cta{display:block;text-align:center;background:linear-gradient(180deg,#0E7A5A,#4fc4a4);color:#fff;text-decoration:none;font-weight:800;padding:13px;border-radius:12px;margin:18px 0 8px}
.fc{display:flex;flex-wrap:wrap;gap:8px}.fc span{background:#F3F5F9;border:1px solid #E3E8EF;border-radius:999px;padding:5px 12px;font-size:.88rem}
footer{color:#5A6B7F;font-size:.8rem;margin-top:18px}footer a{color:#5A6B7F}
</style>
</head>
<body>
<div class="w">
<a href="${SITE}/${en ? 'en/' : ''}" style="color:#0E7A5A;font-weight:800;text-decoration:none">${L('צ׳רוויניה לייב · CerviniaLive', 'CerviniaLive')}</a>
<h1>${L("מצב השלג בצ'רוויניה היום", 'Cervinia Snow Report Today')}</h1>
<div class="up">${L(`יום ${DOW_HE[dow]}, <bdi>${dmy(today)}</bdi> · נכון לשעה <bdi>${hm}</bdi> (שעון צ'רוויניה)`, `${DOW_EN[dow]}, ${dmy(today)} · as at ${hm} (Cervinia time)`)}</div>

<div class="card"><h2>${L('מה פתוח', 'What is open')}</h2>
${early ? `<p style="margin:0;font-weight:700">${L('בשעת העדכון הרכבלים עוד לא נפתחו להיום. המצב החי באתר.', 'At the time of this update the lifts had not opened yet. The live state is on the site.')}</p>` : shut ? `<p style="margin:0;font-weight:700">${L('נכון לשעת העדכון, האתר סגור היום (לרוב בגלל רוח או מזג אוויר).', 'At the time of this update the resort is closed today (usually wind or weather).')}</p>` : `<div class="grid">
${stat(L('מסלולים פתוחים', 'Runs open'), `<bdi>${runs}${runsT ? ' / ' + runsT : ''}</bdi>`)}
${stat(L('רכבלים פתוחים', 'Lifts open'), `<bdi>${lifts}${liftsT ? ' / ' + liftsT : ''}</bdi>`)}
${last.temperature != null ? stat(L('טמפרטורה בכפר', 'Temperature, village'), `<bdi>${Math.round(last.temperature)}°</bdi>`) : ''}
${last.wind_speed != null ? stat(L('רוח', 'Wind'), `<bdi>${esc(last.wind_speed)}</bdi>`) : ''}
</div>`}
<div class="row" style="margin-top:12px"><b>${L('המעבר לצרמט:', 'The link to Zermatt:')}</b> <span style="color:${zCol};font-weight:800">${zTxt}</span></div>
<div class="note">${L('מצב המעבר משתנה במהלך היום, בעיקר ברוח. את המצב העדכני רואים באתר.', 'The link changes during the day, mostly with wind. The current state is on the live site.')}</div>
</div>

${pts.length ? `<div class="card"><h2>${L('עומק השלג לפי תחנות', 'Snow depth by station')}</h2>
${pts.map(p => `<div class="row"><div class="n"><b>${esc(p.name)}</b> <small><bdi>${(+p.altitude || 0).toLocaleString('en-US')}</bdi> ${L("מ'", 'm')}</small></div><div class="bar"><i style="width:${Math.round(100 * (+p.depth || 0) / maxD)}%"></i></div><div class="d"><bdi>${+p.depth || 0}</bdi> ${L('ס"מ', 'cm')}</div></div>`).join('\n')}
${lastFall.length ? `<div class="note">${L('שלג אחרון:', 'Last snowfall:')} <bdi>${+lastFall[0]}.${+lastFall[1]}.${lastFall[2]}</bdi> · ${L("לפי האתר הרשמי של צ'רוויניה", 'from the official Cervinia site')}</div>` : ''}
</div>` : ''}

${fc.length ? `<div class="card"><h2>${L('תחזית לימים הקרובים', 'The next days')}</h2><div class="fc">
${fc.map(d => `<span>${L(DOW_HE[d.i], DOW_EN[d.i])}: ${L(d.he, d.en)}</span>`).join('')}
</div></div>` : ''}

<a class="cta" href="${live}">${L('למצב החי, לניווט במסלולים ולמצלמות ← צ׳רוויניה לייב', 'Live status, piste navigation and webcams → CerviniaLive')}</a>
<div class="note" style="text-align:center">${L('הדף מתעדכן כל בוקר אחרי פתיחת הרכבלים. באתר עצמו הנתונים מתעדכנים כל חצי שעה.', 'This page is updated every morning after the lifts open. On the site itself the figures update every half hour.')}</div>
<footer>${L(`<a href="${SITE}/skipass/">סקי פס</a> · <a href="${SITE}/lodging/">לינה</a> · <a href="${SITE}/kosher/">כשרות ושבת</a> · <a href="${SITE}/en/snow-report/">English</a>`, `<a href="${SITE}/en/skipass/">Ski pass</a> · <a href="${SITE}/en/lodging/">Where to stay</a> · <a href="${SITE}/en/kosher/">Kosher and Shabbat</a> · <a href="${SITE}/snow/">עברית</a>`)}</footer>
</div>
</body>
</html>
`;
}

fs.mkdirSync('snow', { recursive: true });
fs.mkdirSync('en/snow-report', { recursive: true });
fs.writeFileSync('snow/index.html', page(false));
fs.writeFileSync('en/snow-report/index.html', page(true));

// The Italian page's "Cervinia oggi" (Yossi, 23.12: Google brings "cervinia oggi" and "strada per cervinia oggi"
// to /it/). Written between <!--OGGI--> and <!--/OGGI--> so Google reads today's figures; the page's own script
// then refreshes them from the latest reading while someone is looking.
{
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const [y, m, d] = today.split('-').map(Number);
  const roads = last.lifts_detail && last.lifts_detail.roads;
  const fresh = roads && roads.at && Math.abs(at - Date.parse(roads.at)) < 3 * 3600e3;
  const sr = fresh && roads.sr46;
  const road = !sr ? 'nessuna lettura recente: vedi il sito ufficiale della Regione'
    : sr.state === 'closed' ? '<b>chiusa</b> in un tratto'
    : sr.state === 'issue' ? '<b>aperta, con segnalazioni</b> sul percorso'
    : '<b>aperta</b>, nessuna segnalazione';
  const cond = sr && sr.cond ? ' · neve, ghiaccio o nebbia nella valle: possono servire gomme invernali o catene' : '';
  const num = (a, b) => `<b>${a}</b>${b ? ' su ' + b : ''}`;
  const zIt = { open: '<b>aperto</b>', closed: '<b>chiuso</b>', unknown: 'non ancora noto' }[zermatt];
  const temp = last.temperature != null && last.temperature !== '' ? `<li>🌡️ Temperatura in paese: <b data-o="temp">${Math.round(last.temperature)}°C</b></li>` : '';
  const html = `<!--OGGI-->
  <section class="oggi" id="oggi">
    <h2>Cervinia oggi, ${GIORNI[dow]} ${d} ${MESI[m - 1]} ${y}</h2>
    <ul>
      <li>🛣️ Strada per Cervinia (SR46, Châtillon – Breuil-Cervinia): <span data-o="road">${road}${cond}</span></li>
      <li>🚡 Impianti aperti: <span data-o="lifts">${shut ? '<b>nessuno</b>' : early ? 'in apertura' : num(lifts, liftsT)}</span></li>
      <li>⛷️ Piste aperte: <span data-o="runs">${shut ? '<b>nessuna</b>' : early ? 'in apertura' : num(runs, runsT)}</span></li>
      <li>↔️ Collegamento con Zermatt: <span data-o="zermatt">${zIt}</span></li>
      ${temp}
    </ul>
    <p class="upd">Dati delle <span data-o="at">${hm}</span> (ora italiana), dai dati ufficiali del comprensorio e da TomTom per la strada. Si aggiornano da soli su questa pagina.</p>
  </section>
  <!--/OGGI-->`;
  let it = fs.readFileSync('it/index.html', 'utf8');
  if (/<!--OGGI-->[\s\S]*?<!--\/OGGI-->/.test(it)) {
    it = it.replace(/<!--OGGI-->[\s\S]*?<!--\/OGGI-->/, () => html);
    fs.writeFileSync('it/index.html', it);
  }
}

// sitemap: the two pages, with today's date
let sm = fs.readFileSync('sitemap.xml', 'utf8');
for (const [loc, he, en] of [[SITE + '/snow/', SITE + '/snow/', SITE + '/en/snow-report/'], [SITE + '/en/snow-report/', SITE + '/snow/', SITE + '/en/snow-report/']]) {
  const re = new RegExp(`(<loc>${loc.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}</loc>[\\s\\S]*?<lastmod>)[^<]*(</lastmod>)`);
  if (re.test(sm)) sm = sm.replace(re, `$1${today}$2`);
  else sm = sm.replace('</urlset>', `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="he" href="${he}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
  </url>
</urlset>`);
}
{ const re = /(<loc>https:\/\/cervinialive\.co\.il\/it\/<\/loc>[\s\S]*?<lastmod>)[^<]*(<\/lastmod>)/; if (re.test(sm)) sm = sm.replace(re, `$1${today}$2`); }
fs.writeFileSync('sitemap.xml', sm);
console.log(`snow report ${today} ${hm}: runs ${runs}/${runsT} lifts ${lifts}/${liftsT} zermatt ${zermatt} points ${pts.length} forecast ${fc.length}`);
