/* CerviniaLive - the resort's own data (Yossi, 29.11.2026)
 *
 * What belongs to Cervinia and not to the app: where the village is, the
 * crossing to Zermatt, the router's map, the rental shops, the webcams, the
 * piste maps, the names the voice says. A second resort will be a second
 * file like this one, with its own data files and texts; index.html reads
 * these names and does not know which resort it is showing.
 *
 * Loaded before the page's scripts (a plain <script>, so every name here is
 * global as before). The service worker keeps a copy for no signal.
 * Moved verbatim from index.html, with the comments that explain them; a
 * section's own heading stayed there, by the code it describes.
 */

var RESORT = {
  id: 'cervinia',
  name: { he: "צ'רוויניה", en: 'Cervinia' },
  tz: 'Europe/Rome',                        // the lifts' clock, the day's date

  // The ski areas reached from the village: each one's name, how it heads
  // the piste list, its colour on the map, and the flag of its country (an
  // area in another country is a different pass and a different currency).
  // The names on the navigation's area buttons are written with a Hebrew
  // geresh (׳); the piste list was written with an apostrophe - kept as it was.
  areas: [
    { k: 'cervinia',      he: "צ'רוויניה", geoHe: 'צ׳רוויניה', en: 'Cervinia',      flag: 'it', color: '#1a3a6c' },
    { k: 'valtournenche', he: 'ולטורננש', en: 'Valtournenche', ico: '🏘️', sub: ['אותה רשת מעליות', 'the same lift network'], color: '#1e7e45' },
    { k: 'zermatt',       he: 'צרמט',     en: 'Zermatt',       flag: 'ch', sub: ['הצד השוויצרי', 'the Swiss side'], color: '#b02a2a' },
    { k: 'torgnon',       he: 'טורגנון',  en: 'Torgnon',       ico: '🚡', color: '#6b4fa0' },
    { k: 'chamois',       he: 'שמואה',    en: 'Chamois',       ico: '🚡', color: '#6b4fa0' }
  ],
  // The stations where the operator measures the snow, by its own keys, with
  // the heights the site uses everywhere (the operator's table gives none; the
  // scraper once set Plan Maison at 2,600 - it stands at 2,555, Yossi caught
  // it). 'top' is where the crossing's weather is read.
  stations: {
    top:  { name: 'Plateau Rosa',       he: 'פלטאו רוזה', alt: 3480 },
    cime: { name: 'Cime Bianche Laghi', alt: 2814 },
    mid:  { name: 'Plan Maison',        alt: 2555 },
    base: { name: 'Breuil',             alt: 2050 }
  },
  stationAlias: { basev: 'base' },     // an older key for the village station

  // the piste list's filter: one area each, and the two small ones together
  pisteFilters: [
    { k: 'cervinia' }, { k: 'valtournenche' }, { k: 'zermatt' },
    { k: 'small', ico: '🚡', he: 'טורגנון ושמואה', en: 'Torgnon & Chamois' }
  ]
};

var GEO_HOME = [45.9364, 7.6269];          // Breuil-Cervinia

// Where the navigation counts as "in the area": the village, and the resorts
// of the valley whose runs are on the same map - Pila above Aosta and
// Courmayeur (8.12.2026). Each is 40-50 km from Cervinia, so a skier there
// was "away" and got the demo. Within 25 km of any of these is here.
var GEO_CENTERS = [GEO_HOME, [45.688, 7.311], [45.790, 6.950],
  // Monterosa Ski - Champoluc, Gressoney (Staffal), Alagna - and La Thuile (8.12)
  [45.832, 7.726], [45.859, 7.811], [45.855, 7.938], [45.714, 6.951],
  // Mount Hermon, in Israel (13.12.2026): far from the rest, a piece of the map of its own
  [33.309, 35.778]];
// their names, for "navigation in Pila: no lift status" (Cervinia's own feed
// covers Cervinia, Valtournenche, Zermatt and Torgnon)
var GEO_CENTER_NAMES = [null, ['פילה', 'Pila'], ['קורמאיור', 'Courmayeur'], ['מונטרוזה', 'Monterosa'],
  ['מונטרוזה', 'Monterosa'], ['מונטרוזה', 'Monterosa'], ['לה טואיל', 'La Thuile'], ['החרמון', 'Mount Hermon']];
function _geoCenterAt(ll) {
  var best = -1, m = 25000;
  GEO_CENTERS.forEach(function (c, i) { var d = _skiDist(ll, c); if (d < m) { m = d; best = i; } });
  return best;
}
function _geoAway(ll) {
  var m = Infinity;
  GEO_CENTERS.forEach(function (c) { var d = _skiDist(ll, c); if (d < m) m = d; });
  return m;
}

var CROSS_PT = { lat: 45.9336, lon: 7.7145, name: 'Plateau Rosa' };

var SKI_URL = 'data/ski-graph-cervinia.json';

// The roads between the ski areas of the valley, by car on a weekday
// (scripts/resort-roads.mjs, TomTom): drawn on the navigation's map.
var ROADS_URL = 'data/resort-roads.json';

// The map's other parts (8.12.2026): Torgnon and Chamois ('south'), Pila,
// Courmayeur - their village streets, small places and drawn map, each in
// its own files beside Cervinia's (streets-pila.json ...), merged on load.
// A part whose files are not there yet is simply left out.
var MAP_PARTS = ['south', 'pila', 'courmayeur', 'monterosa', 'lathuile', 'hermon'];   // + Mount Hermon (13.12): its places, villages and background

// The Italian side's runs, Breuil-Cervinia and Valtournenche, by where a run's
// middle lies: west of 7.700 and south of 45.965. The Swiss runs by the
// border all lie east of 7.704 (Testa Grigia, Ventina Glacier, Furggsattel,
// Theodulgletscher): the feed names some of them, and one it does not name
// is unknown, not closed.
var SKI_RUN_BOX = [45.86, 7.58, 45.965, 7.700];

// What OpenStreetMap does not have, from the site's own sources. The rental
// shops are the site's rental card and the resort's list of rental shops
// (cervinia.it); a shop is placed by the lift it stands at, or by a
// neighbour on the same street whose address the site already holds.
// Valle Ski Service, 20 m from the Cielo Alto chairlift, also sells ski
// passes (its own description) - so it is a ticket office too (Yossi, 23.11).
// ── every rental shop, short: name, address, phone, place (Yossi, 27.11) ──
// The list is the Aosta Valley's own register of rental shops in
// Breuil-Cervinia (lovevda.it, "Noleggi Sport", 15 ski rentals) with the
// phone each one gives there; Ski 2.0 and the Valtournenche shops from the
// site's rental card. Places: a lift or square the shop stands at, or the
// street between two addresses we hold - Via Carrel 11 (a map database,
// 45.93510, 7.63050) and Via Carrel 34 (by the Cretaz chairlift) - so a few
// are within some tens of metres, not surveyed; the row says the address.
// A shop with no place we trust would be in the card's list with its phone,
// and not on the map.
var RENT_SHOPS = [
  // name, address, phone, [lat, lng] or null, in Valtournenche
  // on Via Funivie, before the lift station - not in it; the spot is Google
  // Maps' pin for the shop, which Yossi pointed to (1.12)
  ['Genzianella Sport', 'Piazzale Funivie 14', '+390166550102', [45.93364, 7.63259]],
  ['Ski 2.0', 'Via Carrel 2', '+390166691210', [45.93475, 7.63042]],
  ['Cervinia 2001', 'Via Carrel 11', '+390166948713', [45.93510, 7.63050]],
  ['Uainot (snowboard)', 'Via Carrel 10', '+390166940231', [45.93502, 7.63046]],
  ['Edelweiss Sport · Pro Shop', 'Via Carrel 27', '+390166949576', [45.93612, 7.63072]],
  ['Top One', 'Via Carrel 34', '+390166948792', [45.93660, 7.63080]],
  ['Nol-Ski', 'Via Bich 2', '+390166949550', [45.93600, 7.63065]],
  ['Cervinia Ski Service', 'Via Bich 7', '+393398511092', [45.93620, 7.63060]],
  ['Noleggio Cretaz', 'Via Bich 15', '+390166949484', [45.93645, 7.63055]],
  ['Sport Center', 'Piazza Guide Maquignaz', '+390166948077', [45.93713, 7.62954]],
  ['Ivo del Brallo', 'Strada Funivie 2', '+393293269662', [45.933567, 7.631056]],
  ['Scuola di Sci del Cervino', 'Via Guido Rey, Piazza Breithorn', '+390166940245', [45.93300, 7.62820]],
  ['White Rent', 'Via Guido Rey, Piazza Breithorn', '+393471414414', [45.93312, 7.62836]],
  // its own site (cerviniaski.com) places it on its map, Via Cristallo 2 (Yossi, 27.11)
  ['Corradi Nicola', 'Via Cristallo 2', '+393713705176', [45.93310, 7.62862]],
  ['Adriano Sport', 'Plan Maison', '+390166949220', [45.9408, 7.65418]],
  // its Google Maps pin, "GYAN ski rent - Valle Ski Service", Via Piolet 16 (1.12)
  ['Valle Ski Service', 'Cielo Alto', '+390166545917', [45.92989, 7.63306]],
  ['GalSport', 'Valtournenche, at the gondola', '', [45.88823, 7.62400], 1],
  // on the SR46 in the village, Capoluogo 20 (Yossi's map, 23.11)
  ['Pellissier Sport', 'Valtournenche', '', [45.87520, 7.62260], 1]
];

