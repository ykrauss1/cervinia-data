import { createClient } from '@supabase/supabase-js';

// ----------- THE RESORT -----------
// How a resort's own site is read lives in scrapers/<resort>.mjs (Yossi,
// 29.11): this file - compare, save, raise the alerts - is the same for all.
const RESORT_ID = process.env.RESORT || 'cervinia';
if (!/^[a-z0-9-]+$/.test(RESORT_ID)) throw new Error('RESORT must be a plain name: ' + RESORT_ID);
const { scrape } = await import('./scrapers/' + RESORT_ID + '.mjs');

// ----------- SUPABASE CONFIG -----------
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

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
// the roads to the resort (2.12), in the same JSON column as the lifts: no
// new column, and the page already reads it
if (process.env.TOMTOM_KEY && data.lifts_detail) {
  try {
    const { readRoads } = await import('./roads.mjs');
    const prevRoads = previous && previous.lifts_detail && previous.lifts_detail.roads;
    data.lifts_detail.roads = await readRoads(process.env.TOMTOM_KEY, prevRoads);
  } catch (e) { console.warn('Roads not read:', e.message); }
}
// Mount Hermon (13.12): what is open there, from the resort's own page, in
// the same JSON column - the page already reads it, no new column
if (data.lifts_detail) {
  try {
    const { readHermon } = await import('./hermon.mjs');
    const h = await readHermon();
    if (h) data.lifts_detail.hermon = h;
    else if (previous && previous.lifts_detail && previous.lifts_detail.hermon) data.lifts_detail.hermon = previous.lifts_detail.hermon;   // keep the last one, with its own time
  } catch (e) { console.warn('Hermon not read:', e.message); }
}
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

// ── the morning nudge (1.12): once the lifts are open, the admins' phones
// are told the day's channel update is ready. cl_morning_nudge rings once a
// day however many runs call it; before the SQL is run it just is not there.
async function morningNudge(d) {
  try {
    const hour = +new Date().toLocaleString('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hour12: false });
    if (!(hour >= 9 && hour < 12) || !(d && d.lifts_open_local > 0)) return;
    const { data, error } = await supabase.rpc('cl_morning_nudge');
    if (error) console.warn('Morning nudge unavailable:', error.message);
    else if (data) console.log('Morning nudge sent to the admins.');
  } catch (e) { console.warn('Morning nudge failed:', e.message); }
}
await morningNudge(data);
// ── the trip lists on time (11.12): reminders that came due ring through
// push-send. Before the SQL (cl_trip_reminders.sql) is run it is not there.
try {
  const { data: n, error } = await supabase.rpc('cl_trip_tick');
  if (error) console.warn('Trip reminders unavailable:', error.message);
  else if (n) console.log('Trip reminders due: ' + n);
} catch (e) { console.warn('Trip reminders failed:', e.message); }
await reportStuckPushes();
await reportCreditOut();
