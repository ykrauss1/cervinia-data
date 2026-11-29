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

var CROSS_PT = { lat: 45.9336, lon: 7.7145, name: 'Plateau Rosa' };

var SKI_URL = 'data/ski-graph-cervinia.json';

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
  ['Genzianella Sport', 'Piazzale Funivie 14', '+390166550102', [45.93428, 7.63366]],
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
  ['Valle Ski Service', 'Cielo Alto', '+390166545917', [45.92934, 7.63326]],
  ['GalSport', 'Valtournenche, at the gondola', '', [45.88823, 7.62400], 1],
  // on the SR46 in the village, Capoluogo 20 (Yossi's map, 23.11)
  ['Pellissier Sport', 'Valtournenche', '', [45.87520, 7.62260], 1]
];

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
  'ls-send-blue':    'bluemoonmaisons@gmail.com',
  'ls-send-cons':    'info@breuil-cervinia.it'
};
var STAY_PLACES = {
  cervinia:      { he: "צ'רוויניה", q: 'Breuil-Cervinia', ab: 'Breuil-Cervinia--Italy', local: true },
  valtournenche: { he: 'ולטורננש',  q: 'Valtournenche',   ab: 'Valtournenche--Italy',   local: true },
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
