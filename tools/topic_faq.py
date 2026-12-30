"""Questions and answers for the topic pages (tools/build_topics.py).

Each topic page answers, in a few lines, the questions people type into a
search engine - the words they use - above the full panel, with the same
answers in a schema.org FAQPage block. Everything here is what the panel
itself says (checked against it, 8.12.2026); a fact that changes - a price,
an hour - is said with its season or source, as the panel says it.
Answers are plain text with <b>; nothing else.
"""

FAQ = {
    'kosher': {
        'he': [
            ("יש אוכל כשר בצ'רוויניה?",
             "בכפר עצמו אין מסעדות כשרות, אין מאפייה כשרה ואין בית כנסת. יש בו סופרמרקטים (Cidac ליד חניון Baselli, ו-Crai ב-Via Carrel), "
             "ואפשר לבדוק בהם מוצרים מול רשימת הכשרות האיטלקית — באתר יש כלי לסריקת ברקוד מול הרשימה."),
            ("איפה קונים אוכל כשר בדרך לצ'רוויניה?",
             "<b>במילאנו</b> — ברובע הדרום-מערבי (Soderini, Washington, San Gimignano): מסעדות, מאפיות, קצביות ומכולות תחת השגחת רבנות מילאנו. "
             "<b>בטורינו</b> — ברחוב Via Galliari, ליד בית הכנסת. באאוסטה אין שום כשרות. הרשימה המלאה, עם כתובות וטלפונים, בעמוד."),
            ("מתי נכנסת השבת בצ'רוויניה?",
             "בחורף, בערך בארבע וחצי אחר הצהריים. בעמוד יש את הזמנים המדויקים לכל שבת, מחושבים לגובה הכפר (2,050 מ'), וזמני היום. "
             "ביום שישי כדאי לסיים לגלוש שעתיים וחצי לפני כניסת השבת, וזה כשהבישולים וכל ההכנות לסעודות כבר נעשו ביום חמישי או ביום שישי בבוקר. אחרת מסיימים הרבה יותר מוקדם. וזה למי שהדירה שלו בצ'רוויניה: מי שגר במקום אחר מוסיף את זמן הנסיעה, למשל מוולטורננש עוד כ-20 דקות."),
            ("יש מניין או סעודת שבת בצ'רוויניה?",
             "אין בית כנסת קבוע בכפר. בתקופות עמוסות ישראלים מתארגנים במקום למניין ולסעודות שבת — ההתארגנויות מתפרסמות בקבוצת הפייסבוק הישראלית של צ'רוויניה."),
            ("אפשר לקבל משלוח של מוצרים כשרים לכפר?",
             "כן — Kosher4U, שירות אירופי למשלוח מוצרי מזון כשרים. נבדק בפועל במשלוח לצ'רוויניה. כדאי להזמין מוקדם ולוודא מולם שהשירות פעיל ליעד."),
            ("מה להביא לשבת בדירה באיטליה?",
             "פמוטים, פלטה קטנה, מיחם או תרמוס, שעון שבת ופנסים. החשמל בדירה מוגבל בדרך כלל ל-3 קילוואט, כך שמיחם ופלטה יחד עלולים להקפיץ את החשמל. "
             "לפני שמשלמים כדאי לבקש מבעל הדירה מפתח רגיל ולברר איפה יש חיישני תאורה."),
        ],
        'en': [
            ("Is there kosher food in Cervinia?",
             "The village itself has no kosher restaurant, no kosher bakery and no synagogue. It has supermarkets (Cidac by the Baselli car park, and Crai on Via Carrel), "
             "and products can be checked against the Italian kashrut list — the site has a barcode scanner for it."),
            ("Where can I buy kosher food on the way to Cervinia?",
             "<b>In Milan</b> — in the south-western quarter (Soderini, Washington, San Gimignano): restaurants, bakeries, butchers and groceries under the Milan rabbinate. "
             "<b>In Turin</b> — on Via Galliari, by the synagogue. Aosta has nothing kosher. The full list, with addresses and phones, is on this page."),
            ("When does Shabbat start in Cervinia?",
             "In winter, at about half past four in the afternoon. This page has the exact times for every Shabbat, worked out for the village's height (2,050 m), and the day's times. "
             "On Friday, stop skiing two and a half hours before Shabbat - that is when the cooking and every preparation for the meals were done on Thursday or Friday morning. Otherwise stop a lot earlier. That is for a flat in Cervinia: staying elsewhere, add the drive, for example about 20 minutes more from Valtournenche."),
            ("Is there a minyan or a Shabbat meal in Cervinia?",
             "There is no permanent synagogue in the village. In busy weeks Israelis organise a minyan and Shabbat meals there — they are announced in the Israeli Facebook group of Cervinia."),
            ("Can kosher food be delivered to the village?",
             "Yes — Kosher4U, a European kosher food delivery service. It has been used for a delivery to Cervinia. Order early and check with them that they serve your address."),
            ("What should I bring for Shabbat in an Italian flat?",
             "Candlesticks, a small hot plate, an urn or a large flask, a Shabbat timer and torches. Flats usually have a 3 kW supply, so an urn and a hot plate together may trip it. "
             "Before paying, ask the owner for an ordinary key and where the light sensors are."),
        ],
    },
    'getting-there': {
        'he': [
            ("מה שדה התעופה הכי קרוב לצ'רוויניה?",
             "טורינו (Turin), כ-118 ק\"מ וכשעה ו-40 דקות נסיעה, אבל אין אליו טיסות ישירות מישראל. "
             "ממילאנו מלפנסה (Malpensa), שיש אליו טיסות ישירות, הדרך היא כ-171 ק\"מ, כשעתיים ורבע. "
             "ברגמו (Bergamo) רחוק יותר: כ-232 ק\"מ, כשלוש שעות ורבע."),
            ("יש אוטובוס ישיר משדה התעופה לצ'רוויניה?",
             "לא. האוטובוס של Arriva ממלפנסה מגיע עד Châtillon, וצריך להזמין אותו 24 שעות מראש. "
             "משם עולים בקו המקומי Linea Blu לצ'רוויניה, שעולה €3.30 ונוסע כשעה."),
            ("כמה זמן לוקחת העלייה משאטיון לצ'רוויניה?",
             "זה 27 ק\"מ של סרפנטינות. בחורף כדאי להוסיף כרבע שעה לזמן הנסיעה."),
        ],
        'en': [
            ("What is the nearest airport to Cervinia?",
             "Turin, about 118 km and an hour and 40 minutes by road, but it has no direct flights from Israel. "
             "From Milan Malpensa, which does, it is about 171 km, around two and a quarter hours. "
             "Bergamo is further: about 232 km, around three and a quarter hours."),
            ("Is there a direct bus from the airport to Cervinia?",
             "No. The Arriva bus from Malpensa goes as far as Châtillon and has to be booked 24 hours ahead. "
             "From there the local Linea Blu bus climbs to Cervinia: €3.30, about an hour."),
            ("How long is the drive up from Châtillon to Cervinia?",
             "It is 27 km of hairpin bends. In winter, allow about a quarter of an hour more."),
        ],
    },
    'skipass': {
        'he': [
            ("כמה עולה סקי פס בצ'רוויניה?",
             "לפי המחירון הרשמי לעונת 2026/27: יום למבוגר €{CV:1:Adult}, חצי יום €{CV:0:Adult}, 6 ימים €{CV:6:Adult}. לנוער (נולד אחרי {BORN:Junior}) יום עולה €{CV:1:Junior}. "
             "על הפס נוסף כרטיס (€{KEYCARD}) וביטוח (€{INS} ליום)."),
            ("ילדים גולשים בחינם?",
             "ילד שנולד אחרי {BORN:Baby} מקבל פס חינם, כשמבוגר קונה באותו זמן פס זהה לאותם ימים. בלי מבוגר — 75% הנחה. ההנחות לפי גיל ניתנות רק בקופה המאוישת, עם תעודה מזהה."),
            ("סקי פס בינלאומי לצרמט — כמה עולה ומתי כדאי?",
             "בעמוד יש את המחירון הבינלאומי המלא (Cervinia + Zermatt). המעבר לצרמט נסגר לפעמים ברוח — בסוף העונה שעברה, כמעט יום אחד מכל חמישה — "
             "ולכן לרוב כדאי לקנות פס בינלאומי ליום אחד ביום עם תחזית טובה, ולא לכל השבוע."),
            ("כדאי לקנות פס לכל השבוע מראש?",
             "פס של 6 ימים חוסך רק כ-12% לעומת ימים בודדים, ועל ימים שהמעליות סגורות אין החזר. לכן כדאי לקנות פס לימים עם תחזית טובה, ואת השאר בנפרד."),
            ("איפה קונים, ואיך מדלגים על התור?",
             "אונליין, במכונות האוטומטיות או בקופה. מי שיש לו כבר כרטיס (keycard) יכול לקנות אונליין ולהקליד את מספר הכרטיס — הפס נטען עליו והולכים ישר לשער. "
             "אונליין ובמכונות נמכר רק מחיר מבוגר."),
            ("כמה עולה סקי פס שכולל את צרמט?",
             "€{ZM:0:Adult} ליום, בפס בינלאומי שקונים בצד האיטלקי. מי שיש לו פס רב-יומי של צ'רוויניה יכול להוסיף בקופה "
             "יום בצרמט: €{ZADD:Adult} למבוגר ו-€{ZADD:Junior} לילד (Junior)."),
            ("מה המחיר לילדים, לצעירים ולמבוגרים?",
             "מחיר ליום: Junior (נולדו אחרי {BORN:Junior}) €{CV:1:Junior}, Young (נולדו אחרי {BORN:Young}) €{CV:1:Young}, "
             "Senior (נולדו לפני {BORN:Senior}) €{CV:1:Senior}. מגיל 80 גולשים בחינם."),
            ("האם צריך דרכון כדי לגלוש לצרמט?",
             "כן. כל מי שעולה לפלאטו רוזה וחוצה לשוויץ צריך מסמך נסיעה בתוקף."),
        ],
        'en': [
            ("How much is a ski pass in Cervinia?",
             "From the official 2026/27 price list: an adult day €{CV:1:Adult}, a half day €{CV:0:Adult}, 6 days €{CV:6:Adult}. A junior (born after {BORN:Junior}) pays €{CV:1:Junior} a day. "
             "Add the keycard (€{KEYCARD}) and insurance (€{INS} a day)."),
            ("Do children ski free?",
             "A child born after {BORN:Baby} gets a free pass when an adult buys an identical pass for the same days at the same time. Without an adult — 75% off. "
             "Age discounts are given only at the staffed ticket office, on ID."),
            ("The international pass to Zermatt — how much, and when is it worth it?",
             "This page has the full international price list (Cervinia + Zermatt). The crossing to Zermatt closes in wind — at the end of last season, nearly one day in five — "
             "so it is usually worth buying the international pass for one day with a good forecast, not for the whole week."),
            ("Should I buy a pass for the whole week in advance?",
             "A 6-day pass saves only about 12% against single days, and there is no refund for days the lifts are closed. Buy for the days with a good forecast, and the rest separately."),
            ("Where do I buy it, and how do I skip the queue?",
             "Online, at the automatic machines or at the ticket office. If you already have a keycard, buy online and type in its number — the pass is loaded onto it and you go straight to the gate. "
             "Online and at the machines only the adult rate is sold."),
            ("How much is a ski pass that includes Zermatt?",
             "€{ZM:0:Adult} a day for the international pass bought on the Italian side. With a multi-day Cervinia pass you can "
             "add a Zermatt day at the ticket office: €{ZADD:Adult} for an adult and €{ZADD:Junior} for a child (Junior)."),
            ("What do children, young people and seniors pay?",
             "A day costs: Junior (born after {BORN:Junior}) €{CV:1:Junior}, Young (born after {BORN:Young}) €{CV:1:Young}, "
             "Senior (born before {BORN:Senior}) €{CV:1:Senior}. From 80 you ski free."),
            ("Do I need a passport to ski over to Zermatt?",
             "Yes. Anyone going up to Plateau Rosa and over into Switzerland needs a valid travel document."),
        ],
    },
    'lodging': {
        'he': [
            ("איפה הכי זול לישון בצ'רוויניה?",
             "בתוך הכפר — בדרך כלל בשכונת Cielo Alto, שם גם הדירות מרווחות יותר באותו מחיר; גולשים ממנה לכפר ובחזרה. זול יותר מזה — העיירות בעמק, כמו Valtournenche, "
             "שיש בה מעלית לאותו אזור סקי. בעמוד יש השוואה של מחיר שבוע בין הכפר לעיירות, לזוג ולמשפחה."),
            ("באיזה אזור כדאי להתארח?",
             "מרכז הכפר (Breuil) — הכול בהליכה, אבל הכי יקר והדירות קטנות. Giomein — שקט, מעל הכפר ליד הגונדולה, עם עלייה תלולה ברגל. "
             "Cielo Alto — זול ומרווח, עם גלישה מהשכונה ואליה. הפרטים והמפה בעמוד."),
            ("דירה או מלון?",
             "דירה עם מטבח נוחה למי ששומר כשרות ולמשפחות. בעמוד יש מקומות שנבחרו לזוג ולמשפחה — ציון 8 ומעלה ובתקציב, עם מחיר אמיתי לשהייה — "
             "ומכתב מוכן לסוכנויות דירות מקומיות."),
            ("מה ידוע על מלון ולטור קריסטלו (Valtur Cervinia Cristallo) בצ'רוויניה?",
             "מלון 5 כוכבים בשכונת Cielo Alto, כ-2,000 מ' וכ-800 מ' ממרכז הכפר. מחדר הסקי מגיעים במעלית ובמסוע למסלול 16 (אדום) וגולשים לכפר, "
             "ויש גם הסעה בשעות קבועות. במלון ספא עם בריכה ובריכת ילדים, מועדון ילדים, חדרים משפחתיים וחניה מקורה בתשלום. לפי אתר המלון, דצמבר 2026."),
            ("אילו מלונות מוכרים יש בצ'רוויניה?",
             "בעמוד יש סקירה קצרה, לפי אתרי המלונות עצמם: Valtur Cervinia Cristallo ו-Hermitage (5 כוכבים), Saint Hubertus (סוויטות עם פינת מטבח), "
             "Excelsior Planet, Bucaneve ו-Sertorelli Sporthotel (4 כוכבים). לכל אחד: מיקום, מה יש בו ולמי הוא מתאים."),
            ("מה לברר לפני שמזמינים?",
             "חניה (הרחובות המרכזיים סגורים לרכב), המרחק מהמעלית עם מגפי סקי, האם יש מטבח, ולשומרי שבת — מפתח רגיל וחיישני תאורה."),
        ],
        'en': [
            ("Where is the cheapest place to stay in Cervinia?",
             "In the village — usually Cielo Alto, where flats are also roomier for the same price; you ski from it to the village and back. Cheaper still are the towns down the valley, "
             "such as Valtournenche, which has its own lift into the same ski area. This page compares a week's price in the village and the towns, for a couple and a family."),
            ("Which area should I stay in?",
             "The village centre (Breuil) — everything on foot, but the dearest, with small flats. Giomein — quiet, above the village by the gondola, with a steep walk up. "
             "Cielo Alto — cheap and roomy, with skiing from and to the door. The details and the map are on this page."),
            ("A flat or a hotel?",
             "A flat with a kitchen suits families and anyone who keeps kosher. This page has places picked for a couple and a family — score 8 and up, within budget, with a real price for the stay — "
             "and a ready letter for local flat agencies."),
            ("What is the Valtur Cervinia Cristallo hotel in Cervinia like?",
             "A 5-star hotel in Cielo Alto, about 2,000 m and some 800 m from the village centre. From its ski room a lift and a moving walkway lead to run 16 (red), "
             "which you ski down to the village; there is also a shuttle at set times. It has a spa with a pool and a children's pool, a kids' club, family rooms and covered parking (paid). From the hotel's own site, December 2026."),
            ("Which are the well-known hotels in Cervinia?",
             "This page has a short review, from the hotels' own sites: Valtur Cervinia Cristallo and Hermitage (5 stars), Saint Hubertus (suites with a kitchen corner), "
             "Excelsior Planet, Bucaneve and Sertorelli Sporthotel (4 stars). For each: where it is, what it has and who it suits."),
            ("What should I ask before booking?",
             "Parking (the main streets are closed to cars), the walk to the lift in ski boots, whether there is a kitchen, and, for Shabbat, an ordinary key and the light sensors."),
        ],
    },
    'flights': {
        'he': [
            ("לאיזה שדה תעופה כדאי לטוס לסקי בצ'רוויניה?",
             "לרוב למילאנו מלפנסה (MXP), כ-175 ק\"מ מהכפר, שאליה יש הכי הרבה טיסות מישראל. ברגמו (BGY) רחוקה יותר, כ-200 ק\"מ. "
             "טורינו (TRN) הכי קרובה, כ-100 ק\"מ, אבל אין אליה טיסה ישירה מישראל."),
            ("איך מוצאים טיסה זולה לצ'רוויניה?",
             "בעמוד מופיע המחיר הזול ביותר שנמצא לכל העונה, ומתעדכן כל יום. אפשר לחפש טיסות לפי תאריכים ומספר נוסעים, "
             "ולהשוות בין שלושת השדות — לפעמים טיסה זולה לשדה רחוק יותר משתלמת גם אחרי ההסעה."),
            ("איך מגיעים משדה התעופה לכפר?",
             "ברכב שכור, בהסעה פרטית או בתחבורה ציבורית. בעמוד ההגעה יש את הדרכים, עם מחירים ומשך נסיעה; בתכנון הטיול יש גם השכרת רכב עם מחירים מכל שדה."),
        ],
        'en': [
            ("Which airport is best for skiing in Cervinia?",
             "Usually Milan Malpensa (MXP), about 175 km from the village, with the most flights. Bergamo (BGY) is further, about 200 km. "
             "Turin (TRN) is the closest, about 100 km, but has no direct flight from Israel."),
            ("How do I find a cheap flight to Cervinia?",
             "This page shows the lowest fare found for the whole season, updated daily. Search flights by dates and passengers, "
             "and compare the three airports — a cheap flight to a further airport can be worth it even after the transfer."),
            ("How do I get from the airport to the village?",
             "By hire car, private transfer or public transport. The getting-there page has the ways, with prices and journey times; the trip planner also has car hire with prices at each airport."),
        ],
    },
    'zermatt-night': {
        'he': [
            ("אפשר לישון בצ'רוויניה ולגלוש בצרמט?",
             "כן — חוצים בגלישה דרך Plateau Rosa. אבל מצ'רוויניה יש רק כמה שעות ביום בצד השוויצרי, כי צריך לחזור לפני העלייה האחרונה. "
             "לילה אחד או שניים בצרמט נותנים יום וחצי או יותר שם."),
            ("איזה סקי פס צריך ליומיים בצרמט?",
             "פס בינלאומי ליומיים מהקופה בצ'רוויניה — €{ZM:1:Adult} למבוגר (מחירון 2026/27). תוספת יום לצרמט (€{ZADD:Adult}) תקפה רק ביום הקנייה."),
            ("איפה משאירים את הסקי בלילה בצרמט?",
             "בלוקר בתחנה התחתונה של Matterhorn Express (וגם ב-Sunnegga, Furi ו-Trockener Steg). מזמינים ומשלמים מראש; לוקר ל-24 שעות עולה CHF 12 לשני זוגות."),
            ("מה קורה אם המעבר סגור ביום החזרה?",
             "חוזרים בכביש דרך Täsch: 3.5–5 שעות ומאות יורו. לכן כדאי להזמין בצרמט עם ביטול גמיש ולבדוק את התחזית לשני הימים."),
            ("מתי בחופשה הכי כדאי ללילה בצרמט?",
             "בסוף החופשה: מסיימים את הלינה בצ'רוויניה, משאירים את המזוודות במקום (אם מסכימים), חוצים לצרמט ליום-יומיים, וביום האחרון חוזרים בגלישה לאסוף את המזוודות. כך לא משלמים על שתי לינות במקביל."),
            ("זו דרך זולה לגלוש בשוויץ?",
             "יחסית כן: חופשת סקי שלמה בשוויץ יקרה בהרבה מבאיטליה, וכך משלמים על לילה אחד או שניים בלבד. זול עוד יותר לישון ב-Täsch, 12 דקות ברכבת מצרמט."),
        ],
        'en': [
            ("Can I stay in Cervinia and ski Zermatt?",
             "Yes — you cross on skis by the Plateau Rosa. But from Cervinia you get only a few hours a day on the Swiss side, because you must be back before the last lift. "
             "A night or two in Zermatt gives you a day and a half or more there."),
            ("Which ski pass do I need for two days in Zermatt?",
             "A 2-day international pass from the Cervinia ticket office — €{ZM:1:Adult} for an adult (2026/27 price list). A Zermatt day supplement (€{ZADD:Adult}) is valid only on the day it is bought."),
            ("Where do I leave my skis overnight in Zermatt?",
             "In a locker at the Matterhorn Express valley station (also at Sunnegga, Furi and Trockener Steg). Book and pay in advance; a 24-hour locker is CHF 12 for two pairs."),
            ("What if the crossing is closed on the day back?",
             "Then it is the road through Täsch: 3.5–5 hours and hundreds of euros. Book Zermatt with free cancellation and check the forecast for both days."),
            ("When in the holiday is the Zermatt night best?",
             "At the end: check out in Cervinia, leave the suitcases there (if they agree), cross to Zermatt for a day or two, and on the last day ski back to collect them. You do not pay for two places at once."),
            ("Is this a cheap way to ski Switzerland?",
             "Relatively, yes: a whole ski holiday in Switzerland costs far more than in Italy, and this way you pay for one or two nights only. Cheaper still is to sleep in Täsch, 12 minutes by train from Zermatt."),
        ],
    },
    'snow-walks': {
        'he': [
            ("אפשר ליהנות מהשלג בצ'רוויניה בלי לגלוש?",
             "כן. יש סקי מישור על מסלולים מוכנים, הליכה בנעלי שלג (ciaspole) בשלג עמוק, ושבילים מהודקים שאפשר ללכת בהם בנעלי חורף רגילות."),
            ("איפה עושים סקי מישור ליד צ'רוויניה?",
             "בכניסה לכפר יש לולאה של כ-3 ק\"מ בגובה 2,050 מ', שמתאימה גם למתחילים. מעל ולטורננש, בשמפלב, יש שלוש לולאות, ובטורגנון נמצא מרכז הסקי מישור הגדול בסביבה, עם כ-20 ק\"מ והשכרת ציוד."),
            ("איפה שוכרים נעלי שלג?",
             "בצ'רוויניה עצמה משכירים נעלי שלג ב-Uainot, שמציעים גם טיולים מודרכים. בטורגנון משכירים אותן במרכז הסקי מישור."),
            ("יש מסלול נעלי שלג שלא תלוי ברכבלים?",
             "כן. הלולאה של אגם Loz בוולטורננש, 3.7 ק\"מ ו-227 מ' טיפוס, יוצאת מהכפרון Losanche או מחניון הרכבל, ועובדת גם ביום שהמעליות סגורות."),
            ("מה צריך לדעת על בטיחות?",
             "לא הולכים על מסלולי הסקי, ולגולשים זכות קדימה במדרון. במסלול שמחוץ לשטח המבוקר, כמו Tour di Mande, האתר הרשמי מחייב משדר-מקלט מפולות, את חפירה ומוט גישוש. בחירום: 112."),
        ],
        'en': [
            ("Can I enjoy the snow in Cervinia without skiing?",
             "Yes. There is cross-country skiing on prepared tracks, snowshoeing (ciaspole) in deep snow, and packed paths you can walk in ordinary winter boots."),
            ("Where is cross-country skiing near Cervinia?",
             "At the entrance to the village there is a loop of about 3 km at 2,050 m, fine for beginners too. Above Valtournenche, at Champlève, there are three loops, and Torgnon has the biggest cross-country centre around, with about 20 km and gear hire."),
            ("Where can I hire snowshoes?",
             "In Cervinia itself, at Uainot, who also offer guided outings. In Torgnon the cross-country centre hires them."),
            ("Is there a snowshoe route that does not need the lifts?",
             "Yes. The Lago di Loz loop in Valtournenche, 3.7 km and 227 m of climb, starts from the hamlet of Losanche or the gondola car park, and works even on a day the lifts are shut."),
            ("What should I know about safety?",
             "Do not walk on the ski runs, and skiers have right of way on the slopes. On a route outside the patrolled area, such as Tour di Mande, the official site requires an avalanche transceiver, shovel and probe. Emergency: 112."),
        ],
    },
    'shabbat': {
        'he': [
            ("מתי נכנסת השבת בצ'רוויניה?",
             "בחורף, בערך בארבע וחצי אחר הצהריים, וצאת השבת כשעה אחרי. בעמוד יש את הזמנים המדויקים לכל שבת בעונה, מחושבים לגובה הכפר (2,050 מ'), וזמני היום."),
            ("מתי לסיים לגלוש ביום שישי?",
             "מוקדם ממה שנדמה: אחרי הגלישה צריך להחזיר ציוד, להגיע לדירה, להתקלח ולהתארגן — לפחות שעתיים. כשהשבת נכנסת ב-16:30, לסיים לגלוש ב-14:00 לכל המאוחר, וזה כשהבישולים וכל ההכנות לסעודות כבר נעשו ביום חמישי או ביום שישי בבוקר. אחרת מסיימים הרבה יותר מוקדם. וזה למי שהדירה שלו בצ'רוויניה: מי שגר במקום אחר מוסיף את זמן הנסיעה, למשל מוולטורננש עוד כ-20 דקות."),
            ("יש בית כנסת או מניין בצ'רוויניה?",
             "בכפר אין בית כנסת. בתקופות עמוסות ישראלים מתארגנים במקום למניין ולסעודות — זה מתפרסם בקבוצת הפייסבוק הישראלית של צ'רוויניה. "
             "הקרוב עם מניינים קבועים: מילאנו, עם בית חב\"ד ובתי כנסת ברובע הדרום-מערבי."),
            ("איך מכינים דירה באיטליה לשבת?",
             "לבקש מבעל הדירה מפתח רגיל (הרבה דירות נפתחות בכרטיס או במנעול חשמלי), ולברר איפה יש חיישני תאורה ואיך מנטרלים אותם. "
             "החשמל מוגבל לרוב ל-3 קילוואט, אז לא להפעיל מיחם ופלטה יחד."),
            ("מה להביא מהארץ לשבת?",
             "פמוטים ונרות, פלטה קטנה, מיחם או תרמוס, שעון שבת מכני, פנסים, נייר טואלט חתוך וכלים חד-פעמיים. תקע ישראלי של שלושה פינים לא נכנס לשקע האיטלקי — צריך מתאם, ולמכשירי חימום מתאם מוארק."),
            ("אפשר לעשות שבת במילאנו?",
             "כן. ברובע הדרום-מערבי של מילאנו יש בית חב\"ד עם שלושה מניינים ביום, בתי כנסת, אוכל כשר ולינה לשומרי שבת — הרשימה בעמוד. במילאנו אין עירוב."),
        ],
        'en': [
            ("When does Shabbat start in Cervinia?",
             "In winter, at about half past four in the afternoon, ending about an hour later. This page has the exact times for every Shabbat of the season, worked out for the village's height (2,050 m), and the day's times."),
            ("When should I stop skiing on Friday?",
             "Earlier than it seems: after skiing you return the gear, get to the flat, shower and get ready — two hours at least. With Shabbat at 16:30, stop skiing at 14:00 at the latest - that is when the cooking and every preparation for the meals were done on Thursday or Friday morning. Otherwise stop a lot earlier. That is for a flat in Cervinia: staying elsewhere, add the drive, for example about 20 minutes more from Valtournenche."),
            ("Is there a synagogue or a minyan in Cervinia?",
             "There is no synagogue in the village. In busy weeks Israelis organise a minyan and meals there — announced in the Israeli Facebook group of Cervinia. "
             "The nearest place with regular minyanim is Milan, with a Chabad house and synagogues in the south-western quarter."),
            ("How do I get an Italian flat ready for Shabbat?",
             "Ask the owner for an ordinary key (many flats open with a card or an electric lock), and where the light sensors are and how to switch them off. "
             "The power is usually limited to 3 kW, so don't run an urn and a hot plate together."),
            ("What should I bring for Shabbat?",
             "Candlesticks and candles, a small hot plate, an urn or a flask, a mechanical timer, torches, cut toilet paper and disposable dishes. A three-pin Israeli plug does not fit an Italian socket — bring an adapter, an earthed one for heating appliances."),
            ("Can I spend Shabbat in Milan?",
             "Yes. Milan's south-western quarter has a Chabad house with three minyanim a day, synagogues, kosher food and Shabbat-friendly lodging — listed on this page. Milan has no eruv."),
        ],
    },
    'kids': {
        'he': [
            ("ילדים גולשים בחינם בצ'רוויניה?",
             "כן, עד גיל 8 — כשמבוגר קונה באותו זמן פס זהה לאותם ימים. צריך להביא לקופה את הדרכון של הילד."),
            ("יש מסגרת לילדים בזמן שההורים גולשים?",
             "כן — Fiocco di Neve, מיני קלאב לילדים מגיל 8 חודשים עד 11, ב-Via Giomein, <bdi>8:30–16:30</bdi>. יום מלא €90. מגיל 5 אפשר לשלב שיעור קבוצתי. צריך להזמין מראש."),
            ("איפה ילדים קטנים לומדים לגלוש?",
             "Baby Snow Park במרכז הכפר (גילאי 1–10), ומדרון הלימוד Baby Cretaz ליד מעלית Campetto. עד גיל 5 בית הספר לסקי נותן רק שיעורים פרטיים."),
            ("מה עושים עם ילדים חוץ מסקי?",
             "סנו־טיובינג בוולטורננש ובטורגנון, רחבת החלקה על קרח במרכז הכפר, ומזחלות כלבים. קסדה חובה בכל הגלישות."),
        ],
        'en': [
            ("Do children ski free in Cervinia?",
             "Yes, up to 8 — when an adult buys an identical pass for the same days at the same time. Bring the child's passport to the ticket office."),
            ("Is there childcare while the parents ski?",
             "Yes — Fiocco di Neve, a mini club for children from 8 months to 11, on Via Giomein, <bdi>8:30–16:30</bdi>. A full day €90. From 5 a group ski lesson can be added. Book ahead."),
            ("Where do small children learn to ski?",
             "The Baby Snow Park in the village (ages 1–10), and the Baby Cretaz learning slope by the Campetto lift. Up to 5 the ski school gives private lessons only."),
            ("What is there for children besides skiing?",
             "Snow tubing at Valtournenche and Torgnon, an ice rink in the village and husky sledding. A helmet is compulsory on all of them."),
        ],
    },
}
