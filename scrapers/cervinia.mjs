/* The Cervinia reader (Yossi, 29.11.2026)
 *
 * Reads the resort's own site - cervinia.it - in a headless browser, and
 * returns one reading: lifts and runs open, the Zermatt link, snow, weather,
 * the forecast, opening hours. Everything that knows how cervinia.it is built
 * lives here; scrape.js around it is the same for every resort - it compares
 * with the last reading, saves, raises the alerts.
 *
 * A second resort is a second file like this one, exporting scrape(), chosen
 * by RESORT=<id> in the workflow. Moved verbatim from scrape.js.
 */
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteerExtra.use(StealthPlugin());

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
      // today's hours of each lift, as the page prints them under SKI LIFTS
      // ("Breuil-Plan Maison / 08:30 - 4:50"), keyed by the feed's own name
      try {
        const text = await page.evaluate(() => document.body.innerText || '');
        const hours = liftHours(text, lifts_detail.lifts);
        if (Object.keys(hours).length) { lifts_detail.hours = hours; console.log('Lift hours:', JSON.stringify(hours)); }
        else console.log('LIFT HOURS NOT FOUND');
      } catch (e) { console.log('Lift hours error:', e.message); }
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
      const zermatt = [], zRuns = [], zHours = {};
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
        // each lift's hours today, "08:30 - 16:50" beside its name (15.12):
        // the last ride up on every Swiss lift, as the operator sets it that day
        const hrs = await zp.evaluate(() => [...document.querySelectorAll('.facilities-collapse-item')]
          .filter(it => it.getClientRects().length && it.querySelector('.facilities-collapse-item__name'))
          .map(it => [it.querySelector('.facilities-collapse-item__name').innerText.trim(),
                      (it.innerText.match(/(\d\d:\d\d)\s*-\s*(\d\d:\d\d)/) || []).slice(1, 3).join('-')]));
        hrs.forEach(([name, h]) => { if (name && /^\d\d:\d\d-\d\d:\d\d$/.test(h)) zHours[name] = h; });
        // the runs of the same tab (15.12, Yossi: "Zermatt is part of the
        // area and on our map"): number, name, state and grade, one per row
        const runs = await zp.evaluate(() => [...document.querySelectorAll('.facilities-pist-item')]
          .filter(it => it.getClientRects().length)
          .map(it => {
            const sp = it.querySelectorAll(':scope > span'), ic = (it.querySelector('.icon') || {}).className || '';
            return [((sp[0] || {}).textContent || '').trim(), ((sp[1] || {}).textContent || '').trim(),
                    ((it.querySelector('.facilities-collapse-item__text') || {}).textContent || '').trim(),
                    /danger/.test(ic) ? 'R' : /primary|info|blue/.test(ic) ? 'B' : /dark|black/.test(ic) ? 'N' : ''];
          }));
        runs.forEach(([num, name, st, lv]) => {
          const e = /^open/i.test(st) ? 'O' : /prepar/i.test(st) ? 'P' : /closed/i.test(st) ? 'F' : '';
          const nm = (num + ' ' + name).trim();
          if (nm && e && !zRuns.some(z => z[1] === nm)) zRuns.push([area, nm, e, lv]);
        });
      }
      await zp.close();
      if (zRuns.length) { lifts_detail.zermatt_pistes = zRuns; console.log('Zermatt runs:', zRuns.length); }
      if (Object.keys(zHours).length) lifts_detail.zermatt_hours = zHours;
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

// The page lists the lifts of the shown area (Breuil-Cervinia) with their
// hours, in the feed's order, under "SKI LIFTS" and before "SLOPES". The
// afternoon is written on a 12-hour clock ("4:50" is 16:50). The same name
// can come twice (the Breuil-Plan Maison cable car and gondola): the n-th
// time a name appears is the n-th lift of that name in the feed, whose names
// carry the kind ("FU ...", "TC ...").
export function liftHours(text, lifts) {
  const lines = String(text || '').split(/\n/).map(l => l.trim()).filter(Boolean);
  const a = lines.findIndex(l => /^ski lifts$/i.test(l)), b = lines.findIndex((l, i) => i > a && /^slopes$/i.test(l));
  if (a < 0) return {};
  const part = lines.slice(a + 1, b > a ? b : undefined);
  const T = /^(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)/;
  const two = n => String(n).padStart(2, '0');
  const bare = n => String(n || '').toLowerCase().replace(/^(fu|tc|ts|tsd|tph|sk|tr|tk)\s+/, '').trim();
  const pool = (lifts || []).filter(l => /cervinia/i.test(l[0])), used = new Set(), out = {};
  for (let i = 0; i + 1 < part.length; i++) {
    const m = part[i + 1].match(T);
    if (!m || T.test(part[i])) continue;
    let h1 = +m[1], h2 = +m[3];
    if (h1 < 7) h1 += 12;
    if (h2 < 8) h2 += 12;
    const k = pool.findIndex((l, j) => !used.has(j) && bare(l[1]) === part[i].toLowerCase());
    if (k < 0) continue;
    used.add(k);
    out[pool[k][1]] = two(h1) + ':' + m[2] + '-' + two(h2) + ':' + m[4];
  }
  return out;
}

export { scrape };
