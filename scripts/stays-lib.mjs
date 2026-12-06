// Reading the lodging cards' prices with a headless browser: a place's own
// Booking page (the rooms that sleep the party, cheapest first) and an
// Airbnb room's booking box. Used by stays-update.mjs (stays.yml).
export const wait = ms => new Promise(r => setTimeout(r, ms));
export async function booking(page, p, who, CI, CO) {
  const kids = who === 'family' ? '&group_children=2&age=8&age=10' : '&group_children=0';
  const need = who === 'family' ? 4 : 2;
  const u = `https://www.booking.com/hotel/${p.slug}.en-gb.html?checkin=${CI}&checkout=${CO}&group_adults=2${kids}&no_rooms=1&selected_currency=EUR&lang=en-gb`;
  let r = null;
  // some pages move once more after loading (3 Chalets did): read again
  for (let a = 0; a < 3 && !r; a++) {
    try {
      await page.goto(u, { waitUntil: 'networkidle2', timeout: 60000 });
      for (let i = 0; i < 15; i++) {
        if (await page.$('#hprt-table tbody tr, #no_availability_msg, .bui-alert--error')) break;
        await wait(1000);
      }
      await wait(1500);
      r = await page.evaluate(() => {
        // each room row: its price for the stay and how many it sleeps -
        // "Max. people: 2", or adults and children counted apart
        const rows = [...document.querySelectorAll('#hprt-table tbody tr')].map(tr => {
          const t = tr.innerText.replace(/\s+/g, ' ');
          const pe = t.match(/(?:max(?:imum)?\.?\s*(?:number of\s*)?(?:people|persons|guests))\D{0,4}(\d+)/i);
          const ad = t.match(/adults?\D{0,4}(\d+)/i), ch = t.match(/child(?:ren)?\D{0,4}(\d+)/i);
          const pr = tr.querySelector('.prco-valign-middle-helper, .bui-price-display__value');
          return { cap: pe ? +pe[1] : (ad ? +ad[1] : 0) + (ch ? +ch[1] : 0),
                   price: pr ? +(pr.textContent.match(/[\d,.]+/) || ['0'])[0].replace(/,/g, '') : 0 };
        }).filter(x => x.price);
        const t = document.body.innerText.replace(/\s+/g, ' ');
        return { rows, title: document.title, none: (t.match(/[^.]*(no availability|not available|sold out|unavailable)[^.]*/i) || [''])[0].slice(0, 120) };
      });
    } catch (e) { if (a === 2) throw e; await wait(4000); }
  }
  const fit = r.rows.filter(x => x.cap >= need);
  if (fit.length) { const low = Math.round(Math.min(...fit.map(x => x.price))); return { price: low, note: fit.length + '/' + r.rows.length + ' rooms sleep ' + need + ', cheapest ' + low + ' €' }; }
  // a family in a place with no room for four: two rooms for two
  const two = r.rows.filter(x => x.cap >= 2);
  if (who === 'family' && two.length) { const low = Math.round(Math.min(...two.map(x => x.price))) * 2; return { price: low, note: 'no room sleeps 4: 2 rooms × ' + low / 2 + ' €' }; }
  return { price: 0, note: 'no price · ' + (r.rows.length ? r.rows.map(x => x.cap + '@' + x.price).join(' ') : (r.none || r.title.slice(0, 80))) };
}
export async function airbnb(page, p, who, CI, CO) {
  const kids = who === 'family' ? '&children=2' : '';
  await page.goto(`https://www.airbnb.com/rooms/${p.room}?check_in=${CI}&check_out=${CO}&adults=2${kids}&currency=EUR&locale=en`, { waitUntil: 'networkidle2', timeout: 90000 });
  // the booking box is drawn late, and later still on a slow runner
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(() => /€\s?[\d,]+\s*(total|for \d+ nights)|Total[^€]{0,30}€/i.test(document.body.innerText.replace(/[\u2066-\u2069\u200f\u00a0]/g, ' ').replace(/\s+/g, ' ')))) break;
    if (i === 10) await page.evaluate(() => window.scrollBy(0, 600));
    await wait(1000);
  }
  const t = await page.evaluate(() => document.body.innerText.replace(/[\u2066-\u2069\u200f\u00a0]/g, ' ').replace(/\s+/g, ' '));
  const m = t.match(/€\s?([\d,]+)\s*(?:total|for 5 nights)/i) || t.match(/Total(?: before taxes)?[^€]{0,30}€\s?([\d,]+)/i);
  if (m) return { price: +m[1].replace(/,/g, ''), note: m[0] };
  const box = await page.evaluate(() => ((document.querySelector('[data-section-id="BOOK_IT_SIDEBAR"]') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 200));
  return { price: 0, note: 'no total · ' + t.length + ' chars · box: ' + (box || 'none') };
}