// each shop's own website, checked on the shop's site itself (21.12.2026).
// No own site found for Uainot, Edelweiss, Sport Center, Ivo del Brallo,
// White Rent, Pellissier; Valle Ski Service's site did not answer.
var RENT_SITES = {
  'Genzianella Sport': 'https://www.genzianellasport.it/',
  'Ski 2.0': 'https://nolski.it/20skirental',
  'Cervinia 2001': 'https://www.cervinia2001.com/',
  'Top One': 'https://www.skirentalcervinia.com/',
  'Nol-Ski': 'https://nolski.it/',
  'Cervinia Ski Service': 'https://www.cerviniaskiservice.it/',
  'Noleggio Cretaz': 'https://www.genzianellasport.it/it/noleggio/cretaz.html',
  'Scuola di Sci del Cervino': 'https://scuolacervino.com/noleggio-sci-snowboard-cervinia/',
  'Corradi Nicola': 'https://www.cerviniaski.com/',
  'Adriano Sport': 'https://www.adrianosport.it/',
  'GalSport': 'https://www.galsport.com/ski-rent'
};

// opening hours, short, for the shops the site knows them for (Yossi, 27.11:
// hours only, no description) - from each shop's card above, and Uainot's
// midday break from its Google listing
var RENT_HOURS = {
  // each part: a time range, or [a word in Hebrew, in English, a time range]
  'Genzianella Sport': ['08:30–12:30', '14:30–18:30', ['סופ״ש', 'weekends', '08:00–18:30']],
  'Ski 2.0': ['08:00–19:00'],
  'Top One': ['08:00–12:30', '14:00–19:30', ['סופ״ש', 'weekends', '08:00–19:30']],
  'Cervinia Ski Service': ['08:30–18:00', ['סופ״ש עד', 'weekends until', '18:30']],
  'Noleggio Cretaz': ['08:30–12:20', '14:30–18:00', ['סופ״ש', 'weekends', '08:00–18:30']],
  'Adriano Sport': [['מ-', 'from', '09:00']],
  'Uainot (snowboard)': [['הפסקה', 'closed', '12:30–15:00']]
};

// which town a place is in - a pharmacy "in Zermatt" is a different trip
// from one in Cervinia (Yossi, 25.11). Within 2.5 km of the centre; up on
// the mountain the nearest station says it instead.
var NAV_TOWNS = [
  ['בצ\'רוויניה', 'in Cervinia', 'Breuil-Cervinia', 45.9340, 7.6300],
  ['בוולטורננש', 'in Valtournenche', 'Valtournenche', 45.8770, 7.6240],
  ['בצרמט', 'in Zermatt', 'Zermatt', 46.0207, 7.7491]
];

// the valley station in Cervinia, by the ticket office (Yossi, 23.11: "for sure")
var NAV_WC = ['Cervinia — the valley station', 'Plan Maison', 'Trockener Steg', 'Furi', 'Klein Matterhorn'];

var WCAM_PANOS = [
  { name: 'Plateau Rosa', alt: 3480, img: 'https://panodata42.panomax.com/cams/931/', url: 'https://cervinia.panomax.com/plateau-rosa', aim: 0.5 },
  { name: 'Plan Maison', alt: 2545, img: 'https://panodata40.panomax.com/cams/867/', url: 'https://cervinia.panomax.com/matterhorn', aim: 0.15 },
  { name: 'Chamois — Colle Fontana Fredda', alt: 2512, img: 'https://panodata42.panomax.com/cams/1319/', url: 'https://chamois.panomax.com/', aim: 0.5 },
  { name: 'Torgnon — Chantorne', alt: 1860, img: 'https://panodata40.panomax.com/cams/987/', url: 'https://torgnon-skiarea.panomax.com/', aim: 0.5 },
  { name: 'La Magdeleine', alt: null, img: 'https://panodata40.panomax.com/cams/1209/', url: 'https://lamagdeleine.panomax.com/', aim: 0.5 }
];

var SVC_CAM_URL = 'https://cervinia-api.devtherocks.it/api/webcam/CEWC_AREA_PLANMAISON.jpg';
// the village (Cretaz) instead of Plateau Rosa (Yossi, 23.12: the top is almost always in cloud or fog; Cretaz is in colour and lit at night)
var SVC_CAM_URL2 = 'https://cervinia-api.devtherocks.it/api/webcam/CEWC_AREA_CRETAZ.jpg';
var SVC_CAM_NAME2 = 'Cretaz';

var MAP_PDFS = ['slopesmap.pdf', 'cerviniaslopesmap.pdf', 'valtournencheslopesmap.pdf', 'swissslopesmap.pdf'];

var SNOW_HE = { 'Plateau Rosa': 'פלטאו רוזה', 'Cime Bianche Laghi': 'צ\'ימה ביאנקה', 'Plan Maison': 'פלאן מייזון', 'Breuil': 'הכפר' };

