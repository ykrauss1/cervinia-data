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
//  Calls: two boxes x two languages = 4 per reading. At one reading every
//  five minutes through the day that is well inside the free 2,500 a day.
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

const FIELDS = '{incidents{type,properties{id,iconCategory,magnitudeOfDelay,events{description,code,iconCategory},' +
               'startTime,endTime,from,to,length,delay,roadNumbers}}}';

async function incidents(key, bbox, lang) {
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
  const nums = (p.roadNumbers || []).join(' ');
  if (nums && box.road.test(nums)) return true;
  // no road number: the valley road is named by the places it joins
  if (box.places && !nums && box.places.test((p.from || '') + ' ' + (p.to || ''))) return true;
  return false;
}

// One road's state: closed if any closure, else "issue" if anything at all.
function summarise(he, en, box) {
  const enById = {};
  en.forEach(p => { enById[p.id] = p; });
  const items = he.filter(p => onRoad(p, box)).map(p => {
    const e = enById[p.id] || {};
    const d = ev => (ev.events || []).map(x => x.description).filter(Boolean).join(', ');
    return {
      cat: p.iconCategory, mag: p.magnitudeOfDelay,
      he: d(p), en: d(e) || d(p),
      from: p.from || '', to: p.to || '',
      road: (p.roadNumbers || []).join(', '),
      delay: p.delay || 0, len: Math.round(p.length || 0),
      start: p.startTime || null, end: p.endTime || null
    };
  });
  // closures first, then by how big the delay is
  items.sort((a, b) => (b.cat === 8) - (a.cat === 8) || (b.mag || 0) - (a.mag || 0) || b.delay - a.delay);
  const state = items.some(i => i.cat === 8) ? 'closed' : items.length ? 'issue' : 'open';
  return { state, items: items.slice(0, 6) };
}

export async function readRoads(key) {
  if (!key) return null;
  const out = { at: new Date().toISOString(), src: 'TomTom' };
  for (const [name, box] of Object.entries(BOXES)) {
    try {
      const [he, en] = await Promise.all([incidents(key, box.bbox, 'he-IL'), incidents(key, box.bbox, 'en-GB')]);
      out[name] = summarise(he, en, box);
      console.log('Roads ' + name + ': ' + out[name].state + ' (' + out[name].items.length + ' on the road, '
        + he.length + ' in the box; roads seen: '
        + [...new Set(he.flatMap(p => p.roadNumbers || []))].slice(0, 12).join(' ') + ')');
    } catch (e) {
      console.warn('Roads ' + name + ' unavailable:', e.message);
      out[name] = null;
    }
  }
  return out;
}

export { onRoad, summarise, BOXES };
