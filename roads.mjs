// ============================================================
//  THE ROADS TO CERVINIA (2.12)
//
//  Yossi asked for the real state of the road for people driving to and
//  from the resort. The region's own traffic site (infomobilita.regione.
//  vda.it) has no open feed, and on 2.12 it answered "temporarily
//  unavailable". TomTom's Traffic Incidents service does: closures, road
//  works, accidents and queues inside a box on the map, updated every
//  minute, in Hebrew too (he-IL).
//
//  Two boxes:
//    - the valley road, SR46, Châtillon - Valtournenche - Breuil-Cervinia
//    - the A5 motorway, Turin - Ivrea - Châtillon - Aosta
//  Within each box only the incidents on that road are kept: the box also
//  holds village streets and other roads that no one driving to the resort
//  crosses.
//
//  Calls (23.12.2026): TomTom's free tier is now MONTHLY, not daily - Traffic
//  Incident Details 2,500 a month, Routing 20,000 a month (Yossi's dashboard).
//  The old budget (2,500 a day) used December's incidents up by the 14th and
//  the road board went dark. Now: Hebrew only (the English line is made here
//  from the incident's category), two boxes = 2 calls a reading, every 30 min
//  05:00-22:00 Italian time and every 3 hours at night: about 2,300 a month.
//
//  The key is TOMTOM_KEY in the repository's secrets. Without it this does
//  nothing, and the site keeps its link to the region's traffic page.
// ============================================================

const BOXES = {
  // minLon,minLat,maxLon,maxLat
  sr46: { bbox: '7.585,45.735,7.680,45.950', road: /\bS\.?R\.?\s?46\b|\bSR46\b|\b46\b/i,
          places: /Valtournenche|Cervinia|Breuil|Antey|Ch[aâ]tillon|Maen|Paquier|Buisson/i },
  a5:   { bbox: '7.300,45.050,7.950,45.800', road: /\bA\s?5\b|\bE25\b/i, places: null }
};

// conditions on the road rather than traffic: fog, dangerous conditions, rain,
// ice, wind, flooding
const COND = { 2: 1, 3: 1, 4: 1, 5: 1, 10: 1, 11: 1 };

const FIELDS = '{incidents{type,properties{id,iconCategory,magnitudeOfDelay,events{description,code,iconCategory},' +
               'startTime,endTime,from,to,length,delay,roadNumbers}}}';

async function incidents(key, bbox, lang) {
  await _pace();
  const url = 'https://api.tomtom.com/traffic/services/5/incidentDetails'
    + '?key=' + encodeURIComponent(key)
    + '&bbox=' + bbox
    + '&fields=' + encodeURIComponent(FIELDS)
    + '&language=' + lang
    + '&timeValidityFilter=present';
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    return (j.incidents || []).map(x => x.properties || {});
  } finally { clearTimeout(t); }
}

// Is this incident on the road the box is for?
function onRoad(p, box) {
  // snow, ice, fog, wind, flooding in the valley: kept on any road there -
  // the town's own streets and the bends below it are where they matter
  // most (Yossi, 2.12), and those have no road number
  if (box.places && COND[p.iconCategory]) return true;
  const nums = (p.roadNumbers || []).join(' ');
  if (nums && box.road.test(nums)) return true;
  // no road number: the valley road is named by the places it joins
  if (box.places && !nums && box.places.test((p.from || '') + ' ' + (p.to || ''))) return true;
  return false;
}

// One road's state: closed if any closure, else "issue" if anything at all.
// TomTom's incident categories in English (the call is in Hebrew only, 23.12)
const CAT_EN = { 1: 'Accident', 2: 'Fog', 3: 'Dangerous conditions', 4: 'Rain', 5: 'Ice', 6: 'Queue', 7: 'Lane closed',
  8: 'Road closed', 9: 'Road works', 10: 'Wind', 11: 'Flooding', 14: 'Broken-down vehicle' };
