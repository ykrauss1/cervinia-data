# CerviniaLive: notes for every chat that works on this repository

Yossi works on the site in several Claude chats at once. They share this
repository, not their conversations. Read this file and `git log` before
changing anything, and add a line here when you set up something the other
chats must know.

## Before and after a change
- `git pull --rebase` first; another chat may have pushed minutes ago.
- Bump `var v='v19.NN'` in index.html once per release; take the next number after the latest in `git log`.
- Edit only index.html (and texts.json, tools/*). The topic pages (/skipass/, /en/kosher/ ...) are built from it:
  `python3 tools/build_topics.py && python3 tools/build_en.py && python3 validate.py` (0 errors).
- Also before every push: `python3 tools/build_topics.py --check`, `node selfcheck.mjs` (0 failed),
  `node alerts-test.mjs`, and `node tools/build_ask_kb.mjs` (the assistant's index of the site).
  selfcheck fails on two functions with the same name: everything in index.html shares one scope.
- Commit straight to main and push, but only after Yossi approved that change in the chat
  (show what changed, he says "להעלות" / "כן", then push). Every new batch needs its own approval.

## Wording (Yossi's rules)
- Hebrew on the site: some formal language is fine. Change only the wordings Yossi picks; when in doubt, ask him first.
- Never write "כבלית" anywhere. Write "רכבל".
- Friday goodbye in the navigation: "שבת שלום ומבורך".

## Set up on 18.12.2026
- Topic-page questions and answers live in tools/topic_faq.py. Prices in them are placeholders
  such as `{CV:1:Adult}`, `{ZM:0:Adult}`, `{ZADD:Adult}`, `{KEYCARD}`, `{INS}`, `{BORN:Junior}`,
  filled at build time from the price list in texts.json (skipass.prices, skipass.age_bands).
  Do not type prices into the answers. Not covered by the list: mini club €90, Zermatt locker CHF 12, getting-there bus fares (Linea Blu €3.30) and drive times,
  the words "2026/27" - check them each season.
- Partner clicks are GoatCounter events `aff/<kind>/<partner>` (`_affTrack`, `AFF_PATHS` in index.html).
  A new partner link needs a line in `_affKind` and in `AFF_PATHS`. The admin card "🤝 שיתופי פעולה" reads them.
- IndexNow (.github/workflows/indexnow.yml, key file 55ac2e09eab0e274a2ac416132896348.txt at the root)
  tells Bing which pages changed after each push. Do not delete the key file.
- The site is in Bing Webmaster Tools (imported from Search Console).
- Trip Finder / Kosher Fly moved to https://tripfinder.co.il on 20.12 (KF_HOST, kosherFlyUrl, privacy.html). The old github.io address redirects there.

## Site rules that keep coming back (Yossi)
- Write to Yossi in Hebrew. On the site: one reader, singular masculine (validate checks it).
- Content must be real and verified; never call a place kosher - name the certifying body.
- Never mention driving on Shabbat. Shabbat is always the drawn two candles (`_candles()`), never 🕯️.
- No flag emoji. No native alert/confirm/prompt. Phones and times inside `<bdi>`.
- Place names also in Latin letters; street addresses stay in Latin. Say "סקי פס", not "כרטיס".
- Don't overload: long text goes into a fold. No new home-page cards for a new topic.
- Do not remove a feature that exists without agreeing it with Yossi first.
- No square round a clicked control (Yossi, 24.12): a global :focus:not(:focus-visible) rule after "tap-highlight" in index.html; targumon has its own. New pages need the same.
- Lines break where it makes sense (Yossi, 25.12: never a full line and one short word under it): headings have
  text-wrap:balance; buttons, fold titles and paragraphs text-wrap:pretty (30.12) (global CSS before the 'tap-highlight' area); where the words
  have a natural pair ("תחזית" / "4 ימים") give it its own markup. The same in the films' captions.
- Hebrew placeholders: empty boxes keep right-to-left (a global CSS rule handles dir="auto").
- No Google Play app yet: the FAQ and the friends' location note say so. Change both when it is live.

## Set up on 16-18.12.2026 (navigation and data)
- Crossing-to-Zermatt figures are computed daily, winter days only (Nov-Apr and May 1-3), by
  tools/link_stats.mjs in .github/workflows/link-stats.yml -> data/link-stats.json. The ski-pass
  panel (#lks-skipass) and the night-in-Zermatt warning (.lks-rate) read it. Never type those figures.
- The Zermatt link model (ZL in index.html) is fitted on winter days only; a refit reminder is set for 14.1.2027.
- runwatch.mjs (.github/workflows/runwatch.yml) compares run names in the live data with the map
  and opens an issue labelled run-watch.
- Run state: inside the Italian area an unmatched run is closed; a numbered Zermatt run not listed is
  closed; connectors without a number are "unknown" (the steps say "מצב לא ידוע", check the signs).
- Navigation level has a preference within it (GEO.lean, localStorage geoLean): "red/black only when
  needed" or "prefer red/black". _skiLeanRoute keeps it only if it changes the route at a fair cost.
- Steepness shades inside a colour come from map heights (SKI_PITCH, _skiPitch); figures are an
  average over 150 m stretches, so the site says "כ-X% בממוצע".
- Personal navigation messages: the WARM_LINES bank (90 lines, Yossi edited them); _wl() avoids repeats.
  Signed-in users get their first name, profile level/visits and friends-group lines (_wName, _wFriendsLine).
- Wind warning on the Swiss side (in _backWatch): gusts >= 60 / 80 km/h at the pass, next 3 hours.
- The assistant ("לשאול את העוזר") is the Supabase function tf-translate (kind "ask"); it answers only
  from data/ask-kb.json, so a wrong answer usually means wrong text on the site.

## Set up on 18.12.2026 (ski finder)
- "Which ski resort suits me" (#ski-finder, skiFinderModal, button in skiAreasModal, site search, guides list):
  17 northern-Italy ski areas in SF_RESORTS (index.html), questions in SF_Q, scoring in sfScore.
  Slopes/heights/day tickets from skiresort.info (Dec 2026); kosher only with the certifying body or
  organiser named, seasonal programmes marked "check this year". Update the prices each season.
- Google sign-in (18.12): button in authModal shows only when the Google provider is on. A first
  Google sign-in picks a username (clPickUsername -> rpc cl_register_oauth, supabase/sql/cl_google.sql).
  Trip Finder signs in to the same project (its saved searches: table tf_saved).

## Set up on 20.12.2026 (bot check)
- Cloudflare Turnstile (widget "CerviniaLive + Trip Finder sign-in", Managed, hostnames cervinialive.co.il and
  ykrauss1.github.io) is ENFORCED by Supabase (Authentication > Bot and Abuse Protection). Every password
  sign-in, sign-up and password check must pass options.captchaToken: use clAuthOpts() (index.html) /
  tfCaptcha() (trip-finder js/11-auth.js). A new auth call without it fails with "no captcha_token found".
  Site key CL_TURNSTILE_KEY / TF_TURNSTILE_KEY (public); the secret is only in Supabase. Google sign-in is not affected.
- The check starts when the sign-in window opens (clCaptchaWarm / tfCaptchaWarm). Admin > 🔧 מערכת shows its state.

## Set up on 20.12.2026 (first screen, lodging filters, car photos)
- Phone first screen: temperature, runs and lifts show; the other six readings are in a fold (#bar-more-btn, barMore(),
  localStorage barMore). The Zermatt light, navigation and the two forecast buttons always stay visible (Yossi).
  Service cards on a phone show a short description of whole words ("short" beside "sub" in texts.json services.buttons; .ds-l / .ds-s), never cut text. The flight price on the trip-planner card is off (Yossi, 20.12).
- Lodging list (Stay22, _stayInline): chips for guest score, bedrooms (&bedrooms) and, in Cervinia, "near the lifts"
  (a bounding box round SV_LIFTS); the lift valley stations are always on the map (&poi). Stay22 has no kitchen,
  parking, radius or sort parameter (dev.stay22.com/docs/maps/parameters, checked 20.12).
- Car photos: csSheet() builds "the whole car in one picture"; the guided camera's size guide (CSG_FIT) stores the
  guide's place on the photo (rec.fr) and the sheet cuts to it; sides are joined only where an overlap is found.

## Set up on 20.12.2026 (date picker)
- flatpickr looks like Trip Finder's calendar (CSS after ".flatpickr-calendar { z-index"): framed arrows centred in their
  boxes, rounded day cells, chosen dates green. In Hebrew (html[lang=he]) the month arrows and the days run right to left
  (Sunday on the right); English stays left to right. Trip Finder's own calendar does the same.

## Private repos, Actions minutes, shared Supabase (21.12.2026, from the dreidel chat)
- dreidel-online and trip-finder became PRIVATE on 21.12 (GitHub Pro; sites, Pages builds and pushes checked, fine).
  cervinia-data is still public: do NOT make it private before its Actions minutes are cut (next point).
- Private repos spend Actions minutes: 3,000 a month, shared by all private repos of the account. When they run out,
  every automatic job in every repo stops until the month ends. trip-finder + dreidel use about 300 (plus trip-finder's
  deals job, about 5 min a run, Sun-Fri: about 130 more). That leaves cervinia-data about 2,500 at most, and today it
  spends an estimated 2,500-3,000 (update.yml every 30 min ~1,440 runs, ~600 pushes a month each rebuilding, daily jobs).
  To do: read the real figures (Actions > Usage); run update.yml less at night and on days the resort is shut; commit
  only when the data really changed. Target 1,500-2,000 a month. Only then Yossi himself changes the visibility
  (Settings > Danger Zone). Every new workflow here must count its minutes.
- One Supabase project serves CerviniaLive, Trip Finder and the dreidel site (dreidel-online). Turning Turnstile on
  (20.12) silently broke the dreidel sign-in (fixed in its v255). Any change to Supabase Auth or Storage settings must be
  checked on all three sites.
- The dreidel chat will add a private Storage bucket `dreidel-assets` (RLS: approved dreidel users only) with its own SQL.
  Do not touch it from these chats.

## Set up on 21.12.2026 (snow report pages, share button)
- /snow/ and /en/snow-report/ are plain pages for Google, GENERATED by tools/snow_report.mjs in
  .github/workflows/snow-report.yml (09:13 UTC Sun-Fri, not on Yom Tov, winter only; ~1 min a run). It also sets their
  sitemap lastmod and pings IndexNow itself (a bot push does not start indexnow.yml). Do not edit the generated files.
  The snow window (#snow-points-foot) links to them.
- A small 📤 icon (#bar-share, barShare(); "שלח לקבוצת הנסיעה" floats above it on hover, from aria-label) in the data bar: today's runs/lifts/temperature/snow and the Zermatt
  link (_zermattNow) to navigator.share or WhatsApp, with ?utm_source=share. GoatCounter event share/trip-group.
  Wording approved by Yossi; small on purpose (it matters to trip groups, not to everyone). Computer: the free tenth
  cell. Phone: the far end of the "עוד נתונים" row (grid-row 2, or 4 when the fold is open).

## Set up on 21.12.2026 (home cards in two groups)
- The webcams card is first, full width at its normal height (.svc-full), above everything (Yossi: the first thing people
  want to see), with two live cameras side by side: SVC_CAM_URL (Plan Maison) and SVC_CAM_URL2 / SVC_CAM_NAME2 (Cretaz since 23.12: Plateau Rosa was nearly always in cloud, Yossi), resorts/cervinia.js. Then two framed groups (Yossi): #svc-g-prep "🧳 לפני הנסיעה"
  (planning and booking, lodging, getting there, ski pass, gear, lessons) and #svc-g-site "⛷️ בזמן החופשה: על ההר ובכפר"
  ("על ההר" = slopes, huts and après-ski; maps; kosher and Shabbat; things to do; other ski areas - the last one a low full
  row on a phone, its words in one line). ".svc-jump" "⛷️ בזמן החופשה ↓" at the top scrolls to the second group.
- "מה לעשות באזור" has its own drawing, ico-signpost (card, texts.json icon and MODAL_ICONS must agree - selfcheck).
- Renamed (Yossi): "תכנון והזמנה" (was "תכנון טיול": prices and booking) and "הגעה" (22.12; before that "הגעה, כביש וחירום", and first "תחבורה, חניה
  וחירום": the way there, winter driving, road, parking, emergency) - "car hire" is said only on the booking card.
- openM counts every panel opened, once a visit: GoatCounter event open/<panelId>. Reorder the cards by it later.
- The webcams card title is "מצלמות אונליין" / "Live webcams" (Yossi); the live mark is a red dot blinking on the camera's
  lens (#svc-webcam .svc-ico::after), not a text line. The two pictures are parted by a white seam, each with its name.

## Set up on 21.12.2026 (snow-walk guide)
- snowWalkModal "🥾 הליכה וסקי מישור בשלג" (Yossi): texts.json snow_walk (three sections: cross-country, snowshoes, packed
  paths; safety; sources), rendered by renderSnowWalk(); the place cards are around.places picked by name, so a place is
  edited once, in around.places. Topic page /snow-walks/ and /en/snow-walks/ (build_topics.py, FAQ in topic_faq.py,
  sitemap), a door in aroundModal, GUIDES, the footer guides and a help entry (go 'snowwalk').
- Sources: cervinia.it (ciaspole, sci di fondo) and lovevda.it (incl. snowshoe hire "Uainot" in Breuil-Cervinia).
  The official site says Tour di Mande is off-piste: ARTVA, shovel and probe required (the Mande card says so since 21.12).

## Set up on 22.12.2026 (websites of places)
- Rental shops: RENT_SITES (resorts/cervinia.js) gives each shop's own site; the all-shops list shows "🌐 אתר" from it.
- Huts and après-ski (texts.json pistes.restaurants / apres_ski): field "site" = the place's own website, shown as "🌐 אתר"
  when "map" is not already a website. Add a site only after checking it on the place's own site; add it to verified_urls.json.

## Set up on 23.12.2026 (apartments around the valley)
- localStayModal has a fold "🏔️ ולטורננש והעיירות הסמוכות" (Yossi: up to about half an hour from Cervinia, Saint-Vincent
  included): Hello Chalet, San Grato's Valtournenche office, La Tour 2 and Immobiliare Valle del Cervino (Antey), La Casa
  (Torgnon), and the lovevda.it list of registered private holiday flats for those villages. Agencies checked on their own
  site or on lovevda.it (the region's tourist site) when they have none.
- The enquiry has "איפה": צ'רוויניה / ולטורננש והעיירות הסמוכות. The letter names the place (placeIt/En/He in
  buildLocalStayMail) and the send buttons follow LS_AREA (resorts/cervinia.js: 'cervinia' by default, 'valley', 'both').
- Snow-walk guide (23.12, Yossi): "🎒 איפה שוכרים את הציוד" = texts.json snow_walk.rentals (name, place, what, note, tel/tel2/
  mail/url/prices/map), rendered by _swRentals(); English by position in texts.en.json. Sources: the shops' own sites,
  cervinia.it, lovevda.it rental database. Prices for snowshoes / cross-country are rarely published: check each season.

## Set up on 23.12.2026 (Shabbat preparations, daf yomi)
- _dafYomi(date) / _dafLine() in index.html work out today's daf yomi locally (cycle 14 from 5.1.2020, 2,711 dafim,
  DAF_T; checked against the published schedule). Shown in the Shabbat-in-the-apartment text (.daf-now), the packing
  list and the new checklist "✨ ערב שבת בדירה" (CHECKLISTS k 'erev': fridge light, hot water, wine/grapes, Havdalah).
- The kosher panel has "יודע על משהו?" -> shabTip() opens the contact form with the subject "שבת וכשרות" (Yossi:
  readers' Shabbat and kashrut arrangements get published). Fish tip (skin with scales) is in kosher.cervinia_tips.

## Set up on 23.12.2026 (Italian page: "Cervinia oggi")
- /it/ has a "Cervinia oggi" box (road SR46, lifts, runs, Zermatt, temperature) for the searches "cervinia oggi" /
  "strada per cervinia oggi" (Yossi). tools/snow_report.mjs rewrites the text between <!--OGGI--> and <!--/OGGI--> each
  morning (so Google reads it), sets /it/'s sitemap lastmod and pings IndexNow; the page's own script refreshes the
  figures from the latest reading. Title and description carry "oggi" and "strada". Edit the box in snow_report.mjs.

## Set up on 23.12.2026 ("who brings what", shared with a friends group)
- The lists' tabs end with "🤝 מי מביא מה" (CK.cur 'group', _gpHtml / _gpLoad / GP in index.html): one list per friends group
  (the map's groups), each line with the member who brings it; any member adds, takes, marks packed, deletes. A deleted line
  stays crossed out with who deleted it and can be brought back (Yossi). SQL: supabase/sql/cl_group_pack.sql (functions only,
  the table is closed; Yossi runs it). Until it runs, the tab says the list is not active yet.
- Assistant by voice (23.12, Yossi): 🎤 #ask-mic in askModal, askMic() with the browser's SpeechRecognition (he-IL / en-US),
  shown only where the browser has it; the question goes when the speaker stops. GoatCounter event ask/voice.

## Set up on 23.12.2026 (timeline, observant switch)
- The lists' first tab "🗺️ ציר זמן" (CK.cur 'time', TL_STEPS / _tlHtml in index.html): the trip in order by the dates of
  "תאריכים ותזכורות" (_td: go/back/ski) - flights, lodging, car, insurance, ski pass, gear, kosher food, who brings what,
  the lists of each day - each step with its date, a tick (localStorage tlDone) and a button opening the site's tool.
  A booking entered under free cancellation (_cx) ticks lodging/car. Yossi asked for this "timeline".
- "אני שומר שבת וכשרות" switch (localStorage ckRel, OFF by default - Yossi: most visitors don't keep mitzvot). Off hides
  the Shabbat, kosher-kitchen and prayer categories, the Erev Shabbat tab, REL_ITEMS lines of the other lists and the
  Shabbat/kosher timeline steps; REL_SWAP gives a plain wording. Hidden, not removed: the tick keys keep their places,
  so new list items go at the END of a category (and new categories at the end of PACK).

## TomTom budget (23.12.2026)
- TomTom's free tier is MONTHLY now: Traffic Incident Details 2,500 a month, Routing 20,000 a month (Yossi's dashboard).
  The old daily budget spent December's incidents by 14.12 (HTTP 403 since, road board dark). roads.mjs now calls
  incidents in Hebrew only (English from the category, CAT_EN), every 30 min 05-22 Italian time and every 3 h at night,
  drive times on the same rhythm, the 12 hours ahead every 6 h by day; after a 403/429 it waits an hour (failAt).
  About 2,300 incident and 14,000 routing calls a month. The page shows a road reading up to 200 minutes old.

## Set up on 23.12.2026 (ski-pass calculator for a group, fare picker look)
- The ski-pass calculator (#zc-fold, zcPlans) now counts the group: ZC.g per age band (ZC_BANDS, zcAdjG, _zcGroupRow).
  Every price is the group's sum (_zcGroupPrice); Baby/Over 80 ski free; the Zermatt supplement is the tariff's Adult
  price, or Junior for anyone under 16 (Baby too). A toddler with no paying adult gets a note (75% off, not in the sum).
- The calculator, the Wizz/Israeli-airline fare picker (.wz-pick, .wz-opt, .wz-ans) and every table of the "getting there"
  panel (_trTableHtml -> .tr-tbl, ✓ / — drawn as a green tick / faint dash) are styled by CSS classes after
  ".c-btn {" (Yossi: "not designed"), not inline styles.
- Flow (23.12, Yossi): roads.mjs also reads TomTom Traffic Flow Segment Data (own quota 20,000/month) at four points of SR46
  (FLOW_PTS: Antey, Buisson, Valtournenche, Avouil; zoom 10, FRC1-4 only) -> roads.flow / flowAt, same rhythm, ~4,600 a month.
  The road board shows them under SR46 (flowing / slow X km/h / closed), and with no incident reading it shows SR46 from
  the flow alone, so the board stays up when the incidents quota runs out.
- Panel chip strips on a computer (23.12): once scrolled past, the two-column strip folds into one sideways row
  (.toc-slim, a capture 'scroll' listener before scrollToSection); its bottom margin keeps the old height so nothing jumps.

## Set up on 23.12.2026 (finding the features, Yossi: "others don't know what the site can do")
- Home: #next-step under #whats-new, drawn by _nsRender: with trip dates, the timeline step that is due (TL_STEPS, same rules
  as the timeline tab) with "לפתוח", "כל הציר" and "🧰 כל מה שהאתר יודע לעשות"; without dates, "מתי אתה נוסע?" to the timeline.
  ✕ hides it for the day (localStorage nsOff). Timeline actions open from anywhere (openLists / openPlanner), and openLists
  takes 'time' and 'group' too.
- guidesModal is now "🧰 כל מה שהאתר יודע לעשות" (the old "כל המדריכים"): GUIDES gained the timeline, the lists, who brings
  what, the assistant by voice, sending today to the trip group and the Erev Shabbat list. A new feature gets a line there
  and in WHATS_NEW.
- Friends panel (map): a "🤝 מי מביא מה" button under the group row opens the group's shared list.
- 23.12 (Yossi): the timeline / next-step button says "פתח" (not "לפתוח"). The insurance step is "ביטוח נסיעות, סקי ורכב שכור"
  with a fold (TL_STEPS row field 10): add excess-waiver cover for a hire car, and both extensions can be bought for chosen
  dates only. The same is said in the insurance fold (#ins-body, "רק לימים שצריך") and in #car-musts.

## Set up on 23.12.2026 (demo films on the site, Yossi: "a picture is worth a thousand words")
- DEMOS / playDemo / _demoBtn (index.html): short Hebrew films in media/<k>-demo.mp4 (+ .jpg poster, 720x1280, ~0.4-1.2 MB):
  nav (navigation on the mountain, filmed on the live site with ?sim=1 in an iframe; the night closures hidden for the film; button in geoHelp), zermatt + zermatt2 (1: the crossing - forecast panel, link stats, group calculator; 2: back in time - "אספיק לחזור", time in Zermatt, last rides, lifts only, wind warning, a night in Zermatt; both buttons in #zf-demo; DEMOS[k].next puts "▶ הסרטון הבא" under the player and the films' end cards name each other - Yossi: every Zermatt film ends by pointing to the other), timeline, group (who brings what), car (photographing the hire car, with the pick-up/return comparison), ask, road, finder (the ski finder; button #sf-demo in skiFinderModal), timeplan (planning by time; button in the time panel's help and in geoHelp), stay (the apartment enquiry letter; #ls-demo in localStayModal), lists (the trip lists and Erev Shabbat; #ck-demo above the copy/print buttons), snowwalk (#sw-demo in snowWalkModal), cost (25.12, the cost calculator: example, own figures, rows, save-or-splurge ideas, a flight price; #cost-demo in costModal), alerts + contact (24.12, a series linked both ways: 1 the alerts - the strip, automatic notices, the 📢 panel, posting, a report from the navigation, push and its topics, iPhone, the menu; 2 contact - WhatsApp, the form and its templates, "יודע על משהו?", the forum, new post, replies, "still unanswered"; buttons #al-demo in alertModal and #cf-demo in contactModal; filmed with local Playwright, mocked alerts, the real forum posts of 24.12), navset (navigation settings, film 2 of the navigation; nav.next/navset.next point at each other, button #gs-demo at the top of the settings sheet and in geoHelp; Yossi 24.12: films on one subject are a series linked both ways);
  friends: re-made 24.12 (9:16, 61 s: a new group, inviting, joining, sharing for a chosen time, friends on the map, the group panel, a meeting point with "a fair place for all", replies, "קח אותי"), filmed on the live site with _frRpc mocked. "▶ סרטון הדגמה · X שניות" sits in the timeline tab, the "מי מביא מה" tab, the car-photo
  sheet, askModal (#ask-demo) and under the road board; guidesModal has a section "🎬 סרטוני הדגמה". Hebrew site only
  (none on the English site). The films are made in the chat (Playwright shots + ffmpeg); a feature change that shows in a
  film means a new film. The same films go to the Facebook page as Reels.
- Car photos, differences (23.12, Yossi: "not a verdict, for attention"): in the compare tab _csDiffAll compares each
  pick-up photo of a part with the return photo of the same place (first with first, second half with second): crops by
  _csCropOf, 160 px grey, light and dirt evened out (_csDfDetail), lined up by a shift of up to 8 px, change divided by
  how busy the place was (a smooth panel counts, snow/background less), blobs over mean+5 SD. Up to 3 red circles on the
  return photo, a line per part ("מקום אחד לבדיקה" / "לא נמצא הבדל בולט. זה לא אומר שאין.") and a lead text saying it is a
  hint. Tuned on the Gemini test car (vid/car: front/front_ret, lside/lside_ret) and on a re-shot with no damage (no mark).
- The films are also reached from the side menu ("🎬 סרטוני הדגמה", he-only, smGo('demos')) and from a help question at
  the end of help.faq (go 'demos'): openDemos() opens guidesModal at #gd-demos.

## Set up on 25.12.2026 (quick access, Yossi: "many small features")
- The bottom bar #tabbar (Yossi, 25.12; dark like the header, fixed; a centred dock on a computer): 🧭 navigation, 🗣️ targumon
  (Hebrew only), ⚡ quick access - round, in the middle, 📢 alerts (#tb-badge mirrors the unseen count in updateAlertBadge),
  ☰ more (side menu). It replaced the floating #alert-fab (hidden by CSS) and the hero's navigation button (removed: twice was
  too much); on a phone the hero's last row is three equal tiles (#hero-right grid: Zermatt light, 4-day forecast, link forecast,
  emoji above the words). body has padding for it; #version-badge, #why-banner, #pwa-banner, #chn-bar, #offline-bar sit above it.
  A new floating thing at the bottom must sit above it too. Footer (25.12): dark grey, the two WhatsApp links small in one row
  (.wa-row), the guides in one row that scrolls with a ◀ button (#fg-arrow) instead of the "more" toggle.
- ⚡ opens quickModal, drawn by quickOpen() from QUICK (index.html):
  three groups - on the mountain now (back from Zermatt, I have an hour, till the lifts close, friends, Zermatt forecast,
  emergency), village and the way (targumon - Hebrew only, assistant, send today to the group, the road, car photos,
  transport, the Bologna community's barcode scan of the Italian kosher list and the ARI products fold (kosherItaly) - Yossi: Italy before Switzerland, Erev Shabbat - only with ckRel or on Thu/Fri), getting ready (who brings what,
  timeline, lists, the cost - last, Yossi: planning, not of the moment). Alerts stay OUT (they are on the home).
  quickGo counts GoatCounter event quick/<g>-<i>. A new small tool used on the spot gets a tile here.
- manifest.json "shortcuts": a long press on the CerviniaLive app icon offers the targumon (/targumon/?listen=1).

## Set up on 24.12.2026 (תרגומון, Yossi: "stuck on a word in English")
- /targumon/ is a standalone page (own manifest, sw.js, icons; installable as "תרגומון", opens listening when started from
  the home-screen icon). Mic (SpeechRecognition he-IL) or typing -> tf-translate kind "word" -> the English word (or the
  Hebrew, the other way), a second option, how to say it in Hebrew letters, an example; spoken with speechSynthesis
  (en-US, 🐢 slow). Last 24 words in localStorage tgHist. Linked from GUIDES ("מיוחדים"); its WHATS_NEW line is parked at 2099 until Yossi has checked it works (24.12: a new feature reaches the home's "what's new" only after he checked it).
- The mic (Yossi, 25.12, after it failed on his phone): nothing listens by itself on opening (not from the icon either).
  Blue = waiting; a tap = red, the box emptied; continuous recognition with interim words; 2 s of quiet after the words ->
  it stops and translates by itself; 8 s with no word -> "לא שמעתי כלום"; then blue again. Every start has its own number
  (micSess) and an old recogniser's events are ignored - they used to switch a new one off ("one tap did nothing, two did").
  On Android the last result holds the whole phrase (it repeats the earlier words), elsewhere the results are joined.
- Languages (Yossi, 27.12): the Hebrew page has a switch "לאנגלית / לאיטלקית" (TO, localStorage tgTo); the English page
  (?lang=en, or the site's cl_lang) goes English <-> Italian only (UI 'en', words in tgHistEn, mic en-US). The request
  carries to/ui; tf-translate picks wordPrompt / wordPromptHeIt / wordPromptEnIt and answers dir he-en, en-he, he-it,
  en-it, it-he or it-en; the voice follows the target (LANGV). The bottom bar shows it on the English site too ("Italian").
- kind "word" (80 chars in, 260 tokens out) is in supabase/functions/tf-translate/index.ts; Yossi deploys it from the
  Supabase dashboard. Until then the page says "התרגומון עוד לא פעיל בשרת".
- "👂 הקשבה רציפה" (24.12, Yossi): continuous SpeechRecognition rounds (WAKE in targumon/index.html); a phrase with
  "תרגם לי ..." (TRIG_RE, sent whole) or "תרגומון" sends what follows it, or the next phrase within 9 s; listening pauses while the answer is spoken; it shows that it hears (Yossi, 25.12): a green dot breathing on the button, red and beating while someone speaks (onspeechstart/onspeechend), the words as they come in #heard ("שומע: ..."), and "✓ שמעתי: ..." when a phrase is sent; a screen
  wake lock. Only while the page is open and the screen on - a web page cannot listen in the background (said on the page).
- Router (24.12): _skiFoot no longer counts a climb on a join within 300 m of a lift's end or of a start at a station (station exits: the map gave MGP's exit +63 m, and Zermatt -> Testa Grigia had no route above blue, so "אספיק לחזור מצרמט?" said "לא הצלחתי לחשב"). TP.zermatt says the way back is shut when only live closures block it. selfcheck "router: Zermatt and Cervinia stations reach each other" routes every station of Cervinia/Valtournenche/Zermatt to and from Breuil, Zermatt and Testa Grigia (black level, all open) and Zermatt -> Testa Grigia at red: a router change must keep it green.
- Car hire booked from Israel (24.12, Yossi): transport group "car_il" (after "car") - a table of Auto Europe, Ofran, Albar: excess waiver, additional driver, cancelling. From each company's own terms page (verified_urls.json), Dec 2026 - check each season. Eldan has no rentals abroad on its own site (24.12).
- Car codes (24.12, Yossi): transport group "car_codes" (after "car_il") - ACRISS letters (acriss.org expanded matrix) with a picture per size in img/cars/car-*.jpg (one Gemini grid, cut in eight; "AI illustrations" said under the table). Example models, seats and bags from an Auto Europe search for Malpensa (Dec 2026), as Yossi asked.
- Lessons panel (24.12, Yossi): fold #les-cancel = texts.json lessons.cancel (English in texts.en.json): per school, what
  happens on your cancellation, bad weather and closed lifts (Cervino and Ride'em share one regolamento; Breuil has its own
  lesson-policy), Snowcare (bad weather excluded per its policy document), ski insurance for a full closure, independent
  instructors. From the schools' own regulations, Dec 2026 - check each season.
- Damage marks on a drawing (24.12, Yossi): fold "🎯 סימון מכות על שרטוט הרכב" in the car-photo pick/return tabs (CSD, CSD_VIEWS,
  _csdHtml/_csdDraw/_csdTap/_csdSheet). Tap = numbered dot (pick red, return purple; return shows pick dots faded), time and an
  optional note; kept in localStorage carShotMarks (cleared with the photos). Drawn in the compare tab (#csd-all), in "the whole
  car in one picture" (a row after the first) and as car-marks.png in the ZIP. img/cars/diagram.png is Yossi's Gemini drawing;
  CSD_VIEWS boxes are its five views in that picture's pixels - a new drawing needs new boxes. Not in WHATS_NEW until Yossi checked it.

## Set up on 26.12.2026 (Play testing weeks, TEMPORARY)
- Opened from the Google Play app (?app=android2 or referrer android-app://il.co.cervinialive; _inPlayApp / _playAppMark):
  the header clock (#local-clock-time) turns green, a green line "✓ נפתח דרך האפליקציה מ-Google Play" heads the side menu,
  and the version badge gets "✓ app". Testers use it to know they are in the app (Play counts only the app). Remove after
  production access is granted, with Yossi's OK.

## Set up on 27.12.2026 (arrows and toggles, Yossi: "always do it this way")
- A list that scrolls sideways gets sxArrows(list) (index.html, by the footer guides): a round arrow on each side, drawn like
  the list's chips (drawn chevrons - a text arrow gets mirrored in RTL), shown only while there is more that way; the edge
  fades only on that side. The list's parent must be position:relative. The footer guides use it; use it for every new one.
- A button that opens something closes it on a second tap. The bottom bar: tbToggle('menu' | 'quick' | 'alerts'); while a
  window it opened is up, body.tb-front keeps the bar above it (the window gets bottom padding).
- Phone "more readings" button (#bar-more-btn): words centred (padding both sides for the share icon), a drawn chevron in a
  small circle that turns over, "פחות נתונים" when open; with the resort shut (.bm-shut) only "עוד נתונים" beside the red mark.

## Set up on 27.12.2026 (travel insurance compared, Yossi)
- Preparation pane: fold #ins-cmp "ביטוח נסיעות: השוואת מחירים מאתרי החברות" (Hebrew only), after the winter-sports fold: live quotes
  taken on each insurer's own site on 27.12 (Harel, Phoenix, Migdal, Clal, PassportCard, AIG; one traveller aged 63, Italy, 6 days),
  base + winter sports, the hire-car excess waiver (limit / price), age bands (jump at 61; extensions cost the same at any age),
  PassportCard's pay-on-the-spot card against the others' app refunds. openInsCmp() opens it (car card #car-musts link, GUIDES, site search).
  Redesigned 27.12 (Yossi: an age of 63 looked odd): a switch "גיל 25 עד 60 / גיל 61 עד 70" (insAge) between two tables (.ic-tbl, CSS before
  .prep-h), live quotes for age 31 (a family member, with his consent) and 63; rows sorted by base + winter sports; the lowest in each column green.
- Insurance calculator (27.12, Yossi) at the top of #ins-cmp (#icc, insCalc / insCalcInit): dates (prefilled from tripDates), travellers
  up to 60 / 61-70, ski days, car days, the contract's excess, cancellation / luggage, and an offer of one's own -> each company's price
  from texts.json cost_ref.ins_usd.co (per-company daily rates of the live quotes; null = not checked), with a link to its own site
  (verified_urls.json; GoatCounter event ins/<k>). What covers all that was asked comes first; the timeline's insurance step opens it.
- The cost calculator has a row "ביטוח נסיעות" (_costIns) from texts.json cost_ref.ins_usd (USD a traveller a day). The fold and
  cost_ref.ins_usd hold the same figures: change both together. A scheduled task re-checks the prices monthly and emails Yossi.
- The cost film (media/cost-demo.mp4) was made before this row: re-make it when Yossi asks.
- tf-translate: SKI_GLOSSARY (exact Hebrew = Italian = English ski words) goes into both Italian word prompts. Deployed by Yossi 27.12 (seggiovia -> רכבל כסאות checked).
- Targumon phrase reading (27.12, Yossi: "be forgiving"): readAsk() in targumon/index.html takes a language said in the phrase
  ("תרגם לי לאיטלקית ...", "... באנגלית", "איטלקית: ...") - the last one named wins and the switch TO follows it - and takes out the
  language word and a leading "תרגם/תתרגם/תרגמי/תרגמו (לי/לנו)". TRIG_RE no longer needs "לי". Page title "תרגומון · תרגם לי" (both languages).

## Set up on 28.12.2026 (snow chains, car and lodging search tidied, Yossi)
- chainsModal "⛓️ איך מרכיבים שרשראות שלג" (#chains): texts.json chains (videos, before/steps/drive/remove, sources), renderChains().
  Videos: zLpjLfwZZZM (Hebrew, כל-נגרר) and 7CPVDbfn0Ow (Les Schwab, quick-fit); the site's language first (field lang).
  openChains() / _chainsBtn() (orange .chn-btn) sit in #car-musts, the road fold, the parking tips, the road board's
  hard-conditions note, the transport card's car and winter groups, the "on arrival" list, the timeline (step 'chains',
  3 days before), quick access, GUIDES and site search. Wherever chains come up, link the guide.
- Car search order: form -> search -> results -> #car-musts -> picked desks (#rec-cars) -> "maybe no car?" -> Dereh Haski
  (#car-dh, _carDhRender). The picked desks follow the form's airport select and "automatic" box (no second set of buttons).
- Lodging search: budget, kitchen and the map's size ("radius" - it only sets the Stay22 map's zoom) are folded in
  .stay-more; the results come right under the search button.
- Sample dates: stays/cars-update.mjs move the sample a month on a week before it; if the jobs stop, _recPast() hides the
  sample cards once their first day has come. Both jobs now merge only their own keys into main's newest data/rec.json
  (scripts/rec-merge.mjs) - stays.yml failed every other day on a rebase conflict with cars.yml.
- 28.12 (v19.320): the chains guide shows the written steps first (framed ol.chn-steps), then drive/remove, then the videos -
  there may be no signal for a video on the road up. Preparations: insurance has its own group "🛡️ ביטוח נסיעות" (calculator
  and comparison first, then the winter-sports fold); the Shabbat signpost is last. Plural texts ("בדקו", "שלכם") are left
  as they are for now: Yossi will have them changed to singular in one go, later.
- 28.12 (v19.321): sign-in looks the username up exactly (cl_login_email is case-sensitive), so supabaseLogin trims it and
  tries the usual casings ("yossi" -> "Yossi"); a failed lookup says "could not check", not "no such user".
  "Getting there" groups open sections (texts.json transport.groups[].section -> .grp-sec): the flight and the airport,
  without a car, by hire car; airport_stay moved up beside the flights. parkingModal's tabs and the lodging guide's chips
  leave room for the close/link buttons (.park-tabs, #lodgingModal .panel-toc).
- Targumon (28.12, Yossi: "it does not translate short sentences"): kind "word" takes a whole sentence (200 chars in,
  450 tokens out; the three word prompts translate a sentence whole, never cut to a word); "סקיפס" is in SKI_GLOSSARY
  (it came back as "Skype"). Long answers get .w.long. Yossi deploys tf-translate.
- 28.12 (v19.322, Yossi): skipassModal - the buy-online buttons sit under the price list (.sp-buy); "לכמה ימים לקנות פס?"
  shows its first two items, the rest fold in .sp-more; the keycard note folds (#skipass-keycard-fold, its bold first line
  becomes the summary). Lessons: #les-cancel moved out of the private tab, above the schools. Rental shops: _rentCompact()
  (first openM of rentalModal) folds each card's description and hours under "פרטים ושעות" (.shop-more); name, address,
  phone, coupon and buttons stay in view. A new shop card keeps the shape: info div = address<br>phone<br>the rest.
- 28.12 (v19.323, Yossi): rental cards carry small signs under the name (RENT_TAGS by shop name, .shop-tags; .st-w orange =
  caution, .st-g green = open straight through). Facts: the card text, the shops' own sites (snowboards: Genzianella and
  Cretaz only; not Cervinia Ski Service - Yossi never saw boards there - nor Adriano) and Yossi's own knowledge: skiing to Cervinia Ski Service's door; Noleggio Cretaz is only "near the lift"
  (not "opposite the chairlift": a stream lies between - Yossi wants no more detail than that). "מהרכבל", not
  "מהכיסאות". Arrows in Hebrew point LEFT for "forward / open" (◂ ‹ ←), right in English: check every new fold/link.
- 28.12 (v19.324, Yossi): piste cards - one row of small buttons "🧭 נווט · ⛷️ Mapy · 🗺️ מפת האתר · 🚩 התחלה: <station>".
  Shabbat times: the table shows 7 days; the next 7 fold under "השבוע הבא" (.zm-next / .zm-more, a second tap closes).
  Map viewer: the reset button says "↺ איפוס" (it said "100%" beside the 100% label).
- 28.12 (v19.325, Yossi): around cards fold hours, price, children, start and way back under "פרטים ושעות" (.shop-more);
  what it is, the drive, the warning and the links stay. Arrival planner: "מה האפשרויות" (#ap-go) is dim (.ap-dim) until a
  date and time are in for one direction (_apGoState); the line under it says "ניתן למלא רק כיוון אחד" (Yossi's words).
  Targumon: #autonote under the translate row, Yossi's words: "כשמפסיקים לדבר, התרגום מופיע אחרי כשתי שניות".
- 28.12 (v19.326, Yossi): under the green line, a blue button #app-fb "✍️ כתוב לנו משוב ב-Google Play" opens the app's Play page
  (only inside the app, temporary like the mark). Play keeps one private feedback per account (it can be edited).
- 28.12 (v19.327): flag emoji typed in texts.json (huts on the Swiss side, La Thuile, France, Italy Car Rent) showed on Windows as
  bare letters. They now draw from a font: fonts/flags.woff2 ("CL Flags", Twemoji Country Flags cut to CH/IT/FR/IL, 6 KB,
  unicode-range of the flag letters only; first in body's font-family; credit line in the sources panel). A flag of another
  country needs a new cut (pyftsubset, see the comment above body's CSS). Inside index.html the drawn <svg class=fl-xx> rule
  still holds (validate). Ski areas: "ליום אחד" and "כחלופה לחופשה כולה" in "מה עדיף ולמה" are folds (.ska-fold).
  Sport Center boot fitting moved from the medical box to rentalModal, a fold "🥾 נעל לוחצת?" under the all-shops list (Yossi).
- 28.12 (v19.328): zermattStayModal's risk box (first, as Yossi set on 13.12) keeps the risk, the cost of a taxi from Täsch,
  Shabbat and flexible booking in view; how to book a transfer or a local taxi folds under "איך מזמינים הסעה או מונית" (.zs-more).
- 28.12 (v19.329, Yossi): seasonModal "📊 העונה יום אחר יום" - per winter (tabs), tiles (days the crossing opened, runs and lifts open
  on average, our forecast right X%), how many days nearly all / most / a quarter to a half / under a quarter of runs and lifts were open,
  and a strip per month (crossing, runs, lifts, forecast right/wrong); a tap shows the day. Data: data/season.json, written daily by
  tools/season_stats.mjs (a step in link-stats.yml): readings 9:00-15:00, best reading of the day, winter only; runs/lifts against the
  season's full count; the forecast is Open-Meteo's ridge forecast made a day ahead (Previous Runs API) through ZL_OPEN, read from
  index.html - a refit counts there too. Opened from the Zermatt forecast panel, the runs panel, the ski-pass crossing paragraph
  (_lksHtml), GUIDES, site search and #season. Not in WHATS_NEW until Yossi checked it.
  Timeline (same version): a first step "plan" (when, for how long, the budget: openWhenToGo + the cost calculator), ticked by
  itself once dates are in; with no dates each step says how far ahead it comes (_tlRel) under a "this is how a ski holiday gets
  ready" box (.tl-sample), so the timeline is a full sample to tick even without dates.
- 28.12 (v19.330, Yossi): season panel - runs and lifts averages count the full season only, 15.12-15.4 (before it the resort is still
  opening runs, after it closing them; those days stay in the strips and counts); a green line "when the forecast said almost certain
  (85%+), the crossing opened on X of Y days" with the misses' dates. Timeline step 'car' is "רכב או הסעה" and opens "הגעה" (a car-search
  link in its note).
- 28.12 (v19.331, Yossi): chains guide, "באיסוף הרכב": if the hire company charges a lot for chains, buy a set of your own (it serves
  later holidays too); Hertz's "Oneri Allestimento Neve" can be turned down at pick-up (its own page, verified_urls.json). No kit prices.
- 29.12 (v19.332, Yossi): wherever the site says when to stop skiing on Friday (the kosher panel's "לסיים את יום שישי מוקדם",
  the topic-page answers in tools/topic_faq.py), it adds: that holds when the cooking and every preparation for the meals were done
  on Thursday or Friday morning; otherwise stop a lot earlier. And it is for a flat in Cervinia: elsewhere add the drive (Valtournenche ~20 min).
- 29.12 (v19.333, Yossi): no-liability line in the footer (.foot-terms) + termsModal "📜 תנאי שימוש" (#terms; openTerms()); a strip
  #terms-bar above #whats-new "השימוש באתר כפוף לתנאי השימוש ☐ קראתי ואני מסכים" until ticked (localStorage termsOk; GoatCounter
  terms/agree) - in the page, not floating, and it blocks nothing. Webcam full view moves to <body> when opened (it stayed inside the
  window with two × showing - Moti Wieder, Play feedback 28.12).
- 29.12 (v19.334, Yossi, after an outside review): the mountain's state in words INSIDE the bar (Yossi: not a separate line, no
  red "closed" before the day starts): the phone's "more readings" row says "🌅 נפתח היום ב-08:00" / "🌙 נסגר להיום · מחר ב-08:00"
  (#bar-more-closed, light grey), the computer's hours badge "עוד לא נפתח" / "נסגר להיום" (#bar-closed-notice, grey); _mtnState.
  The counts' colours stay as they were (selfcheck). The bar's loading placeholders are "…", not "--". Runs panel: a line per area for the snowpark and
  walking paths the official count includes (41 on the home vs 38 listed). The weather panel's feed date in Hebrew (_feedDate).
  whats-new skips the timeline item while the next-step card shows.
  Two homes: homeMode() 'mtn' on a ski day (trip dates, ski day to the day before going home) or after "⛷️ אני על ההר עכשיו"
  (next-step card, GUIDES; localStorage homeMtn = today in Rome; "🏠 מתכנן מהבית" sets homeHome). In 'mtn' (body.mtn-mode): the
  morning card #morning (_morningHtml: go now? / Cervinia runs and lifts / Zermatt link / ridge wind / village and top temperature /
  webcams, navigation, quick), next-step and whats-new hidden, the on-holiday group before the getting-ready one.
  Also 'mtn' when the phone is within 40 km of Cervinia - only where location was already allowed (permissions 'granted'),
  never a prompt (_nearMtnCheck, localStorage nearMtn = today). The card's top line is a statement ("ההר פתוח ורוב..."), not "כן".
  Yossi will say on the mountain what is missing. In WHATS_NEW (k "morning", from 29.12, Yossi) - a reminder to check it on the
  mountain is emailed to him on 8.1.2027.
- ARROWS (29.12, tested): ‹ and › are bidi-mirrored - in Hebrew text "‹" SHOWS as "›" (pointing right). Hebrew "forward / open"
  arrows are ◂ (not mirrored); English ▸ or ›. "‹ חזרה" stays (it shows as a right-pointing "back", which is right in Hebrew).
  Every Hebrew ‹ that meant "open" was changed to ◂ on 29.12.
- 29.12 (v19.336, Yossi: names must say what it is): the 'mtn' home is "⛷️ מסך יום סקי" (with a line "רק מה שחשוב על ההר. כל השאר
  נמצא במסך הבית המלא."; not "מסך הבוקר" / "מצב ההר עכשיו"); the ⚡ Quick group is "כלים לשימוש על ההר" and its last tile (flag
  'mode') says "מסך מקוצר ליום סקי", or "חזרה למסך הבית המלא" while it is on. The card's button "🏠 למסך הבית המלא"; under the card
  "המסך הזה נפתח אוטומטית בימי הסקי שלך (...)" with a button "בטל פתיחה אוטומטית" (homeAutoOff, localStorage
  homeAuto=off; choosing the screen again turns it back on).
- 29.12 (v19.337, Yossi): the chains steps follow his own order (texts.json chains.steps, English by position): lay out, cable behind the
  wheel with an end out each side, ends joined at the top, above the axle, behind the tyre (the hoop stays behind the tyre), chains pulled forward over the
  outer side (the bottom stays behind), hook at the top, the toothed strap at the bottom through the right tensioner and pulled
  left, then through the loop on the left and fixed to a far link; drive about 50 m and tighten again.
- 30.12 (v19.338, Yossi): chains step 5 ends with "התוצאה:" (the hoop goes round the axle on the inner side, close to the tyre; the
  chains cover the outer side). snowchains.com's all-kinds guide is a full-width button (.chn-allbtn, chains.more_btn/more_url)
  above the two videos. Buttons and fold titles now use text-wrap:pretty, not balance: a wide start-aligned button had its two
  balanced lines cut at the middle with the other half empty (Yossi). Headings keep balance.
- 30.12 (v19.339, Yossi): Zermatt forecast "the days ahead" - before the lifts open (_zermattNow 'BEFORE') today's row no longer shows
  the night's "סגור" but "⏳ ממתין לעדכון · תחזית: <band>" (it read "closed" at gusts of 55 while tomorrow at 72 read "unlikely").
  .zl-bar wraps, so the gusts go under a long verdict instead of being cut.
- 30.12 (v19.340, Yossi: "the whole site"): every fold title (<summary>) has one shape - _sumFix() (script after sxArrows) wraps a
  leading emoji or svg in .sum-ic (the title's full height), the words in .sum-t, drops a typed arrow at the end and adds class
  sum-x; CSS draws the arrow at the far end, mid height (left in Hebrew pointing left, right in English; open = down). A
  MutationObserver does the same for summaries drawn later or rewritten by the language switch. A bare "more" link (no box)
  gets .sum-in: inline, the arrow right after the words. Opt out with class sum-skip; summaries holding a button are skipped.
  Do not add ::before/::after arrows to new folds - the shared one is drawn for all.
  Chains: the snowchains.com button says "אתר עם סרטוני הדרכה לכל סוג שרשרת (באנגלית)" (Yossi: it is a site, not a video).
- 30.12 (v19.340, Yossi): the same shape for buttons - _btnFix() (beside _sumFix): a block-level button that starts with an emoji
  gets .btn-ic (full height) + .btn-t, a typed arrow at the end goes to .btn-arr (far edge, or beside the words when centred).
  Skipped: inline buttons, buttons side by side in a flex row (tabs, chips), buttons already flex/grid, ones with svg/img
  inside, #tabbar; opt out with class btn-skip. Zermatt today-row before opening: two lines, "⏳ ממתין לעדכון · לפי התחזית:"
  on top, the verdict and gusts under it (.zl-bar2).
- 30.12 (v19.341, Yossi: "the main thing is more users"; from the usage analysis in /home/claude/analytics): the English pages
  are written in English: build_en.bake_en() does at build time what _i18nStatic() did in the browser (data-en -> content,
  data-en-* -> attributes, data-en-done), for /en/ and every /en/<topic>/ page (Google's snippets showed their Hebrew, and they
  ranked low in English). Checked: the rendered page is the same as before. Markup added by code is still translated on arrival.
  One notice at a time on the home: the terms strip until ticked, then "what's new", then the next-step card (_termsOk, _nsRender).
  Titles for searches seen in Search Console: "Cervinia Ski Pass Prices 2027 (2026/27 Season)", "סקי פס בצ'רוויניה 2027",
  "Cervinia Airport: ...", "Northern Italy Ski Resorts: ...", "Cervinia Ski Lessons and Ski Schools: ...", "Cervinia Webcam Live: ...".
- 30.12 (v19.342, Yossi, from the other chat's proposal): lodging guide group "🏨 המלונות המוכרים בכפר" (texts.json lodging_guide group id
  'hotels', after 'types'; English at the same place in texts.en.json): Valtur Cervinia Cristallo first, then Hermitage, Saint Hubertus,
  Excelsior Planet, Bucaneve, Sertorelli. Each a small fold (.htl): Latin name, Hebrew name / alias, stars; where (lifts, ski in/out,
  shuttle), what it has, who it suits, a link to its own page (verified_urls.json). Facts only from the hotels' own sites (stars of
  Saint Hubertus and Bucaneve from cervinia.it, said so); nothing on food; never "kosher". Two FAQ answers on /lodging/ (topic_faq.py)
  name them for Google. A new hotel: same shape, its own site only.
  Map (same version, Yossi: "to see what is more or less ski in / ski out"): the group's first note is .htl-map + legend; _htlMap()
  (beside _groupsHtml) builds a Leaflet map (_geoLib) when the fold opens: OSM + OpenSnowMap pistes tiles, numbered hotel pins
  (HTL_PTS, OpenStreetMap points checked 30.12) matching the numbers on the folds, 🚡 lift stations from SV_LIFTS; a tap on a pin
  opens that hotel's fold. A new hotel needs a line in HTL_PTS in the same order.
  Prices (same version, Yossi): stays-update.mjs reads each hotel's own Booking page (HOTELS slugs, bookingMin, couple, the
  sample stay) -> rec.json "hotels" {slug: EUR for the whole stay} (rec-merge.mjs merges the key; a hotel without a price is
  left out, never fails the run). _htlPrices() writes under each hotel "לזוג, <dates> (5 לילות): €X בבוקינג, נבדק <day>"
  and a Stay22->Booking link for the reader's own dates (HTL_PTS[i][4] = the Booking slug). The hotels' own booking engines
  are not read (each is different and fragile), so there is no own-site comparison.
- 31.12 (v19.343, Yossi: "do all the fixes" for Google): hreflang x-default now points at the English page (root and every topic
  page) - a Dutch/Italian/German searcher gets English, not Hebrew. Titles with "2027" (people search "2027", not "2026/27"):
  the Hebrew home "צ׳רוויניה לייב · מה פתוח היום, סקי פס 2027" (selfcheck: up to 42 characters, the name once), the English
  home "Cervinia Live: Lifts Open Today, Ski Pass Prices 2027, Snow and Webcams", lessons (he/en). /targumon/ is in the sitemap.