// ---- picking the places (6.12) ---------------------------------------------
// One Booking search of an area for the sample stay and party, score 8+ and
// sorted by score: each card's name, slug, score, reviews, the price for the
// stay, whether it is a flat or a hotel room, and its distance from the
// centre.
export async function bookingSearch(page, area, who, CI, CO) {
  const kids = who === 'family' ? '&group_children=2&age=8&age=10' : '&group_children=0';
  const u = 'https://www.booking.com/searchresults.en-gb.html?ss=' + encodeURIComponent(area)
    + `&checkin=${CI}&checkout=${CO}&group_adults=2${kids}&no_rooms=1&selected_currency=EUR&lang=en-gb`
    + '&nflt=' + encodeURIComponent('review_score=80') + '&order=bayesian_review_score';
  for (let a = 0; a < 3; a++) {
    try {
      await page.goto(u, { waitUntil: 'networkidle2', timeout: 60000 });
      for (let i = 0; i < 15; i++) { if (await page.$('[data-testid="property-card"]')) break; await wait(1000); }
      await wait(1500);
      return await page.evaluate(() => [...document.querySelectorAll('[data-testid="property-card"]')].map(c => {
        const txt = s => ((c.querySelector(s) || {}).innerText || '').replace(/\s+/g, ' ').trim();
        const a = c.querySelector('a[data-testid="title-link"]');
        const href = (a && a.getAttribute('href')) || '';
        const slug = (href.match(/\/hotel\/([a-z]{2}\/[^.?/]+)/) || [])[1] || '';
        const sc = txt('[data-testid="review-score"]');
        const score = +((sc.match(/(\d{1,2}(?:\.\d)?)/) || [])[1] || 0);
        const reviews = +((sc.match(/([\d,]+)\s+reviews?/i) || [])[1] || '0').replace(/,/g, '');
        const pr = txt('[data-testid="price-and-discounted-price"]');
        const price = +((pr.match(/[\d,]+(?:\.\d+)?(?!.*\d)/) || ['0'])[0]).replace(/,/g, '');
        const unit = txt('[data-testid="recommended-units"]');
        const dist = txt('[data-testid="distance"]');
        // what the price is for: on GitHub's runner Booking shows one night
        // where a browser at home shows the whole stay
        const forTxt = txt('[data-testid="price-for-x-nights"]');
        const nights = +((forTxt.match(/(\d+)\s*nights?/i) || [])[1] || 1);
        return { name: txt('[data-testid="title"]'), slug, score, reviews, price: Math.round(price), nights, night: Math.round(price / nights), forTxt, unit, dist,
                 apt: /apartment|chalet|studio|flat|villa|holiday home|entire/i.test(unit) };
      }).filter(x => x.slug && x.price));
    } catch (e) { if (a === 2) throw e; await wait(4000); }
  }
  return [];
}
// a place's position, from its own page
export async function bookingLatLng(page, slug) {
  try {
    await page.goto(`https://www.booking.com/hotel/${slug}.en-gb.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await wait(2500);
    const s = await page.evaluate(() => (document.querySelector('[data-atlas-latlng]') || {}).getAttribute?.('data-atlas-latlng') || '');
    const m = s.match(/(-?\d+\.\d+),(-?\d+\.\d+)/);
    return m ? [+(+m[1]).toFixed(5), +(+m[2]).toFixed(5)] : null;
  } catch (e) { return null; }
}
// One Airbnb search of the village for the sample stay and party (a family
// gets two bedrooms at least): each card's room id, name, score (of 5),
// reviews and the price for the stay. Airbnb lists whole homes only.
export async function airbnbSearch(page, who, CI, CO) {
  const kids = who === 'family' ? '&children=2&min_bedrooms=2' : '';
  const u = `https://www.airbnb.com/s/Breuil-Cervinia/homes?checkin=${CI}&checkout=${CO}&adults=2${kids}&currency=EUR&locale=en`;
  for (let a = 0; a < 3; a++) {
    try {
      await page.goto(u, { waitUntil: 'networkidle2', timeout: 90000 });
      for (let i = 0; i < 20; i++) { if (await page.$('[data-testid="card-container"]')) break; await wait(1000); }
      await wait(2000);
      if (!(await page.$('[data-testid="card-container"]'))) console.log('airbnb: no cards ·', await page.evaluate(() => document.title + ' · ' + document.querySelectorAll('a[href*="/rooms/"]').length + ' room links · ' + document.body.innerText.replace(/\s+/g, ' ').slice(0, 200)));
      const cards = await page.evaluate(() => [...document.querySelectorAll('[data-testid="card-container"]')].map(c => {
        const txt = s => ((c.querySelector(s) || {}).innerText || '').replace(/[⁦-⁩‏ ]/g, ' ').replace(/\s+/g, ' ').trim();
        const all = c.innerText.replace(/[⁦-⁩‏ ]/g, ' ').replace(/\s+/g, ' ');
        const ra = c.querySelector('a[href*="/rooms/"]');
        const room = (((ra && ra.getAttribute('href')) || '').match(/rooms\/(\d+)/) || [])[1] || '';
        const r = all.match(/(\d\.\d{1,2}) out of 5 average rating,\s*([\d,]+) reviews?/i);
        const pr = txt('[data-testid="price-availability-row"]').match(/€\s?([\d,]+)\s*(?:total|for \d+ nights?)/i);
        return { room, name: txt('[data-testid="listing-card-name"]'), title: txt('[data-testid="listing-card-title"]'),
                 score5: r ? +r[1] : 0, reviews: r ? +r[2].replace(/,/g, '') : 0, price: pr ? +pr[1].replace(/,/g, '') : 0 };
      }));
      const ok = cards.filter(x => x.room && x.price);
      if (!ok.length && cards.length) console.log('airbnb: cards unread ·', JSON.stringify(cards[0]).slice(0, 300), '·', await page.evaluate(() => (document.querySelector('[data-testid="card-container"]') || {}).innerText.replace(/\s+/g, ' ').slice(0, 300)));
      return ok;
    } catch (e) { if (a === 2) throw e; await wait(5000); }
  }
  return [];
}

// the cheapest room on a place's own page for the stay, whoever it sleeps -
// only to tell what the search cards' prices are for
export async function bookingMin(page, slug, who, CI, CO) {
  const kids = who === 'family' ? '&group_children=2&age=8&age=10' : '&group_children=0';
  try {
    await page.goto(`https://www.booking.com/hotel/${slug}.en-gb.html?checkin=${CI}&checkout=${CO}&group_adults=2${kids}&no_rooms=1&selected_currency=EUR&lang=en-gb`, { waitUntil: 'networkidle2', timeout: 60000 });
    for (let i = 0; i < 15; i++) { if (await page.$('#hprt-table tbody tr')) break; await wait(1000); }
    await wait(1500);
    const p = await page.evaluate(() => [...document.querySelectorAll('#hprt-table .prco-valign-middle-helper, #hprt-table .bui-price-display__value')]
      .map(e => +(e.textContent.match(/[\d,.]+/) || ['0'])[0].replace(/,/g, '')).filter(Boolean));
    return p.length ? Math.round(Math.min(...p)) : 0;
  } catch (e) { return 0; }
}