function summarise(he, en, box) {
  const enById = {};
  en.forEach(p => { enById[p.id] = p; });
  const items = he.filter(p => onRoad(p, box)).map(p => {
    const e = enById[p.id] || {};
    const d = ev => (ev.events || []).map(x => x.description).filter(Boolean).join(', ');
    return {
      cat: p.iconCategory, mag: p.magnitudeOfDelay,
      he: d(p), en: d(e) || CAT_EN[p.iconCategory] || 'Traffic incident',
      from: p.from || '', to: p.to || '',
      road: (p.roadNumbers || []).join(', '),
      delay: p.delay || 0, len: Math.round(p.length || 0),
      start: p.startTime || null, end: p.endTime || null
    };
  });
  // closures first, then by how big the delay is
  items.sort((a, b) => (b.cat === 8) - (a.cat === 8) || (b.mag || 0) - (a.mag || 0) || b.delay - a.delay);
  const state = items.some(i => i.cat === 8) ? 'closed' : items.length ? 'issue' : 'open';
  return { state, cond: items.some(i => COND[i.cat]), items: items.slice(0, 6) };
}

// ── traffic flow at four points of the valley road (23.12, Yossi) ──
// TomTom's Traffic Flow Segment Data (its own monthly quota, 20,000): for a point, the speed now, the speed when the
// road is free, and whether the road is closed there. A second view of SR46 that does not depend on the incidents
// quota. The point is snapped to the nearest road at zoom 10, where only main roads count; a snap onto the motorway
// (FRC0) or onto a minor road (FRC5+) is not the valley road and is dropped. 4 calls a reading, same rhythm.
const FLOW_PTS = {
  antey: [45.8065, 7.5982], buisson: [45.8314, 7.5999], valtournenche: [45.8788, 7.6258], avouil: [45.9277, 7.6205]
};
async function flowAt(key, pt) {
  await _pace();
  const url = 'https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?unit=KMPH&key='
    + encodeURIComponent(key) + '&point=' + pt[0] + ',' + pt[1];
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = ((await r.json()) || {}).flowSegmentData || {};
    if (!/^FRC[1-4]$/.test(f.frc || '')) return null;
    return { cur: Math.round(f.currentSpeed || 0), free: Math.round(f.freeFlowSpeed || 0),
             closed: !!f.roadClosure, conf: Math.round((f.confidence || 0) * 100) / 100 };
  } finally { clearTimeout(t); }
}
async function readFlow(key) {
  const out = {};
  for (const [name, pt] of Object.entries(FLOW_PTS)) {
    try { const f = await flowAt(key, pt); if (f) out[name] = f; }
    catch (e) { console.warn('Flow ' + name + ':', e.message); if (/HTTP 4(03|29)/.test(e.message)) return { refused: true }; }
  }
  return out;
}

// ── drive times (2.12) ──
// Each airport to the village and back: now, with the traffic there is, and
// for the next twelve hours in two-hour steps by TomTom's typical traffic for
// that day and hour - which hour is heavier and which lighter.
const VILLAGE = [45.9356, 7.6303];
const AIRPORTS = {
  MXP: [45.6301, 8.7255], LIN: [45.4520, 9.2767], BGY: [45.6739, 9.7042], TRN: [45.2008, 7.6496]
};
// One call at a time, a quarter of a second apart: the free plan answers 429
// (too many requests per second) to calls fired together (2.12, first run).
let _last = 0;
async function _pace() {
  const wait = _last + 250 - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  _last = Date.now();
}
async function route(key, a, b, departAt) {
  await _pace();
  const url = 'https://api.tomtom.com/routing/1/calculateRoute/' + a.join(',') + ':' + b.join(',') + '/json'
    + '?key=' + encodeURIComponent(key) + '&traffic=true&travelMode=car&routeType=fastest'
    + '&departAt=' + encodeURIComponent(departAt || 'now');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const s = ((await r.json()).routes || [])[0]?.summary || {};
    return { min: Math.round((s.travelTimeInSeconds || 0) / 60), late: Math.round((s.trafficDelayInSeconds || 0) / 60),
             km: Math.round((s.lengthInMeters || 0) / 1000) };
  } finally { clearTimeout(t); }
}
async function driveNow(key) {
  const out = {};
  for (const [ap, ll] of Object.entries(AIRPORTS)) {
    try {
      const to = await route(key, ll, VILLAGE), back = await route(key, VILLAGE, ll);
      out[ap] = { to, back };
    } catch (e) { console.warn('Drive ' + ap + ' unavailable:', e.message); }
  }
  return out;
}
async function driveAhead(key) {
  // the next twelve hours, two-hour steps, on the hour
  const slots = [];
  const t0 = new Date(); t0.setUTCMinutes(0, 0, 0);
  for (let h = 2; h <= 12; h += 2) slots.push(new Date(t0.getTime() + h * 3600000).toISOString().replace(/\.\d+Z$/, 'Z'));
  const out = { slots };
  for (const [ap, ll] of Object.entries(AIRPORTS)) {
    try {
      const to = [], back = [];
      for (const at of slots) {
        const a = await route(key, ll, VILLAGE, at), b = await route(key, VILLAGE, ll, at);
        to.push(a.min); back.push(b.min);
      }
      out[ap] = { to, back };
    } catch (e) { console.warn('Drive ahead ' + ap + ' unavailable:', e.message); }
  }
  return out;
}

