import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { createClient } from '@supabase/supabase-js';

puppeteerExtra.use(StealthPlugin());

// ----------- SUPABASE CONFIG -----------
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise(resolve => {
      let totalHeight = 0;
      const distance = 400;
      const timer = setInterval(() => {
        const scrollHeight = document.body.scrollHeight;
        window.scrollBy(0, distance);
        totalHeight += distance;
        if (totalHeight >= scrollHeight - 1000) {
          clearInterval(timer);
          resolve();
        }
      }, 200);
    });
  });
}

async function extractForecastBlock(page, titleText) {
  return await page.$$eval('div.HHL8B', (blocks, titleText) => {
    const block = blocks.find(b =>
      b.querySelector('p')?.innerText.trim().toLowerCase() === titleText.toLowerCase()
    );
    if (!block) return [];
    const items = [...block.querySelectorAll('div._66oia')];
    return items.map(item => {
      const name = item.querySelector('span.demi')?.innerText.trim() || null;
      const icon = item.querySelector('use')?.getAttribute('xlink:href')?.replace('#icon-', '') || null;
      return { name, icon };
    });
  }, titleText);
}

async function scrape() {
  const browser = await puppeteerExtra.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-blink-features=AutomationControlled'
    ]
  });

  const page = await browser.newPage();

  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Safari/537.36"
  );

  // ============================================================
  // 1) HOME PAGE
  // ============================================================
  console.log('Fetching home page...');

  await page.goto('https://www.cervinia.it/en', {
    waitUntil: 'networkidle2',
    timeout: 60000
  });

  await autoScroll(page);
  await sleep(2000);

  let temperature_global = null;
  let lifts_open_global = null;
  let slopes_open_global = null;

  try {
    await page.waitForSelector('div._4ruBB', { timeout: 10000 });

    const globalBlocks = await page.$$eval('div._4ruBB a', items =>
      items.map(a => {
        const value = a.querySelector('.edagF')?.innerText.trim() || null;
        const label = a.querySelector('.Ognil')?.innerText.trim().toLowerCase() || null;
        return { value, label };
      })
    );

    for (const item of globalBlocks) {
      if (!item.label || !item.value) continue;
      if (item.label === 'weather') temperature_global = parseFloat(item.value.replace('°', ''));
      if (item.label === 'lifts') lifts_open_global = parseInt(item.value);
      if (item.label === 'slopes') slopes_open_global = parseInt(item.value);
    }

    console.log('Global data:', { temperature_global, lifts_open_global, slopes_open_global });
  } catch (e) {
    console.log('GLOBAL DATA NOT FOUND:', e.message);
    try {
      const bodyText = await page.evaluate(() => document.body.innerText);
      console.log('Page body snippet:', bodyText.slice(0, 500));
    } catch (_) {}
  }

  // The totals are read further down, from the lifts-and-slopes page, where
  // the operator prints them himself ("SKI LIFTS 10 di 15", "SLOPES 0 di 9").
  // They used to be the constants 47 and 109 - the whole-season totals - and
  // that is not what cervinia.it shows: in October it turned "no slope open"
  // into "0/109" instead of the operator's "0/9".
  let lifts_total_global = null;
  let slopes_total_global = null;

  let zermatt_link = await page.$eval(
    'span.U4QfZ',
    el => el.innerText.trim().toUpperCase()
  ).catch(() => null);

  console.log('Zermatt link status:', zermatt_link);

  // ------------------------------------------------------------
  // LOCAL LIFTS AND SLOPES - the live panel on the home page
  // ------------------------------------------------------------
  // The panel has one tab per village and opens on Breuil-Cervinia. It is
  // read by the labels "Open ski lifts" and "Open slopes" rather than by the
  // generated class names, which change whenever the site is rebuilt, and the
  // open tab is checked: publishing Valtournenche's figures as Cervinia's
  // would be worse than publishing none.
  let lifts_open_local = null;
  let lifts_total_local = null;
  let slopes_open_local = null;
  let slopes_total_local = null;

  try {
    const local = await page.evaluate(() => {
      // textContent, not innerText: innerText depends on layout, and in a
      // headless browser the panel can lay out differently or not at all -
      // which is how the Cervinia figures silently became null.
      const txt = (el) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();

      // the selected village is the one drawn in black, the others grey
      const tab = [...document.querySelectorAll('*')].find(el =>
        !el.children.length &&
        /^(BREUIL CERVINIA|VALTOURNENCHE|CHAMOIS|TORGNON|ZERMATT)$/.test(txt(el).toUpperCase()) &&
        / black /.test(' ' + ((el.parentElement && el.parentElement.className) || '') + ' ')
      );

      // 1) the generated class names, which is what the page actually uses
      const byClass = [...document.querySelectorAll('a[href="/en/impianti"]')]
        .map(a => [a.querySelector('.size-25'), a.querySelector('.size-18')])
        .filter(([o, t]) => o && t)
        .map(([o, t]) => [parseInt(txt(o), 10), parseInt(txt(t), 10)])
        .filter(([o, t]) => !isNaN(o) && !isNaN(t));

      // 2) the labels, for the day those class names change
      const byLabel = (label) => {
        const el = [...document.querySelectorAll('div')].find(d => {
          const t = txt(d).toLowerCase();
          return t.indexOf(label) === 0 && /\d+ \d+$/.test(t);
        });
        const m = el && txt(el).match(/(\d+) (\d+)$/);
        return m ? [Number(m[1]), Number(m[2])] : null;
      };

      const lifts  = byClass[0] || byLabel('open ski lifts');
      const slopes = byClass[1] || byLabel('open slopes');
      return {
        active: tab ? txt(tab).toUpperCase() : null,
        via: byClass.length >= 2 ? 'class' : 'label',
        lifts, slopes
      };
    });

    console.log('Local panel:', JSON.stringify(local));

    if (local.active && local.active.indexOf('CERVINIA') === -1) {
      console.log('LOCAL PANEL IS SHOWING', local.active, '- not publishing it as Cervinia');
    } else {
      if (local.lifts)  { lifts_open_local  = local.lifts[0];  lifts_total_local  = local.lifts[1]; }
      if (local.slopes) { slopes_open_local = local.slopes[0]; slopes_total_local = local.slopes[1]; }
    }
    console.log('Local lifts result:', { lifts_open_local, lifts_total_local, slopes_open_local, slopes_total_local });
  } catch (e) {
    console.log('LOCAL LIFTS ERROR:', e.message);
  }

  // ============================================================
  // 1b) LIFTS AND SLOPES PAGE - the totals, as the operator counts them
  // ============================================================
  // The page prints "SKI LIFTS 10 di 15" and "SLOPES 0 di 9": how many are
  // open out of how many are in service this period - not out of the whole
  // season's inventory. Both numbers are taken from here so the bar can never
  // disagree with the page it is quoting.
  console.log('Fetching lifts and slopes page...');

  // Every lift and every run, each with its own state, as the page's own
  // data holds them (window.__NUXT__.state.impianti, the resort's Lumiplan
  // feed): [sector, name, state, type]. State is O open, F closed, P
  // expected later today. The ski router uses this so as not to send anybody
  // to a lift that is not running. The page shows only the lifts in service
  // this period, so a lift missing from the list is not running either.
  let lifts_detail = null;

  try {
    await page.goto('https://www.cervinia.it/en/impianti', {
      waitUntil: 'networkidle2',
      timeout: 60000
    });

    await autoScroll(page);
    await sleep(2000);

    const pairs = await page.evaluate(() => {
      const txt = (d) => (d.innerText || '').replace(/\s+/g, ' ').trim();
      const hits = [...document.querySelectorAll('div')].filter(d => /^\d+ di \d+$/.test(txt(d)));
      // keep the innermost match only, so a wrapper is not counted twice
      return hits
        .filter(d => !hits.some(o => o !== d && d.contains(o)))
        .map(d => txt(d).split(' di ').map(Number));
    });

    console.log('Area totals found:', JSON.stringify(pairs));

    lifts_detail = await page.evaluate(() => {
      try {
        const st = window.__NUXT__ && window.__NUXT__.state && window.__NUXT__.state.impianti;
        const S = st && st.SECTEUR;
        if (!Array.isArray(S)) return null;
        const arr = x => !x ? [] : Array.isArray(x) ? x : [x];
        const at = x => (x && x['@attributes']) || {};
        const lifts = [], pistes = [];
        S.forEach(sec => {
          const n = String(at(sec).nom || '').trim();
          arr(sec.REMONTEE).forEach(r => { const a = at(r); lifts.push([n, String(a.nom || '').trim(), a.etat || '', a.type || '']); });
          arr(sec.PISTE).forEach(r => { const a = at(r); pistes.push([n, String(a.nom || '').trim(), a.etat || '', a.niveau || '']); });
        });
        return lifts.length ? { lifts, pistes } : null;
      } catch (e) { return null; }
    }).catch(() => null);
    if (lifts_detail) {
      lifts_detail.at = new Date().toISOString();
      console.log('Lifts one by one:', lifts_detail.lifts.map(l => l[1] + '=' + l[2]).join(', '));
      // the runs too: the router closes a run by these (26.11), and the log is
      // where to check that a name on the map still matches a name here
      console.log('Runs one by one:', (lifts_detail.pistes || []).map(r => r[0] + ':' + r[1] + '=' + r[2]).join(', '));
    } else {
      console.log('LIFTS ONE BY ONE NOT FOUND');
    }

    // the page prints lifts first, then slopes
    if (pairs.length >= 2) {
      lifts_open_global   = pairs[0][0];
      lifts_total_global  = pairs[0][1];
      slopes_open_global  = pairs[1][0];
      slopes_total_global = pairs[1][1];
    }
  } catch (e) {
    console.log('AREA TOTALS NOT FOUND:', e.message);
  }

  // A denominator is better than none, so the season totals stay as the last
  // resort - but the log says so, because they are the figures that were wrong.
  if (lifts_total_global == null)  { lifts_total_global  = 47;  console.log('Falling back to the season total for lifts (47)'); }
  if (slopes_total_global == null) { slopes_total_global = 109; console.log('Falling back to the season total for slopes (109)'); }

  // Nothing downstream can make sense of "9 open out of 5", so a pair that
  // contradicts itself is dropped rather than published.
  const sane = (open, total) => !(open != null && total != null && open > total);
  if (!sane(lifts_open_global, lifts_total_global)) {
    console.log('DROPPING area lifts:', lifts_open_global, '>', lifts_total_global);
    lifts_open_global = lifts_total_global = null;
  }
  if (!sane(slopes_open_global, slopes_total_global)) {
    console.log('DROPPING area slopes:', slopes_open_global, '>', slopes_total_global);
    slopes_open_global = slopes_total_global = null;
  }
  if (!sane(lifts_open_local, lifts_total_local)) {
    console.log('DROPPING local lifts:', lifts_open_local, '>', lifts_total_local);
    lifts_open_local = lifts_total_local = null;
  }
  if (!sane(slopes_open_local, slopes_total_local)) {
    console.log('DROPPING local slopes:', slopes_open_local, '>', slopes_total_local);
    slopes_open_local = slopes_total_local = null;
  }

  // ============================================================
  // 2) SNOW & WEATHER DATA
  // ============================================================
  console.log('Fetching snow/weather data from neve page...');

  let snow_depth = null;
  let last_snowfall = null;
  let avalanche_level = null;
  let avalanche_text = null;
  let wind_speed = null;
  let wind_gust = null;
  let humidity = null;
  let weather_description = null;
  let opening_hours = null;
  let snow_points = [];

  const snowUrls = [
    'https://www.cervinia.it/en/snow',
    'https://www.cervinia.it/en/neve',
    'https://www.cervinia.it/snow',
    'https://www.cervinia.it/en/meteo'
  ];

  let nuxtData = null;

  for (const url of snowUrls) {
    try {
      console.log('Trying URL:', url);
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
      await sleep(1500);

      nuxtData = await page.evaluate(() => {
        const scripts = [...document.querySelectorAll('script:not([src])')];
        for (const s of scripts) {
          if (s.textContent.includes('weatherHeader') || s.textContent.includes('snow_depth') || s.textContent.includes('impiantiOpened')) {
            return s.textContent.slice(0, 5000);
          }
        }
        return null;
      });

      if (nuxtData) {
        console.log('Found __NUXT__ data at:', url);
        break;
      }
    } catch (e) {
      console.log('URL failed:', url, e.message);
    }
  }

  if (nuxtData) {
    try {
      const humidityMatch = nuxtData.match(/humidity:\{current:"(\d+\.?\d*)"/);
      if (humidityMatch) humidity = parseInt(humidityMatch[1]);

      const windMatch = nuxtData.match(/avg_speed_kmh:\{current:"(\d+\.?\d*)"/);
      if (windMatch) wind_speed = parseFloat(windMatch[1]);

      const gustMatch = nuxtData.match(/gust_speed_kmh:\{max:\{value:"(\d+\.?\d*)"/);
      if (gustMatch) wind_gust = parseFloat(gustMatch[1]);

      console.log('Weather from NUXT:', { wind_speed, wind_gust, humidity });
    } catch (e) {
      console.log('NUXT parse error:', e.message);
    }
  }

  console.log('Snow/weather result:', { snow_depth, last_snowfall, wind_speed, wind_gust, humidity });

  // ============================================================
  // 3) METEO PAGE — snow table + weather data
  // ============================================================
  console.log('Fetching meteo page...');

  await page.goto('https://www.cervinia.it/en/meteo', {
    waitUntil: 'networkidle2',
    timeout: 60000
  });

  await autoScroll(page);
  await sleep(2000);

  // חלץ נתוני NUXT למזג אוויר ומפולות
  try {
    const meteoNuxt = await page.evaluate(() => {
      const scripts = [...document.querySelectorAll('script:not([src])')];
      for (const s of scripts) {
        if (s.textContent.includes('snow') || s.textContent.includes('avalanche') || s.textContent.includes('neve')) {
          return s.textContent.slice(0, 25000);
        }
      }
      return null;
    });

    if (meteoNuxt) {
      console.log('METEO NUXT SAMPLE:', meteoNuxt.slice(4000, 10000));

      const avalanchePatterns = [
        /avalanche[_\s]?level[":]+\s*"?(\d+)"?/i,
        /rischio[_\s]?valanghe[":]+\s*"?(\d+)"?/i,
        /danger[_\s]?level[":]+\s*"?(\d+)"?/i,
      ];
      for (const pat of avalanchePatterns) {
        const m = meteoNuxt.match(pat);
        if (m) { avalanche_level = m[1]; break; }
      }

      const avMatch = meteoNuxt.match(/avalanche risk:(\d+)/i);
      if (avMatch) avalanche_level = avMatch[1];

      const weatherDescMatch = meteoNuxt.match(/weather:"([^"]+)"/);
      if (weatherDescMatch) weather_description = weatherDescMatch[1];

      const hoursMatch = meteoNuxt.match(/opening_hours:"([^"]+)"/);
      if (hoursMatch) opening_hours = hoursMatch[1];
    }
  } catch (e) {
    console.log('Meteo NUXT error:', e.message);
  }

  // ============================================================
  // חילוץ טבלת שלג ישירות מה-DOM — הדרך האמינה!
  // ============================================================
  try {
    const snowTableData = await page.$$eval('table tr', rows =>
      rows.map(r => {
        const cells = [...r.querySelectorAll('td')].map(c => c.innerText.trim());
        return cells;
      }).filter(cells => cells.length >= 2 && /\d+\s*cm/i.test(cells[1]))
    );

    console.log('Snow table rows:', JSON.stringify(snowTableData));

    if (snowTableData.length > 0) {
      const stationMap = {
        'Plateau Rosa':       { station: 'top',  altitude: 3480 },
        'Cime Bianche Laghi': { station: 'cime', altitude: 2814 },
        'Plan Maison':        { station: 'mid',  altitude: 2555 },
        'Breuil':             { station: 'base', altitude: 2050 },
        'Valtournenche':      { station: 'valt', altitude: 1520 },
        'La Salette':         { station: 'salette', altitude: 2289 },
      };

      snow_points = [];
      for (const row of snowTableData) {
        const name = row[0];
        const depthMatch = row[1].match(/(\d+)/);
        const dateCell = row[2] || null;
        if (!depthMatch) continue;
        const depth = parseInt(depthMatch[1]);
        const meta = stationMap[name];
        if (meta) {
          snow_points.push({
            station: meta.station,
            altitude: meta.altitude,
            depth,
            name,
            last_snowfall: dateCell
          });
        }
      }
      console.log('snow_points from table:', JSON.stringify(snow_points));

      // snow_depth הראשי — Plan Maison אם יש, אחרת Plateau Rosa
      const mid = snow_points.find(p => p.station === 'mid');
      const top = snow_points.find(p => p.station === 'top');
      if (mid) snow_depth = mid.depth + ' cm';
      else if (top) snow_depth = top.depth + ' cm';

      // last_snowfall — מ-Plateau Rosa
      if (top && top.last_snowfall) last_snowfall = top.last_snowfall;
    }
  } catch (e) {
    console.log('Snow table extraction error:', e.message);
  }

  // חלץ רמת מפולות מה-DOM אם לא נמצאה ב-NUXT
  if (!avalanche_level) {
    try {
      const avText = await page.$eval(
        '[class*="avalanche"], [class*="valang"], .avalanche-level',
        el => el.innerText.trim()
      ).catch(() => null);

      if (avText) {
        const avNum = avText.match(/(\d)/);
        if (avNum) avalanche_level = avNum[1];
        console.log('Avalanche from DOM:', avText);
      }
    } catch (e) {
      console.log('Avalanche DOM error:', e.message);
    }
  }

  let forecast_date = await page.$eval(
    'h3.size-25.demi.bg-title',
    el => el.innerText.trim()
  ).catch(() => null);

  const forecast_morning = await extractForecastBlock(page, 'Morning').catch(() => []);
  const forecast_afternoon = await extractForecastBlock(page, 'Pomeriggio e sera').catch(() => []);

  let forecast_next_days = await page.$$eval('div._4yTBS .grid__col', days =>
    days.map(day => {
      const date = day.querySelector('p.demi.size-25')?.innerText.trim() || null;
      if (!date) return null;
      const periods = [...day.querySelectorAll('.s8COa')].map(p => ({
        label: p.querySelector('span.demi')?.innerText.trim() || null,
        icon: p.querySelector('use')?.getAttribute('xlink:href')?.replace('#icon-', '') || null
      }));
      return { date, periods };
    }).filter(Boolean)
  ).catch(() => []);

  // ============================================================
  // ZERMATT, LIFT BY LIFT
  // The Italian feed reports on the lifts of the glacier link only. The rest
  // of Zermatt - Sunnegga-Rothorn, Gornergrat, Schwarzsee - is on the
  // Zermatt Bergbahnen page, one tab per area, each lift with "Open",
  // "in preparation" or "Closed". Saved beside the Italian list, in the same
  // form: [area, name, O|P|F].
  // ============================================================
  if (lifts_detail) {
    try {
      const zp = await browser.newPage();
      await zp.goto('https://www.matterhornparadise.ch/en/information/lifts-and-pistes', { waitUntil: 'networkidle2', timeout: 60000 });
      await sleep(2000);
      const zermatt = [];
      for (const area of ['MATTERHORN GLACIER PARADISE', 'SUNNEGGA', 'GORNERGRAT']) {
        const ok = await zp.evaluate((area) => {
          const a = [...document.querySelectorAll('a.js-dynamic-tabbing__toggle')]
            .find(x => x.getClientRects().length && x.innerText.trim().toUpperCase().startsWith(area));
          if (!a) return false;
          a.click();
          return true;
        }, area);
        if (!ok) { console.log('ZERMATT TAB NOT FOUND:', area); continue; }
        await sleep(3500);
        const rows = await zp.evaluate(() => [...document.querySelectorAll('.facilities-collapse-item')]
          .filter(it => it.getClientRects().length && it.querySelector('.facilities-collapse-item__name'))
          .map(it => [it.querySelector('.facilities-collapse-item__name').innerText.trim(),
                      ((it.querySelector('.facilities-collapse-item__text') || {}).innerText || '').trim()]));
        rows.forEach(([name, st]) => {
          const e = /^open/i.test(st) ? 'O' : /prepar/i.test(st) ? 'P' : /closed/i.test(st) ? 'F' : '';
          if (name && e && !zermatt.some(z => z[1] === name)) zermatt.push([area, name, e]);
        });
      }
      await zp.close();
      if (zermatt.length) {
        lifts_detail.zermatt = zermatt;
        console.log('Zermatt one by one:', zermatt.map(z => z[1] + '=' + z[2]).join(', '));
      } else {
        console.log('ZERMATT LIFTS NOT FOUND');
      }
    } catch (e) {
      console.log('ZERMATT LIFTS FAILED:', e.message);
    }
  }

  await browser.close();
  console.log('Browser closed.');

  // ============================================================
  // BUILD FINAL RESULT
  // ============================================================

  const result = {
    updated_at: new Date().toISOString(),
    temperature: temperature_global,
    zermatt_link,

    lifts_open_global,
    lifts_total_global,
    slopes_open_global,
    slopes_total_global,

    lifts_open_local,
    lifts_total_local,
    slopes_open_local,
    slopes_total_local,

    snow_depth,
    last_snowfall,
    wind_speed,
    wind_gust,
    humidity,

    avalanche_level,
    avalanche_text,
    weather_description,
    opening_hours,
    snow_points,

    forecast_today: {
      date: forecast_date,
      morning: forecast_morning,
      afternoon: forecast_afternoon
    },

    forecast_next_days,

    lifts_detail
  };

  return result;
}

// ============================================================
// SAVE TO SUPABASE
// ============================================================
async function saveToSupabase(data) {
  let { error } = await supabase
    .from('ski_status_history')
    .insert([data]);

  // lifts_detail is a newer column. Until the database has it, a reading
  // without it is far better than no reading at all.
  if (error && /lifts_detail/.test(error.message || '')) {
    console.warn('No lifts_detail column yet - saving without it');
    delete data.lifts_detail;
    ({ error } = await supabase.from('ski_status_history').insert([data]));
  }

  if (error) {
    console.error('Supabase insert error:', error);
  } else {
    console.log('Saved to Supabase successfully.');
  }

  const { error: upsertError } = await supabase
    .from('ski_status_current')
    .upsert([{ id: 1, ...data }]);

  if (upsertError) {
    console.warn('ski_status_current upsert (optional):', upsertError.message);
  }
}

// data/data.json used to be written here and committed on every run. The
// page stopped reading it when the live bar moved to Supabase, and nothing
// else ever did - it was 48 commits and 48 site rebuilds a day for a file
// with no reader. The reading goes to Supabase only.

// The alert rules live in alerts.mjs, so that they can be exercised without
// starting a scraper. See the header there.
import { detectAutoAlerts, baselineFrom } from './alerts.mjs';

// ------------------------------------------------------------
//  Reading the baseline
//
//  This read decides everything: with no previous reading the whole alert
//  block stays silent, by design. So it must come from the table that is
//  actually filled.
//
//  It used to read ski_status_current, and that was wrong for a reason
//  written three lines above the upsert that fills it: that upsert is
//  treated as OPTIONAL - saveToSupabase only warns when it fails. A table
//  the writer is allowed to give up on is the last place to look for the
//  one fact the alerts depend on, and the first real transition proved it:
//  Zermatt went CLOSED -> OPEN, ski_status_history recorded both readings,
//  and no alert was raised because the baseline came back empty.
//
//  ski_status_history gets a plain insert on every run and is checked for
//  errors. Its newest row IS the previous reading, because this runs before
//  saveToSupabase writes the new one.
// ------------------------------------------------------------
function _describeReading(r) {
  if (!r) return 'none';
  return (r.updated_at || '?')
       + ' (zermatt=' + (r.zermatt_link || '?')
       + ', lifts=' + (r.lifts_open_local != null ? r.lifts_open_local : '?')
       + ', gust=' + (r.wind_gust != null ? r.wind_gust : '?') + ')';
}

async function readPreviousReading() {
  // 1. the table every run inserts into
  try {
    // Forty-eight rows is a day of half-hourly readings. Only the newest is
    // the baseline; the rest are there so that baselineFrom can look past a
    // run of "NEXT UPDATE" to the last answer that meant something.
    const { data, error } = await supabase
      .from('ski_status_history')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(48);
    if (error) {
      console.warn('History baseline unavailable:', error.message);
    } else if (data && data.length) {
      const base = baselineFrom(data);
      if (base && base.zermatt_link !== data[0].zermatt_link) {
        console.log('Baseline zermatt carried forward: "' + data[0].zermatt_link +
                    '" -> "' + base.zermatt_link + '"');
      }
      console.log('Baseline from ski_status_history: ' + _describeReading(base));
      return base;
    } else {
      console.log('ski_status_history is empty.');
    }
  } catch (e) {
    console.warn('History baseline failed:', e.message);
  }

  // 2. the single-row table, if it happens to be there
  try {
    const { data, error } = await supabase
      .from('ski_status_current')
      .select('*')
      .eq('id', 1)
      .maybeSingle();
    if (error) {
      console.warn('Current-row baseline unavailable:', error.message);
    } else if (data) {
      console.log('Baseline from ski_status_current: ' + _describeReading(data));
      return data;
    }
  } catch (e) {
    console.warn('Current-row baseline failed:', e.message);
  }

  // Said out loud, because this is the state in which the alert block does
  // nothing at all and the log should never leave that to be guessed at.
  console.log('No previous reading - auto alerts stay quiet this run.');
  return null;
}

// ------------------------------------------------------------
// Raising them
//
// cl_auto_alert returns the new id, or null when the key is still within its
// cooldown. Both are success; only a thrown error is a problem, and even that
// is logged rather than allowed to fail the run - the data is already saved
// by this point and a missed alert is better than a missed update.
// ------------------------------------------------------------
async function raiseAutoAlerts(prev, next) {
  if (String(process.env.CL_AUTO_ALERTS || '').toLowerCase() === 'off') {
    console.log('Auto alerts: disabled by CL_AUTO_ALERTS=off.');
    return;
  }

  let found;
  try {
    found = detectAutoAlerts(prev, next);
  } catch (e) {
    console.error('Auto alert detection failed:', e.message);
    return;
  }

  if (!found.length) {
    console.log('Auto alerts: nothing changed.');
    return;
  }

  for (const a of found) {
    try {
      const args = {
        p_key:      a.key,
        p_text:     a.text,
        p_severity: a.severity,
        p_hours:    a.hours,
        p_cooldown: a.cooldown
      };
      // Both wordings in the one insert, so whatever reacts to the new row
      // (the push) already sees the English. A database that still has the
      // five-argument function answers "no such function" (PGRST202): then the
      // alert goes out as before and the English is added straight after.
      let { data, error } = await supabase.rpc('cl_auto_alert', Object.assign({ p_text_en: a.text_en || null }, args));
      let enDone = !error;
      if (error && (error.code === 'PGRST202' || /p_text_en|could not find the function/i.test(error.message || ''))) {
        ({ data, error } = await supabase.rpc('cl_auto_alert', args));
        enDone = false;
      }
      if (error) {
        console.error('Auto alert "' + a.key + '" rejected:', error.message);
      } else if (data) {
        console.log('Auto alert raised [' + a.severity + '] ' + a.key + ' -> ' + data);
        // The English wording goes onto the same row. A missing text_en
        // column (the migration not yet run) costs only the English line:
        // the alert itself is already saved.
        if (a.text_en && !enDone) {
          const up = await supabase.from('alerts').update({ text_en: a.text_en }).eq('id', data);
          if (up.error) console.error('Auto alert "' + a.key + '": English text not saved:', up.error.message);
        }
      } else {
        console.log('Auto alert "' + a.key + '" still in cooldown - not sent.');
      }
    } catch (e) {
      console.error('Auto alert "' + a.key + '" failed:', e.message);
    }
  }
}

// ============================================================
//  DID ANYBODY ACTUALLY GET IT?
//
//  On 8.11 the push pipeline was dead for three days and the site showed
//  no sign of it. Alerts appeared on the strip, green and correct, while
//  every delivery failed with a 403 nobody could see: the webhook secret
//  and the function's copy of it had drifted apart during a rotation, and
//  the only record of the failure was pg_net's own response table.
//
//  It was found because a person said "I did not get a notification". That
//  is not a monitoring strategy.
//
//  push-send stamps pushed_at BEFORE it sends, so an alert that should have
//  gone out and still has an empty pushed_at never reached the function at
//  all. Five minutes is long enough that nothing in flight is counted.
//
//  This runs last, after the data is safely written, and then makes the run
//  go red - the scraper's job is done either way, but a red Action sends an
//  email, and an email is the one channel that actually arrives.
// ============================================================
async function reportStuckPushes() {
  try {
    const { data, error } = await supabase.rpc('cl_push_stuck');
    if (error) {
      console.warn('Push health check unavailable:', error.message);
      return;
    }
    if (!data || !data.length) {
      console.log('Push health: nothing stuck.');
      return;
    }
    console.error('');
    console.error('=== PUSH IS NOT BEING DELIVERED ===');
    console.error(data.length + ' alert(s) were raised, should have been pushed,');
    console.error('and never reached push-send:');
    for (const r of data) {
      console.error('  ' + r.created_at + '  ' + r.auto_key);
    }
    console.error('');
    console.error('Look at net._http_response for the status the webhook got.');
    console.error('403 means the secret in cl_secrets and the one push-send');
    console.error('reads have come apart. 503 means the row is missing.');
    console.error('===================================');
    process.exitCode = 1;
  } catch (e) {
    console.warn('Push health check failed:', e.message);
  }
}

// ============================================================
// MAIN
//
// The order matters in one place: the previous reading is fetched first,
// because saveToSupabase overwrites it.
// ============================================================
const previous = await readPreviousReading();

const data = await scrape();
console.log('SCRAPED DATA:', JSON.stringify(data, null, 2));

await saveToSupabase(data);
await raiseAutoAlerts(previous, data);
// for the day watch in the workflow: the log says what the link reads
try { (await import('fs')).writeFileSync('zermatt.txt', String(data.zermatt_link || '')); } catch (e) {}
// ── has the Anthropic balance run out? ────────────────────────────────────
// tf-translate leaves a mark in cl_ai_usage when Anthropic refuses on
// billing. The site itself degrades quietly when that happens - the trip
// search falls back to the local parser and the apartment letter keeps its
// pre-written part - which is right for the reader and useless to Yossi.
// So this run goes red instead, and the failure mail is the alert.
//
// Yossi's Max plan includes $100 a month in API credits that were never
// claimed, so the fix is a button, not a payment. That is why the message
// says which button.
async function reportCreditOut() {
  const since = new Date(Date.now() - 3 * 86400000).toISOString();
  const { data, error } = await supabase
    .from('cl_ai_usage')
    .select('bucket, n, updated_at')
    .like('bucket', 'credit-out:%')
    .gte('updated_at', since)
    .order('updated_at', { ascending: false });

  if (error) { console.error('credit check failed:', error.message); return; }
  if (!data || !data.length) return;

  const total = data.reduce((a, r) => a + (r.n || 0), 0);
  console.error('');
  console.error('=== THE ANTHROPIC BALANCE HAS RUN OUT ===');
  console.error('  ' + total + ' refusals since ' + since.slice(0, 10) +
                ', last at ' + String(data[0].updated_at).slice(0, 16));
  console.error('  The free-text trip search is running on the local parser,');
  console.error('  and the apartment letter cannot translate a free sentence.');
  console.error('  Claim the $100/month API credits: Console -> Billing -> Get started.');
  console.error('');
  process.exitCode = 1;
}

await reportStuckPushes();
await reportCreditOut();