// whole words, as they are said there (Italian, French, Swiss German)
var SAY_HE_NAMES = {
  'cervinia': 'צֶ\'רְוִוינְיָה', 'cervino': 'צֶ\'רְוִוינוֹ', 'breuil': 'בְּרוֹי', 'valtournenche': 'וַלְטוּרְנֵנְשׁ',
  'plan': 'פְּלָאן', 'maison': 'מֵזוֹן', 'plateau': 'פְּלָטוֹ', 'rosa': 'רוֹזָה', 'testa': 'טֶסְטָה', 'grigia': 'גְּרִיגָ\'ה',
  'cime': 'צִ\'ימֶה', 'bianche': 'בְּיָאנְקֶה', 'laghi': 'לָאגִי', 'lago': 'לָאגוֹ', 'cretaz': 'קְרֵטָז',
  'cieloalto': 'צֶ\'לוֹ אַלְטוֹ', 'goillet': 'גּוֹיֶה', 'ventina': 'וֶנְטִינָה', 'bontadini': 'בּוֹנְטָדִינִי',
  'pancheron': 'פַּנְשְׁרוֹן', 'fornet': 'פוֹרְנֶה', 'gran': 'גְּרָאן', 'sometta': 'סוֹמֶטָּה', 'bardoney': 'בַּרְדוֹנֵיי',
  'chamois': 'שָׁמוּאָה', 'chateau': 'שָׁאטוֹ', 'gaspard': 'גַּסְפָּאר', 'salette': 'סָלֶט', 'motta': 'מוֹטָּה',
  'baracon': 'בָּרָקוֹן', 'pirovano': 'פִּירוֹבָנוֹ', 'sigari': 'סִיגָרִי', 'rocce': 'רוֹצֶ\'ה', 'nere': 'נֵרֶה',
  'nera': 'נֵרָה', 'pista': 'פִּיסְטָה', 'muro': 'מוּרוֹ', 'europa': 'אֵירוֹפָּה', 'gobba': 'גּוֹבָּה', 'rollin': 'רוֹלִין',
  'reine': 'רֵן', 'baby': 'בֵּייבִּי', 'bis': 'בִּיס', 'colle': 'קוֹלֶה', 'del': 'דֶל', 'dei': 'דֵי', 'della': 'דֶלָּה',
  'theodul': 'טֵאוֹדוּל', 'theodulgletscher': 'טֵאוֹדוּל גְּלֶטְשֶׁר', 'theodulo': 'טֵאוֹדוּלוֹ', 'zermatt': 'צֶרְמָט',
  'furgg': 'פוּרְג', 'furggsattel': 'פוּרְג זָטֶל', 'furi': 'פוּרִי', 'trockener': 'טְרוֹקֶנֶר', 'steg': 'שְׁטֶג',
  'matterhorn': 'מָטֶרְהוֹרְן', 'glacier': 'גְּלֵייסְיֶר', 'paradise': 'פָּרָדַייס', 'express': 'אֶקְסְפְּרֶס',
  'klein': 'קְלַיין', 'sunnegga': 'סוּנֶגָּה', 'blauherd': 'בְּלָאוּהֶרְד', 'rothorn': 'רוֹטְהוֹרְן',
  'gornergrat': 'גּוֹרְנֶרְגְרָאט', 'breithorn': 'בְּרַייטְהוֹרְן', 'gandegg': 'גַּאנְדֶג', 'stockhorn': 'שְׁטוֹקְהוֹרְן',
  'riffelberg': 'רִיפֶלְבֶּרְג', 'riffelalp': 'רִיפֶלְאַלְפּ', 'rotenboden': 'רוֹטֶנְבּוֹדֶן', 'gant': 'גַּאנְט',
  'hohtälli': 'הוֹטֶלִי', 'hörnli': 'הֶרְנְלִי', 'gletscherbahn': 'גְּלֶטְשֶׁרְבָּאן', 'ride': 'רַייד',
  'ghiacciaio': 'גְּיָאצָ\'יוֹ', 'rientro': 'רִיֶנְטְרוֹ', 'raccordo': 'רָקוֹרְדוֹ', 'variante': 'וָרְיָאנְטֶה',
  'canalino': 'קָנָלִינוֹ', 'larici': 'לָרִיצִ\'י', 'marmotte': 'מַרְמוֹטֶה', 'marmotta': 'מַרְמוֹטָה',
  'tappeto': 'טָפֶּטוֹ', 'seggiovia': 'סֶגִ\'וֹבְיָה', 'funivia': 'פוּנִיבְיָה', 'telecabina': 'טֶלֶקָבִּינָה'
};

var LS_AGENCIES = {
  'ls-send-cervino': 'info@ilcervino.com',
  'ls-send-monte':   'info@immobiliaremontecervino.it',
  'ls-send-sangrato': 'immobiliare@sangratocervinia.it,valtournenche@sangratocervinia.it',
  'ls-send-blue':    'bluemoonmaisons@gmail.com',
  'ls-send-cons':    'info@breuil-cervinia.it',
  'ls-send-hello':   'info@hellochalet.com'
};
// which area each send button serves (Yossi, 23.12): 'cervinia', 'valley' (Valtournenche and the
// villages up to about half an hour away) or 'both'. San Grato has an office in each.
var LS_AREA = { 'ls-send-sangrato': 'both', 'ls-send-hello': 'valley' };
var STAY_PLACES = {
  // ll: the middle of the place, for the lodging map (Stay22, 2.12)
  cervinia:      { he: "צ'רוויניה", q: 'Breuil-Cervinia', ab: 'Breuil-Cervinia--Italy', local: true, ll: [45.9345, 7.6315] },
  valtournenche: { he: 'ולטורננש',  q: 'Valtournenche',   ab: 'Valtournenche--Italy',   local: true, ll: [45.8780, 7.6230] },
  milano:        { he: 'מילאנו',    q: 'Milano',          ab: 'Milan--Italy',           local: false },
  torino:        { he: 'טורינו',    q: 'Torino',          ab: 'Turin--Italy',           local: false }
};