// Real drive times from the villages where people stay (3.12): to the cable
// car car park in Cervinia, and for the villages down the valley also to the
// Valtournenche gondola. Read once a day, by TomTom's typical traffic for the
// next weekday morning at 08:30 and the next Saturday at 08:30 (Rome time),
// with the time on an empty road beside them. 34 calls a day.
const LODGE = {
  giomein: [45.9370, 7.6363], cieloalto: [45.9296, 7.6311],
  // Avouil: a hamlet below the village, about 3 minutes by car, no skiing
  // back to it (Yossi, 7.12 - 3 Chalets is there, not in Cervinia)
  avouil: [45.9277, 7.6205],
  valtournenche: [45.8788, 7.6258], maen: [45.8687, 7.6160], pessey: [45.8881, 7.6339],
  buisson: [45.8314, 7.5999], antey: [45.8065, 7.5982],
  lamagdeleine: [45.8141, 7.6219], torgnon: [45.8240, 7.5657],
  chatillon: [45.7509, 7.6167]
};
const VT_GONDOLA = [45.8786, 7.6240];
const DOWN_VALLEY = ['maen', 'pessey', 'buisson', 'antey', 'lamagdeleine', 'torgnon', 'chatillon'];
// the next given weekday (0 Sunday .. 6 Saturday; -1 the next Monday to
// Friday) at hh:mm in Rome, as an ISO time in UTC
function nextRome(dow, hh, mm) {
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const W = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  for (let d = 1; d <= 8; d++) {
    const base = new Date(Date.now() + d * 86400000);
    const p = Object.fromEntries(fmt.formatToParts(base).map(x => [x.type, x.value]));
    const wd = W[p.weekday];
    if (dow === -1 ? (wd >= 1 && wd <= 5) : wd === dow) {
      // Rome's offset on that day from the clock reading it gives
      const off = (+p.hour * 60 + +p.minute) - (base.getUTCHours() * 60 + base.getUTCMinutes());
      const offMin = ((off % 1440) + 1440 + 720) % 1440 - 720;
      const t = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hh, mm) - offMin * 60000);
      return t.toISOString().replace(/\.\d+Z$/, 'Z');
    }
  }
}
async function routeFull(key, a, b, departAt) {
  await _pace();
  const url = 'https://api.tomtom.com/routing/1/calculateRoute/' + a.join(',') + ':' + b.join(',') + '/json'
    + '?key=' + encodeURIComponent(key) + '&traffic=true&travelMode=car&routeType=fastest&computeTravelTimeFor=all'
    + '&departAt=' + encodeURIComponent(departAt);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const s = ((await r.json()).routes || [])[0]?.summary || {};
    return { min: Math.round((s.travelTimeInSeconds || 0) / 60),
             free: Math.round((s.noTrafficTravelTimeInSeconds || s.travelTimeInSeconds || 0) / 60),
             km: Math.round((s.lengthInMeters || 0) / 100) / 10 };
  } finally { clearTimeout(t); }
}
async function lodgeTimes(key) {
  // a weekday morning only - the site keeps Shabbat and says nothing of
  // driving on it (Yossi, 7.12)
  const wk = nextRome(-1, 8, 30);
  const out = { wk };
  for (const [k, ll] of Object.entries(LODGE)) {
    try {
      const o = { cervinia: { wk: await routeFull(key, ll, VILLAGE, wk) } };
      if (DOWN_VALLEY.includes(k)) o.gondola = { wk: await routeFull(key, ll, VT_GONDOLA, wk) };
      out[k] = o;
    } catch (e) { console.warn('Lodge ' + k + ' unavailable:', e.message); }
  }
  return out;
}

// What a reading reuses from the one before (a reading runs every few minutes), to stay inside the MONTHLY free
// tier (23.12.2026): incidents 2 calls every 30 min by day / 3 h by night (~2,300 of 2,500); drive times now
// 8 calls on the same rhythm (~9,200), the twelve hours ahead 48 calls every 6 h by day (~4,500), the villages
// 11 once a day (~340): ~14,000 of the 20,000 Routing calls. After a refusal (quota spent), wait an hour.
const _romeHour = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
const _day = () => { const h = _romeHour(); return h >= 5 && h < 22; };
const EVERY = {
  get inc() { return _day() ? 29 : 179; },
  get now() { return _day() ? 29 : 179; },
  get ahead() { return _day() ? 359 : 1e9; },
  lodge: 1439, fail: 59
};
const fresh = (at, min) => at && (Date.now() - Date.parse(at)) / 60000 < min;

export async function readRoads(key, prev) {
  if (!key) return null;
  const p = prev || {};
  const out = { at: new Date().toISOString(), src: 'TomTom' };
  if (fresh(p.failAt, EVERY.fail)) {
    out.at = p.at; out.sr46 = p.sr46; out.a5 = p.a5; out.failAt = p.failAt;
    console.log('Roads: refused at ' + p.failAt + ', waiting an hour');
  } else if (fresh(p.at, EVERY.inc) && (p.sr46 || p.a5)) {
    out.at = p.at; out.sr46 = p.sr46; out.a5 = p.a5;
    console.log('Roads: incidents from ' + p.at + ' kept');
  } else {
    for (const [name, box] of Object.entries(BOXES)) {
      try {
        const he = await incidents(key, box.bbox, 'he-IL'), en = [];
        out[name] = summarise(he, en, box);
        console.log('Roads ' + name + ': ' + out[name].state + ' (' + out[name].items.length + ' on the road, '
          + he.length + ' in the box; roads seen: '
          + [...new Set(he.flatMap(p => p.roadNumbers || []))].slice(0, 12).join(' ') + ')');
      } catch (e) {
        console.warn('Roads ' + name + ' unavailable:', e.message);
        out[name] = null;
        if (/HTTP 4(03|29)/.test(e.message)) { out.failAt = new Date().toISOString(); if (p.sr46 || p.a5) { out.at = p.at; out.sr46 = p.sr46; out.a5 = p.a5; } break; }
      }
    }
  }
  // the flow at the four points (its own quota); after a refusal, wait an hour
  if (fresh(p.flowFail, EVERY.fail) || (fresh(p.flowAt, EVERY.inc) && p.flow)) {
    out.flow = p.flow; out.flowAt = p.flowAt; if (p.flowFail) out.flowFail = p.flowFail;
  } else {
    const f = await readFlow(key);
    if (f.refused) { out.flow = p.flow; out.flowAt = p.flowAt; out.flowFail = new Date().toISOString(); }
    else { out.flow = f; out.flowAt = new Date().toISOString(); console.log('Flow: ' + JSON.stringify(f)); }
  }
  // kept only when it has all four airports: a run cut short by the
  // service (429) is not kept for its interval
  const full = x => x && Object.keys(AIRPORTS).every(k => x[k]);
  if (fresh(p.driveAt, EVERY.now) && full(p.drive)) { out.drive = p.drive; out.driveAt = p.driveAt; }
  else { out.drive = await driveNow(key); out.driveAt = new Date().toISOString(); console.log('Drive now: ' + JSON.stringify(out.drive)); }
  if (fresh(p.aheadAt, EVERY.ahead) && full(p.ahead)) { out.ahead = p.ahead; out.aheadAt = p.aheadAt; }
  else { out.ahead = await driveAhead(key); out.aheadAt = new Date().toISOString(); console.log('Drive ahead: ' + JSON.stringify(out.ahead)); }
  const allLodge = x => x && Object.keys(LODGE).every(k => x[k]);
  if (fresh(p.lodgeAt, EVERY.lodge) && allLodge(p.lodge)) { out.lodge = p.lodge; out.lodgeAt = p.lodgeAt; }
  else { out.lodge = await lodgeTimes(key); out.lodgeAt = new Date().toISOString(); console.log('Lodge: ' + JSON.stringify(out.lodge)); }
  return out;
}

export { onRoad, summarise, BOXES, AIRPORTS, LODGE, nextRome, FLOW_PTS };