var PISTES = {

  // ─── מסלולים למתחילים ───
  beginner: [
    { num:'1', diff:'🔵', name:'Plan Maison — Cretaz', area:'Plan Maison 2050מ → כפר', len:'3.2 ק"מ',
      desc:'המסלול המרכזי לחזרה לכפר צ\'רוויניה. רחב, נוח, עם שדות שלג פתוחים. הכי פופולרי בשעות הצהריים.',
      tip:'💡 אחרי 15:00 עמוס מאוד — צא מוקדם או חכה לשעה 16:00', tags:['מתחילים','חזרה לכפר','רחב','פופולרי'], map:'' },
    { num:'2', diff:'🔵', name:'Bontadini', area:'Plan Maison 2050מ', len:'1.8 ק"מ',
      desc:'מסלול ירוק קצר ונוח — אידאלי לחימום בוקר ולתרגול פניות ראשונות עם ילדים.',
      tip:'', tags:['מתחילים','ילדים','קצר','חימום'], map:'' },
    { num:'3', diff:'🔵', name:'Cime Bianche Laghi', area:'Laghi Cime Bianche 2982מ', len:'2.6 ק"מ',
      desc:'בגובה 3000מ — שלג טוב לאורך כל העונה. נוף פנורמי מרהיב. מסלול רחב עם שיפוע עדין.',
      tip:'💡 מומלץ בשעות הצהריים כשהשלג למטה נהיה כבד', tags:['מתחילים','גובה','שלג טוב','נוף'], map:'' },
    { num:'4', diff:'🔵', name:'Lunge', area:'Plan Torrette 2400מ', len:'2.1 ק"מ',
      desc:'מסלול ירוק רגוע בגובה בינוני — מתאים לגולשים שרוצים להתקדם בהדרגה.',
      tip:'', tags:['מתחילים','רגוע','בינוני'], map:'' },
  ],

  // ─── מסלולים לבינוניים ───
  intermediate: [
    { num:'5', diff:'🔴', name:'Ventina', area:'Plan Torrette 2400מ → Plan Maison 2050מ', len:'4.5 ק"מ',
      desc:'המסלול האדום הקלאסי של צ\'רוויניה — רחב, זורם, עם ירידה מהנה. שדות שלג פתוחים עם נוף לכיוון הכפר.',
      tip:'💡 בוקר מוקדם השלג קשה ומהיר — מעולה לקארב', tags:['בינוני','קלאסי','קארב','זורם'], map:'' },
    { num:'6', diff:'🔴', name:'Fornet', area:'Plan Torrette 2400מ', len:'3.2 ק"מ',
      desc:'מסלול אדום מגוון עם קטעים שטוחים ומורדות מהנים. טוב לתרגול ריתמוס גלישה.',
      tip:'', tags:['בינוני','מגוון','ריתמוס'], map:'' },
    { num:'7', diff:'🔴', name:'Bardoney', area:'Plateau Rosa 3480מ → Plan Maison', len:'6.1 ק"מ',
      desc:'אחד המסלולים הארוכים והמרשימים — מתחיל בפלאטו רוזה עם נוף על הפסגות ויורד לכמעט הכפר. עובר דרך כל אזורי הגובה.',
      tip:'💡 כדאי לעשות אותו פעם אחת בכל ביקור — חוויה מלאה', tags:['בינוני','ארוך','נוף','חוויה'], map:'' },
    { num:'8', diff:'🔴', name:'Bontadini — Ventina', area:'Plan Maison 2050מ', len:'2.8 ק"מ',
      desc:'שילוב מהנה של שני מסלולים — ירידה קצרה ממהירה למסלול הוונטינה הרחב.',
      tip:'', tags:['בינוני','שילוב','מהיר'], map:'' },
    { num:'9', diff:'🔴', name:'Plan Torrette — Salette', area:'Plan Torrette 2400מ → Salette', len:'3.8 ק"מ',
      desc:'מסלול יפהפה עם מעבר בין שני צידי ההר — שקט יחסית, שלג טוב, נוף לעמק ולטורננש.',
      tip:'💡 פחות עמוס מהמסלולים המרכזיים', tags:['בינוני','שקט','נוף','ולטורננש'], map:'' },
    { num:'13', diff:'🔴', name:'Cielo Alto — Plan Maison', area:'Cielo Alto 2981מ → Plan Maison', len:'4.2 ק"מ',
      desc:'מסלול 13 — הגישה המרכזית מציאלו אלטו. יורד בצורה מהנה עם שינויי שיפוע ומעברים מגוונים. מסתיים ליד הגונדולה — ניתן לחזור עם הגונדולה חזרה לתחנה.',
      tip:'💡 ציאלו אלטו מגיע מרכבל נפרד — בדוק שפעיל. מספר מסלול הירידה לגונדולה עדיין לא מאומת', tags:['בינוני','ציאלו אלטו','מגוון','פחות עמוס'], map:'' },
    { num:'11', diff:'🔴', name:'Gran Sometta — Cretaz', area:'Gran Sometta 3353מ → Plan Maison', len:'5.0 ק"מ',
      desc:'ירידה ארוכה מגובה — מתחילה בגלאר גדול ומתגלגלת לאורך הצלע המזרחית של ההר.',
      tip:'', tags:['בינוני','ארוך','גובה'], map:'' },
  ],

  // ─── מסלולים למתקדמים ───
  advanced: [
    { num:'14', diff:'⚫', name:'Gran Sometta — Discesa Diretta', area:'Gran Sometta 3353מ', len:'3.1 ק"מ',
      desc:'ירידה ישירה וזקופה מגראן סומטה — השיפוע מגיע ל-45°. לגולשים בטוחים בלבד. מרתק בתנאי שלג טובים.',
      tip:'⚠️ קשה מאוד בתנאי קרח — הכנס תחת רכבל בלבד', tags:['מתקדמים','תלול','אתגר','שיאן'], map:'' },
    { num:'15', diff:'⚫', name:'Furggen', area:'Furggen 3492מ → Plan Maison', len:'3.5 ק"מ',
      desc:'המסלול הקשה ביותר בצ\'רוויניה — זוויות קיצוניות, קטעים צרים ושלג לא מסודר. חוויה אדרנלינית מלאה.',
      tip:'💡 מומלץ רק בתנאי שלג טוב — בקרח זה מסוכן', tags:['מתקדמים','קיצוני','אדרנלין','מומחים'], map:'' },
    { num:'16', diff:'⚫', name:'Ventina Nera', area:'Plan Torrette 2400מ', len:'2.4 ק"מ',
      desc:'הגרסה השחורה של הוונטינה — קו ישיר ותלול יותר עם קפיצות טבעיות קצרות.',
      tip:'', tags:['מתקדמים','תלול','ישיר'], map:'' },
    { num:'OB-1', diff:'🟡', name:'Freeride — Ventina Couloir', area:'Plan Torrette → Plan Maison', len:'—',
      desc:'קולואר אוף-פיסט קלאסי ליד מסלול ונטינה — שלג פודרה מדהים לאחר ירידת שלג. אחד הספוטים הפופולריים ביותר.',
      tip:'⚠️ אוף-פיסט — ציוד בטיחות (Airbag, Recco) חובה. ללא מדריך רק לגולשים מנוסים מאוד', tags:['אוף-פיסט','פודרה','מתקדמים','פריירייד'], map:'' },
    { num:'OB-2', diff:'🟡', name:'Freeride — Gran Sometta East Face', area:'Gran Sometta 3353מ', len:'—',
      desc:'הצלע המזרחית של גראן סומטה — קרן שלג פתוחה ורחבה עם תצוגה מושלמת לעמק. מחייב שלג טרי.',
      tip:'⚠️ בדוק מפת סכנות שלגים לפני (Aineva) — רמה 3+ = סגור', tags:['אוף-פיסט','פריירייד','קרן','פנורמה'], map:'' },
  ],

  // ─── הצד השוויצרי ─── צרמט ───
  zermatt: [
    { num:'Z-1', diff:'🔵', name:'Theodul Glacier — Easy Run', area:'Plateau Rosa 3480מ → Trockener Steg 2939מ', len:'3.8 ק"מ',
      desc:'הגלישה הראשונה לשוויץ — ירידה נוחה יחסית על הקרחון. נוף מדהים לאיטליה ולמטרהורן. מסלול ירוק-כחול.',
      tip:'💡 פתוח רק כשחיבור צרמט פעיל — בדוק בבר הנתונים', tags:['צרמט','קרחון','נוח','נוף'], map:'' },
    { num:'Z-2', diff:'🔴', name:'Theodul — Furggsattel', area:'Furggsattel 3365מ → Trockener Steg', len:'4.2 ק"מ',
      desc:'מסלול אדום על שפת הקרחון — ירידה לעבר Trockener Steg עם נוף ישיר למטרהורן. מרהיב.',
      tip:'💡 בצד השוויצרי השלג בדרך כלל טוב יותר — שווה את ההמתנה לחיבור', tags:['צרמט','אדום','מטרהורן','קרחון'], map:'' },
    { num:'Z-3', diff:'🔴', name:'Schwarzsee — Zermatt', area:'Schwarzsee 2583מ → Zermatt 1620מ', len:'7.5 ק"מ',
      desc:'הגלישה כל הדרך לתוך צרמט — ירידה של 960מ בגובה. נוף יפהפה לכפר ולמטרהורן. עושים מדי יום.',
      tip:'💡 הרכבל אחורה לאיטליה עולה כסף נוסף — קנה סקי פס בינלאומי', tags:['צרמט','ארוך','לכפר','סקי פס בינלאומי'], map:'' },
    { num:'Z-4', diff:'⚫', name:'Triftji — Black Run', area:'Hohtälli 3286מ → Zermatt', len:'5.8 ק"מ',
      desc:'מסלול שחור מהמפורסמים בצרמט — שיפוע קיצוני, חפירות ותנאים משתנים. לגולשים מנוסים בלבד.',
      tip:'⚠️ רק לגולשים בטוחים — קשה גם בתנאים טובים', tags:['צרמט','שחור','מתקדמים','מפורסם'], map:'' },
    { num:'Z-5', diff:'🔴', name:'Plateau Rosa — Matterhorn Glacier Paradise', area:'Klein Matterhorn 3883מ → Trockener Steg', len:'5.0 ק"מ',
      desc:'מתחנת Klein Matterhorn — הנקודה הגבוהה ביותר בגוש הסקי (3883מ!). ירידה עם נוף ל-38 פסגות.',
      tip:'💡 עולים ברכבל מ-Trockener Steg — כרטיס נפרד', tags:['צרמט','גובה','Klein Matterhorn','נוף 360°'], map:'' },
  ],

  // ─── בקתות ומסעדות על ההר ───
  restaurants: [
    { num:'R1', diff:'🍽️', name:'Chalet Etoile', area:'Plan Maison 2050מ', len:'—',
      desc:'הבקתה החמה והמסבירת פנים בתחנת Plan Maison. מרפסת שמש ענקית עם כסאות נוחים ונוף לכפר. בירה קרה, קפה ומשקאות חמים.',
      tip:'💡 המרפסת שלהם — הנוף הכי טוב על המדרון. הגיע מוקדם לתפוס מקום', tags:['בקתה','מרפסת','פסטה','פונדו','Plan Maison'], map:'' },
    { num:'R2', diff:'🍽️', name:'Lo Stambecco', area:'Plan Maison 2,555מ', len:'—',
      desc:'בר פנימי חמים ועמוס ממש ליד עמדת הרכבל. בירה, ספרסו, אווירה איטלקית כייפית ורועשת.',
      tip:'💡 עמוס בצהריים — קנה sandwiches ליד ואכול בחוץ', tags:['בקתה','פיצה','בר','Plan Maison'], map:'' },
    { num:'R3', diff:'🍽️', name:'Rifugio Motta', area:'Plan Torrette 2400מ', len:'—',
      desc:'בקתה קלאסית בגובה בינוני עם עיצוב כפרי-אלפיני חמים. קאנטינה עם בירה וספרסו.',
      tip:'💡 מומלץ לצהריים מלאים — שב בפנים, חמים ונעים', tags:['בקתה','פולנטה','ריזוטו','Plan Torrette'], map:'' },
    { num:'R4', diff:'🍽️', name:'Rifugio Guide della Val d\'Ayas', area:'Plan Torrette 2400מ', len:'—',
      desc:'בקתה אינטימית ושקטה קצת מחוץ למסלול הראשי — נוף ישיר לעמק אאוסטה. כוס בירה עם הנוף — שווה.',
      tip:'💡 צריך לגלוש קצת מהמסלול הרגיל — שווה', tags:['בקתה','שקטה','נוף','Val d\'Ayas'], map:'' },
    { num:'R5', diff:'🍽️', name:'Bar Ristorante Ventina', area:'Plan Maison 2050מ', len:'—',
      desc:'בר בשולי המסלול פתוח משעות הבוקר המוקדמות — קפה, שוקולד חם, תה, חם. מקום נעים לחימום לפני הגלישה.',
      tip:'💡 מעולה לארוחת בוקר לפני עלייה ראשונה', tags:['בר','בוקר','קפה','Plan Maison'], map:'' },
    { num:'R6', diff:'🍽️', name:'La Colonna — Cime Bianche', area:'Laghi Cime Bianche 2982מ', len:'—',
      desc:'בקתה בגובה כמעט 3000מ עם נוף 360° לפסגות האלפים. עיצוב פשוט ואלפיני. מיקום ייחודי בין שתי המדינות — קפה וחם עם נוף לבלתי נשכח.',
      tip:'💡 עצירה מושלמת בדרך לפלאטו רוזה', tags:['בקתה','גבוה','נוף 360°','Cime Bianche'], map:'' },
    { num:'R7', diff:'🍽️', name:'Rifugio Teodulo — Plan Maison du Roi', area:'Plateau Rosa 3480מ', len:'—',
      desc:'הבקתה הגבוהה ביותר — ממש על גבול שוויץ/איטליה ב-3480מ. נוף ישיר למטרהורן. קפה ומשקאות חמים עם הנוף הכי מרהיב בצ\'רוויניה.',
      tip:'💡 קפה ב-Plateau Rosa = סיפור לספר. קר — תלבש טוב', tags:['בקתה','גבוהה ביותר','Plateau Rosa','גבול'], map:'' },
    { num:'R8', diff:'🍽️', name:'Bar Ristorante Gran Sometta', area:'Gran Sometta 3353מ', len:'—',
      desc:'בר קטן בתחנת Gran Sometta — ספרסו, משקאות חמים וקרים. נוף מדהים מכל הכיוונים, תורים קצרים.',
      tip:'💡 תורים קצרים — תחנה פחות מרכזית', tags:['בר','מהיר','Gran Sometta','נוף'], map:'' },
    { num:'R9', diff:'🍽️', name:'La Brenva — Valtournenche', area:'Salette 2250מ (צד ולטורננש)', len:'—',
      desc:'בצד ולטורננש ליד מסלולי הירידה — בר אינטימי ושקט עם בירה מקומית. פחות תיירים, אווירה מקומית אמיתית.',
      tip:'💡 אם אתה בצד ולטורננש — זה האוכל הכי טוב', tags:['מסעדה','ולטורננש','פסטה','טרופות','איכותי'], map:'' },
    { num:'R10', diff:'🍽️', name:'Baita Cielo Alto', area:'Cielo Alto 2981מ', len:'—',
      desc:'בקתה שקטה ואינטימית בתחנת ציאלו אלטו — עיצוב עץ ואבן חמים, פחות עמוסה ממרכז האזור. ספרסו ומשקאות, מרפסת עם נוף לצפון.',
      tip:'💡 מגיעים ברכבל ציאלו אלטו — כדאי לשלב עם הגלישה משם', tags:['בקתה','שקטה','ציאלו אלטו','ראקלט'], map:'' },
    { num:'R11', diff:'🍽️', name:'LOVE — Bar & Ristorante', area:'Plan Maison 2050מ', len:'—',
      desc:'בקתה פופולרית ואופנתית ב-Plan Maison — מוזיקה, אווירה כייפית, קוקטיילים ובירה. הנקודה הכי סושיאלית על ההר ומוכרת כנקודת מפגש של הסקי-קראוד הישראלי.',
      tip:'💡 הנקודה הכי "סושיאלית" על ההר — טוב לאפרה-סקי מוקדם', tags:['בקתה','אפרה-סקי','אווירה','Plan Maison','פופולרי'], map:'' },
    { num:'R12', diff:'🍽️', name:'Bar Sport\'s Cafe\'', area:'Plan Maison 2050מ', len:'—',
      desc:'בר מהיר ונגיש — קפה, תה, שוקו חם, כריכים, מאפים. שירות מהיר לגולשים שלא רוצים לבזבז זמן.',
      tip:'💡 הכי מהיר ב-Plan Maison — אין ישיבה ארוכה', tags:['בר','מהיר','קפה','Plan Maison'], map:'' },
    { num:'R13', diff:'🍽️', name:'Rifugio Armanaz', area:'Valtournenche — Salette 2250מ', len:'—',
      desc:'בקתה בצד ולטורננש עם אווירה כפרית אמיתית ועיצוב אלפיני ישן. בירה. פחות תיירים, יותר איטלקים מקומיים — אותנטי לחלוטין.',
      tip:'💡 חוויה איטלקית אותנטית — שווה את הגלישה לצד ולטורננש', tags:['בקתה','ולטורננש','אותנטי','פסטה'], map:'' },
  ]
};

// ── the resort's own words in the code (Yossi, 29.11) ──
// Sentences in the page's code that speak of Cervinia's places - Plateau
// Rosa, Plan Maison, the link to Zermatt, the village. Each is [Hebrew,
// English], named by the function (or list) that says it. A second resort
// writes its own; the code asks RT(name) and does not know which resort.
RESORT.text = {
  "paintBarGust.1": ["משבי רוח בפלטאו רוזה: ", "Wind gusts at Plateau Rosa: "],
  "setU.1": ["נמדד בפלטאו רוזה, לא בכפר", "Measured at Plateau Rosa, not in the village"],
  "setU.2": ["ה-Matterhorn Alpine Crossing פועל כל השנה, גם כשאין מסלול פתוח. אפשר לחצות לצרמט ברכבל, לא בגלישה", "The Matterhorn Alpine Crossing runs all year, even when no slope is open. You can cross to Zermatt by cable car, not on skis"],
  "setU.3": ["התחזית היא למשבים בפלטאו רוזה. היא אומרת מתי הרוח מסכנת את המעבר — לא אם הוא ייפתח.", "The forecast is for gusts at Plateau Rosa. It says when the wind puts the crossing at risk — not whether it will open."],
  "box.onclick.1": ["מרחק מצ'רוויניה ", "from Cervinia "],
  "geoFix.1": ["אתה לא באזור {A}. עברנו להדגמה: לחץ על המפה במקום שממנו יוצאים, בחר יעד ולחץ ▶ סע. כשתהיה באתר, \"איפה אני\" יראה את המיקום האמיתי.", "You are away from {A}. This is the demo: tap the map where you start, pick a destination and press ▶ Go. Once you are at the resort, \"Where am I\" shows your real position."],
  "add.1": ["איטליה — צ׳רוויניה וולטורננש", "Italy — Cervinia and Valtournenche"],
  "add.2": ["שוויץ — צרמט", "Switzerland — Zermatt"],
  "add.3": ["צ׳רוויניה — הכפר (Cervinia)", "Cervinia — the village"],
  "wxNote.1": ["ערפל למעלה (Plateau Rosa). ראות מוגבלת: להאט, להישאר על המסלול המסומן, קרוב לעמודי הסימון בצד, ולא לעצור באמצע. למטה, בין העצים, הראות בדרך כלל טובה יותר.", "Fog up top (Plateau Rosa). Poor visibility: slow down, stay on the marked run, near the poles at its side, and do not stop in the middle. Lower down, among the trees, visibility is usually better."],
  "fogWatch.1": ["ערפל למעלה (Plateau Rosa)", "Fog up top (Plateau Rosa)"],
  "stageNote.1": ["זה הזמן למסלול שעוד לא עשית, ולתמונה למעלה ב-Plateau Rosa עם המטרהורן. ולסיים קצת לפני סגירת המעליות, כדי להחזיר ציוד בלי לחץ.", "Time for the run you have not done yet, and a photo up at Plateau Rosa with the Matterhorn. And finish a little before the lifts close, to return the gear without a rush."],
  "TP.zermatt.1": ["אין לי כרגע את שעת החזרה האחרונה מצרמט.", "I have no last-return time from Zermatt now."],
  "TP.zermatt.2": ["לא הצלחתי לחשב את הדרך חזרה מצרמט.", "I could not work out the way back from Zermatt."],
  "TP.zermatt.3": ["העלייה האחרונה מצרמט חזרה לאיטליה: ", "The last ride up from Zermatt back to Italy: "],
  "TP.zermatt.4": [" עד צרמט", " to Zermatt"],
  "TP.zermatt.5": ["לא מצאתי מכאן דרך לצרמט ברמה שבחרת.", "I found no way to Zermatt from here at the level you chose."],
  "TP._plan.1": ["🧭 נווט לצרמט", "🧭 Navigate to Zermatt"],
  "TP.go.1": ["<svg class=fl-it aria-hidden=true><use href=#flag-it></use></svg> הגבול – Plateau Rosa", "<svg class=fl-it aria-hidden=true><use href=#flag-it></use></svg> The border – Plateau Rosa"],
  "TP.go.2": ["<svg class=fl-ch aria-hidden=true><use href=#flag-ch></use></svg> צרמט – תחנת Matterhorn Express", "<svg class=fl-ch aria-hidden=true><use href=#flag-ch></use></svg> Zermatt – Matterhorn Express station"],
  "pick.1": ["⚠️ עובר במעליות של צרמט: צריך סקיפס בינלאומי.", "⚠️ Uses Zermatt lifts: an international pass is needed."],
  "TP.end.1": ["תחנת העמק Breuil", "the Breuil valley station"],
  "TP.end.2": ["כפר (Breuil או Cretaz)", "the village (Breuil or Cretaz)"],
  "nav.1": ["<b>הניווט על ההר</b><br>1. <b>🔍 לאן?</b> בחר לאן אתה רוצה להגיע: מעלית, בקתה, מסלול או מקום בכפר. האתר יראה את הדרך מהמקום שלך, במסלולים ובמעליות.<br>2. <b>רמה:</b> בחר עד איזה צבע מסלול הדרך מותרת. \"רק כחולים\" לא ישלח אותך לאדום. מעליות ומסלולים שסגורים היום, לפי האתר הרשמי, לא נכנסים לדרך. מסלול סגור מופיע במפה בקו אפור מקווקו.<br>3. <b>לרדת גם בקבינות:</b> סמן אם נוח לך לרדת ברכבל או בגונדולה במקום לגלוש למטה.<br>🏠 <b>הבית:</b> ב\"לאן?\" קבע את המלון או הדירה כבית. אחר כך \"הביתה\" מופיע ראשון ברשימה. נשמר רק במכשיר שלך. \"הביתה דרך...\" עובר קודם בחנות ההשכרה, וכשאתה יוצא ממנה הניווט ממשיך הביתה לבד.<br>📊 <b>ימי הגלישה שלי:</b> טבלה של הימים, עם השיא בכל עמודה. אתה קובע כמה זמן לשמור: רק היום, שבועיים, כל העונה או עד שתמחק.<br>💬 <b>הודעות אישיות:</b> כשאתה מגיע הביתה, סיכום היום (קילומטרים, ירידה, מהירות שיא) ורעיון למסלול למחר, או המלצה על מדריך אם הגלישה הייתה איטית ועם הרבה עצירות. בבקתה הפסקה טובה, ובשישי שבת שלום. אפשר לכבות בהגדרות.<br>🏂 <b>סנובורד:</b> הדרך עוקפת קטעים כמעט שטוחים, שבהם בסנובורד צריך לדחוף. קו צהוב מקווקו על הדרך מסמן קטע כמעט שטוח או עלייה קלה, והוראות הדרך מזהירות מראש לשמור על מהירות.<br>4. <b>🔈 הדרכה קולית:</b> הוראות בקול בזמן הגלישה, כמו בניווט ברכב. <button type=\"button\" onclick=\"voiceSample()\" style=\"padding:2px 9px;border-radius:12px;border:1px solid #c9d6e3;background:#fff;cursor:pointer;font-family:inherit;font-size:0.74rem;\">▶ שמע דוגמה</button><br>5. <b>📍 הצג את המיקום שלי</b> (למטה): המיקום מתעדכן לבד, ונשאר במכשיר שלך.<br>6. <b>⏱️</b> תכנון לפי זמן: כמה אפשר להספיק, ומתי לצאת כדי לחזור בזמן.<br>7. <b>👥</b> חברים: לראות על המפה איפה החברים מהקבוצה שלך.<br>8. <b>🔋 חיסכון בסוללה:</b> בקור הסוללה נגמרת מהר. במצב חיסכון המיקום מתעדכן פעם בדקה והמסך יכול לכבות. ההדרכה הקולית שותקת כשהמסך כבוי. <b>⏹️ לכבות בהגעה</b> מכבה את המיקום כשמגיעים ליעד. כדאי לשמור את הטלפון בכיס פנימי חם, לקחת סוללה ניידת (פאוור בנק), ומפת מסלולים מודפסת כגיבוי. את מפות המסלולים אפשר להוריד מלשונית המפות ולהדפיס.<br>רחוק מצ'רוויניה? האתר עובר להדגמה, ואפשר לנסות הכל כאילו אתה על ההר.<br>🗳️ רוצה ניווט כזה גם באתר סקי אחר? <a href=\"#\" onclick=\"VOTE.open();return false;\" style=\"color:#1a73e8;font-weight:bold;\">ספר לנו ←</a>", "<b>Navigation on the mountain</b><br>1. <b>🔍 Where to?</b> Choose where you want to get: a lift, a hut, a run or a place in the village. The site shows the way from where you are, by runs and lifts.<br>2. <b>Level:</b> the hardest run colour the way may use. \"Blue runs only\" will not send you down a red. Lifts and runs that are closed today, by the official site, are left out of the way; a closed run shows on the map as a grey dashed line.<br>3. <b>Ride down in cabins:</b> tick it if you would rather ride a cable car or gondola down than ski.<br>🏠 <b>Home:</b> in \"Where to?\" set your hotel or flat as home; \"Home\" then heads the list. Kept on your device only. \"Home by way of...\" goes to the rental shop first, and once you leave it the navigation carries on home by itself.<br>📊 <b>My ski days:</b> a table of the days, with the best in each column. You decide how long they are kept: today only, two weeks, the season, or until you delete them.<br>💬 <b>Personal messages:</b> arriving home, the day in numbers (distance, descent, top speed) and an idea for tomorrow's run; at a hut, a good break; on Friday, Shabbat shalom. You can turn them off in the settings.<br>🏂 <b>Snowboard:</b> the way avoids near-flat stretches, where a board has to push. A yellow stitched line on the way marks a near-flat stretch or a small rise, and the directions warn you in advance to keep your speed.<br>4. <b>🔈 Voice guidance:</b> spoken directions while you ski, as in a car. <button type=\"button\" onclick=\"voiceSample()\" style=\"padding:2px 9px;border-radius:12px;border:1px solid #c9d6e3;background:#fff;cursor:pointer;font-family:inherit;font-size:0.74rem;\">▶ Hear a sample</button><br>5. <b>📍 Show my location</b> (below): it updates by itself, and stays on your device.<br>6. <b>⏱️</b> Planning by time: how much you can fit in, and when to leave to be back in time.<br>7. <b>👥</b> Friends: see where the people in your group are on the map.<br>8. <b>🔋 Save battery:</b> the cold drains batteries fast. In saving mode your position updates once a minute and the screen may go dark; voice guidance is silent while it is dark. <b>⏹️ Off on arrival</b> turns the location off when you reach the destination. Keep the phone in a warm inside pocket, take a power bank, and carry a printed piste map as a backup - the piste maps can be downloaded from the maps tab and printed.<br>Far from Cervinia? The site switches to a demo, and you can try everything as if you were on the mountain.<br>🗳️ Want this navigation in another ski resort too? <a href=\"#\" onclick=\"VOTE.open();return false;\" style=\"color:#1a73e8;font-weight:bold;\">Tell us →</a>"],
  "time.1": ["<b>איך זה עובד</b><br>כתוב בשורה מה יש לך, במילים שלך, ולחץ <b>חשב</b>. למשל: \"יש לי שעה וחצי\", \"הסקיפס עד 12:30 ואני רוצה להיות למטה ב-14:00\", \"כמה זמן אפשר להישאר בצרמט?\". אפשר גם ללחוץ על אחת השאלות המוכנות.<br><b>לסיים ב:</b> איפה אתה רוצה להיות בסוף. ברירת המחדל היא הכפר: Breuil או Cretaz, מה שנוח יותר מהמקום שלך. אם בחרת יעד ב\"🔍 לאן?\", אפשר לסיים גם שם.<br>החישוב יוצא מהמקום שבו אתה עכשיו ולפי הרמה שבחרת, ומביא בחשבון את שעות הסגירה של המעליות ואת השקיעה. רחוק מההר הוא מניח שהשעה 10:30.", "<b>How it works</b><br>Write what you have in your own words and press <b>Go</b>. For example: \"I have an hour and a half\", \"my pass runs till 12:30 and I want to be down by 14:00\", \"how long can I stay in Zermatt?\". Or tap one of the ready questions.<br><b>End at:</b> where you want to be at the end. The village is the default: Breuil or Cretaz, whichever is handier from where you are. If you chose a destination in \"🔍 Where to?\", you can end there too.<br>It starts from where you are now, at the level you chose, and counts the lift closing times and sunset. Away from the mountain it assumes it is 10:30."],
  "tpPaint.1": ["<svg class=fl-ch aria-hidden=true><use href=#flag-ch></use></svg> אספיק לחזור מצרמט?", "<svg class=fl-ch aria-hidden=true><use href=#flag-ch></use></svg> Will I make it back from Zermatt?"],
  "tpPaint.2": ["<svg class=fl-ch aria-hidden=true><use href=#flag-ch></use></svg> שעה בצרמט – מתי לצאת?", "<svg class=fl-ch aria-hidden=true><use href=#flag-ch></use></svg> An hour in Zermatt – when to leave?"],
  "tpPaint.3": ["🚡 לצרמט במעליות בלבד – כמה זמן?", "🚡 Zermatt by lift only – how long?"],
  "tpPaint.4": ["תחנת העמק Breuil", "Breuil valley station"],
  "TP.ask.1": ["לא הבנתי את השאלה. נסה למשל: \"יש לי שעה, מה כדאי?\", \"אספיק לחזור מצרמט?\", \"רוצה שעה בצרמט, מתי לצאת?\", \"הסקיפס שלי עד 13:00\".", "I did not follow. Try: \"I have an hour\", \"Will I make it back from Zermatt?\", \"An hour in Zermatt, when do I leave?\", \"My pass runs till 13:00\"."],
  "TP.lifts.1": ["לא מצאתי מכאן דרך לצרמט במעליות בלבד. ייתכן שאחת המעליות סגורה עכשיו.", "I found no way to Zermatt by lift only from here. One of the lifts may be closed now."],
  "TP.lifts.2": ["לצרמט במעליות בלבד: ", "To Zermatt by lift only: "],
  "TP.lifts.3": ["כדי לחזור במעליות, צא מצרמט עד ", "To come back by lift, leave Zermatt by "],
  "TP.lifts.4": ["צריך סקיפס בינלאומי, או כרטיס Matterhorn Alpine Crossing למי שלא גולש. הזמן כולל המתנה משוערת בכל מעלית.", "You need an international ski pass, or a Matterhorn Alpine Crossing ticket if you are not skiing. The time includes an estimated wait at each lift."],
  "wait.1": ["📍 חישבתי כאילו אתה עכשיו בצרמט, ליד הרכבל. לחץ על המפה כדי להתחיל ממקום אחר ושאל שוב.", "📍 Worked out as if you are in Zermatt now, by the lift. Tap the map to start somewhere else and ask again."],
  "wait.2": ["📍 חישבתי מהכפר צ'רוויניה. לחץ על המפה כדי להתחיל ממקום אחר ושאל שוב.", "📍 Worked out from Cervinia village. Tap the map to start somewhere else and ask again."],
  "frPaintBody.1": ["למשל: המשפחה בצ׳רוויניה", "e.g. the family in Cervinia"],
  "localStays.1": ["חברה מקומית מוולטורננש · בקתות, דירות וחדרים · אנגלית", "Local company from Valtournenche · chalets, apartments and rooms · English spoken"],
  "localStays.2": ["מדריך האירוח הרשמי של צ'רוויניה", "Cervinia's official accommodation guide"],
  "snowFill.1": [". בוולטורננש המפעיל לא מפרסם מדידה נפרדת.", ". The operator publishes no separate reading for Valtournenche."],
  "zcRender.1": ["לכל הקבוצה יחד, לפי המחירון הרשמי. תוספת היום לצרמט נמכרת רק למי שיש לו פס לכמה ימים, ותקפה ביום הקנייה בלבד.", "For the whole group, by the official price list. The Zermatt day supplement is sold only to holders of a multi-day pass, and is valid on the day of purchase only."],
  "zcRender.2": [" כרטיס חצי יום קיים רק לצד של צ'רוויניה — אין חצי יום בינלאומי. ולפי הפס של כמה ימים: הימים ברצף.", " A half-day ticket exists for the Cervinia side only — there is no international half day. And a multi-day pass runs on consecutive days."],
  "costSkipass.1": ["פס בינלאומי עם צרמט", "International pass with Zermatt"],
  "costSkipass.2": ["פס צ'רוויניה", "Cervinia pass"],
  "costRender.1": [" onchange=\"_costPass(this.value)\"> פס צ'רוויניה</label>", " onchange=\"_costPass(this.value)\"> Cervinia pass</label>"],
  "costRender.2": [" onchange=\"_costPass(this.value)\"> בינלאומי עם צרמט</label>", " onchange=\"_costPass(this.value)\"> International with Zermatt</label>"],
  "costBasisHtml.1": ["פס בינלאומי עם צרמט", "international pass with Zermatt"],
  "costIdeas.1": ["פס צ'רוויניה במקום הבינלאומי — ובבוקר שהמעבר פתוח, תוספת יום לצרמט בקופה (€52 למבוגר). המעבר נסגר לא מעט, ואין החזר על יום סגור", "A Cervinia pass instead of the international one — and on a morning the crossing is open, a Zermatt day supplement at the ticket office (€52 for an adult). The crossing closes quite often, and a closed day is not refunded"],
  "costIdeas.2": ["פס בינלאומי — לגלוש גם לצרמט שבשווייץ", "An international pass — to ski over to Zermatt in Switzerland too"],
  "costIdeas.3": ["🏆 <b>החיסכון הגדול ביותר — הלינה.</b> בצ'רוויניה עצמה הלינה יקרה מאוד, ורוב הדירות קטנות ולפעמים צפופות. ", "🏆 <b>The biggest saving — lodging.</b> In Cervinia itself lodging is very expensive, and most apartments are small and sometimes cramped. "],
  "costIdeas.4": ["<b>ולטורננש והכפרים במורד העמק</b> — חוסכים הרבה. עד כחצי שעה נסיעה לכל כיוון — הגיוני בתמורה לדירה זולה ונוחה יותר; רק בדוק מראש היכן חונים. ", "<b>Valtournenche and the villages down the valley</b> — save a lot. Up to about half an hour's drive each way — reasonable in return for a cheaper, more comfortable apartment; just check in advance where to park. "],
  "costIdeas.5": ["שיעורי סקי פרטיים, או מדריך צמוד ליום בצרמט — <a onclick=\"openFrom('costModal','lessonsModal')\" style=\"color:#1a73e8;cursor:pointer;text-decoration:underline;\">המדריכים באתר</a>", "Private ski lessons, or a personal guide for a day in Zermatt — <a onclick=\"openFrom(\\'costModal\\',\\'lessonsModal\\')\" style=\"color:#1a73e8;cursor:pointer;text-decoration:underline;\">the instructors on the site</a>"],
  "placeMap.1": ["⛷️ על המגלשיים, דרך Plateau Rosa", "⛷️ on skis, over Plateau Rosa"],
  "placeMap.2": ["צ'רוויניה", "Cervinia"],
  "showUserInfo.1": ["ביקורים בצ'רוויניה:", "Visits to Cervinia:"],
  "legArrival.1": ["<br><b>אבל משם כבר אין אוטובוס למעלה באותו ערב.</b> האחרון לצ'רוויניה יוצא ב-19:35.", "<br><b>But from there no bus goes up that evening.</b> The last one to Cervinia leaves at 19:35."],
  "applySummerMode.1": ["קיץ בצ'רוויניה", "Summer in Cervinia"],
  "applySummerMode.2": ["☀️ קיץ בצ'רוויניה — הכפר חי גם בקיץ!", "☀️ Summer in Cervinia — the village is alive in summer too!"],
  "stat.1": ["💎 <b>נישה ייחודית שמעטים מכירים</b> — כמעט אף ישראלי לא יודע שאפשר לגלוש בצ'רוויניה בקיץ. הגלישה היא על הקרחון שבין Plateau Rosa ל-Klein Matterhorn, משותף לצ'רוויניה ולצרמט. השלג תלוי בקיץ עצמו: בקיץ 2026, למשל, הגלישה הופסקה מסוף יולי בגלל מחסור בשלג, אז כדאי לבדוק לפני שנוסעים.", "💎 <b>A little-known gem</b> — hardly anyone knows you can ski in Cervinia in summer. The skiing is on the glacier between Plateau Rosa and the Klein Matterhorn, shared by Cervinia and Zermatt. The snow depends on the summer itself: in summer 2026, for example, skiing was suspended from late July for lack of snow, so check before you go."],
  "stat.2": ["מסלולים לכל הרמות — כחול, אדום ושחור. נבחרות לאומיות מתאמנות כאן בקיץ על מסלולים שמורים. Snow Park ו-Gravity Park לרוכבי סנובורד. חיבור לצרמט.", "Runs for every level — blue, red and black. National teams train here in summer on reserved runs. A Snow Park and Gravity Park for snowboarders. A link to Zermatt."],
  "stat.3": ["הסקי פס הבינלאומי (צ'רוויניה + צרמט) <b>זול בהרבה כשקונים אותו בצד האיטלקי</b>. בחורף 2025/26, למשל, יום אחד עלה 87 יורו בצ'רוויניה ו-125 יורו בצד השוויצרי. בקיץ המחירים אחרים: בצרמט סקי פס קיץ ליום מ-99 פרנק (2026). כדאי להשוות לפני שקונים.", "The international ski pass (Cervinia + Zermatt) <b>costs much less on the Italian side</b>. In winter 2025/26, for example, a day cost €87 in Cervinia and €125 on the Swiss side. Summer prices differ: in Zermatt a summer day pass is from CHF 99 (2026). Compare before you buy."],
  "stat.4": ["גונדולות מהכפר → Plan Maison → Cime Bianche Laghi, ומשם רכבל ל-Plateau Rosa. כ-30 דקות.", "Gondolas from the village → Plan Maison → Cime Bianche Laghi, then the cable car to Plateau Rosa. About 30 minutes."],
  "stat.5": ["אחרי הגלישה הבוקר — הכפר מחכה! Bike Park, טיולים, Alpine Crossing לצרמט, קפה על מרפסת השמש, Lago Blu. יום מלא ועשיר.", "After the morning on the glacier, the village awaits! Bike Park, hikes, the Alpine Crossing to Zermatt, coffee on a sunny terrace, Lago Blu. A full day."],
  "stat.6": ["מסלול קלאסי ומרהיב מהכפר. נוף ישיר למטרהורן. כ-3 שעות הלוך-חזור.", "A classic, spectacular hike from the village, facing the Matterhorn. About 3 hours there and back."],
  "stat.7": ["אגם כחול מרהיב ממש מחוץ לכפר. מסלול קל ומשפחתי. השתקפות המטרהורן במים.", "A stunning blue lake just outside the village. An easy family walk, with the Matterhorn reflected in the water."],
  "stat.8": ["🏔️ Cime Bianche Laghi — 2,814מ", "🏔️ Cime Bianche Laghi — 2,814 m"],
  "stat.9": ["אחד הפארקים הציוריים ביותר באלפים — מסלולי Downhill ו-Cross Country עם נוף מטרהורן.", "One of the most scenic bike parks in the Alps — Downhill and Cross Country trails with a view of the Matterhorn."],
  "stat.10": ["<b>מעבר ייחודי מצ'רוויניה לצרמט — ברגל!</b><br>ניסיון אלפיני בלתי נשכח מעל 3,800מ — ללא סקי, הלוך וחזור במעליות.", "<b>A unique crossing from Cervinia to Zermatt — on foot!</b><br>An unforgettable alpine experience above 3,800 m — no skiing, there and back by lift."],
  "stat.11": ["גונדולות מצ'רוויניה → Plan Maison → Cime Bianche Laghi → רכבל ל-Plateau Rosa (Testa Grigia) → Matterhorn Alpine Crossing → Matterhorn Glacier Paradise (3,883מ) → גונדולות דרך Trockener Steg עד צרמט. כשעה וחצי לכל כיוון.", "Gondolas from Cervinia → Plan Maison → Cime Bianche Laghi → cable car to Plateau Rosa (Testa Grigia) → Matterhorn Alpine Crossing → Matterhorn Glacier Paradise (3,883 m) → gondolas via Trockener Steg down to Zermatt. About an hour and a half each way."],
  "stat.12": ["בתחנה העליונה, Matterhorn Glacier Paradise: מערת הקרח (Glacier Palace) הגבוהה בעולם, 15 מטר מתחת לפני הקרחון. יורדים אליה במעלית, ויש בה פסלי קרח שמתחלפים מדי פעם, מגלשת קרח וסדק בקרחון שהולכים לאורכו. פתוחה כל השנה.", "At the top station, Matterhorn Glacier Paradise: the highest glacier palace in the world, 15 m below the glacier surface. A lift takes you down to ice sculptures that are replaced from time to time, an ice slide and a glacier crevasse you can walk along. Open all year."],
  "liveRefresh.1": ["המעבר לצרמט נפתח.", "The link to Zermatt is open."],
  "liveRefresh.2": ["המעבר לצרמט נסגר.", "The link to Zermatt has closed."],
  "scope.1": ["צ׳רוויניה", "Cervinia"],
  "countTip.1": ["בצ׳רוויניה עצמה", "in Cervinia itself"],
  "tip.1": ["צ׳רוויניה ", "Cervinia "],
  "maybeOfferPush.1": ["המעבר לצרמט נפתח, יורד שלג, רכבל נעצר — נודיע לך בטלפון, גם כשהאפליקציה סגורה.", "The crossing to Zermatt opens, it's snowing, a lift stops — we'll tell you on your phone, even when the app is closed."],
  "PUSH_TOPICS.1": ["המעבר לצרמט", "The crossing to Zermatt"],
  "box.onclick.2": ["אייקון במסך הבית, מסך מלא, עובד גם בלי קליטה, ובאייפון רק כך אפשר לקבל התראות על המעבר לצרמט ועל שלג.", "An icon on the home screen, full screen, works without signal too - and on iPhone only this way can you get alerts about the Zermatt link and snow."],
  "m.onclick.1": ["נרשמת לצ'רוויניה לייב. עכשיו אפשר לכתוב בפורום ולקבל התראה על תגובה, לקבל עדכוני שלג ומזג אוויר ישירות לטלפון, ועוד. מאיפה להתחיל?", "You have joined CerviniaLive. You can now write in the forum and be told of a reply, get snow and weather updates straight to your phone, and more. Where to start?"]
};
function RT(k) {
  var t = RESORT.text[k];
  if (!t) { try { console.warn("RT: no text " + k); } catch (e) {} return ""; }
  return L(t[0], t[1]);
}
