#!/usr/bin/env python3
"""Build the topic pages - one panel of the site at an address of its own.

Why (Yossi, 28.11): the site is one page, and every subject in it opens as a
panel at "#kosher", "#skipass" and so on. A search engine drops everything
after the "#", so to Google the whole site is one address, the home page, and
somebody searching "kosher food in Cervinia" is never shown it.

A topic page is the site itself, opened on that one panel with nothing around
it: /kosher/ is the "Kosher and Shabbat" panel exactly as it is in the site -
the same tabs, the same live Shabbat times, the same folds - with its own
title, description and address, and a button that leads to the whole site.
A first cut wrote the texts out as a plain page of its own; it was flat, and
it was a second design to keep in step. This one cannot drift: it is the same
file as the site, with a few lines added to the head and the end of the body.

Only index.html is ever edited; .github/workflows/build-topics.yml runs this
on every push that changes it. Do not edit the generated files.

    python3 tools/build_topics.py          # writes the pages
    python3 tools/build_topics.py --check  # fails if a page is out of date
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_en  # noqa: E402  the English site is made by the same rule
from topic_faq import FAQ  # noqa: E402  the questions people search for, answered

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'index.html'
SITE = 'https://cervinialive.co.il'

TOPICS = {
    'kosher': {
        'modal': 'kosherModal',
        'boot': "if (typeof switchKoshMain === 'function') switchKoshMain('kosher');",
        'he': {
            'title': 'אוכל כשר ושבת בצ\'רוויניה: זמני שבת, איפה קונים כשר, מילאנו וטורינו · צ׳רוויניה לייב',
            'h1': 'כשרות ושבת בצ\'רוויניה (Cervinia)',
            'desc': 'זמני שבת וזמני היום בצ\'רוויניה; מה אפשר לקנות כשר בסופר בכפר ובאיטליה, עם גוף הכשרות של כל '
                    'מוצר; מסעדות, מכולות, בתי כנסת ולינה לשומרי שבת במילאנו ובטורינו; משלוח מוצרים כשרים עד הכפר.',
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Kosher Food in Cervinia: Shabbat Times, Kosher Shops, Milan & Turin',
            'h1': 'Kosher and Shabbat in Cervinia',
            'desc': 'Shabbat and daily times in Cervinia; what you can buy kosher in the supermarket in the village and '
                    'across Italy, with the certifying body of each product; restaurants, groceries, synagogues and '
                    'Shabbat-friendly lodging in Milan and Turin; kosher delivery up to the village.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'skipass': {
        'modal': 'skipassModal',
        'he': {
            'title': 'סקי פס בצ\'רוויניה 2027 (עונת 2026/27): מחירים (€64 ליום), צרמט, ילדים חינם והנחות · צ׳רוויניה לייב',
            'h1': 'סקי פס בצ\'רוויניה (Cervinia): מחירים, סוגים והנחות',
            'desc': 'מחירי הסקי פס בצ\'רוויניה לעונת 2026/27: יומי ורב-יומי, צ\'רוויניה בלבד או בינלאומי עם צרמט, '
                    'הנחות לילדים, לצעירים ולמבוגרים, איפה קונים ואיך חוסכים.',
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            # "lift pass" is the word British skiers search with, and "Cervino
            # Ski Paradise" the area's own name: both were being searched and
            # neither was in the title or the description (Search Console, 12.12)
            'title': 'Cervinia Ski Pass Prices 2027 (2026/27 Season): €64 a Day, Zermatt, Kids Free',
            'h1': 'Cervinia ski pass (lift pass): prices, types and discounts',
            'desc': 'Cervinia lift pass prices for the 2026/27 season (Cervino Ski Paradise): day and multi-day ski passes, Cervinia only or '
                    'international with Zermatt, discounts for children, juniors and seniors, where to buy and how to save.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'getting-there': {
        'modal': 'parkingModal',
        'he': {
            'title': 'איך מגיעים לצ\'רוויניה: משדה התעופה, ברכב, חניה וכביש · צ׳רוויניה לייב',
            'h1': 'איך מגיעים לצ\'רוויניה (Cervinia): הגעה, חניה וכביש',
            'desc': 'הדרך לצ\'רוויניה משדות התעופה של מילאנו, טורינו וברגמו: הסעות, אוטובוסים ורכב שכור, לפי שעת '
                    'הנחיתה והטיסה חזרה; חניה בכפר, מצב הכביש בחורף ומספרי חירום.',
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cervinia Airport: the Nearest Airports, and Milan to Cervinia by Bus, Transfer or Car',
            'h1': 'Getting to Cervinia: arrival, parking and the road',
            'desc': 'The nearest airports to Cervinia - Turin, Milan Malpensa and Linate, Bergamo - and the way from each: '
                    'transfers, buses and hire cars, worked out from your landing and return times; parking in the '
                    'village, the road in winter and emergency numbers.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'ski-italy': {
        'modal': 'skiItalyModal',
        'he': {
            'title': 'סקי באיטליה: אתרי הסקי בצפון איטליה והשדה הקרוב לכל אחד',
            'h1': 'אתרי הסקי של צפון איטליה',
            'desc': 'מפת אתרי הסקי של צפון איטליה לפי אזור: עמק אאוסטה, פיימונטה, לומברדיה והדולומיטים; איזה שדה '
                    'תעופה משרת כל אתר, מרחקי נסיעה, השמות הגדולים והחלופות.',
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Northern Italy Ski Resorts: Every Ski Area by Region and the Nearest Airport',
            'h1': 'The ski resorts of northern Italy',
            'desc': 'The ski resorts of northern Italy by region: the Aosta Valley, Piedmont, Lombardy and the '
                    'Dolomites; which airport serves each resort, driving distances, the big names and the alternatives.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'lodging': {
        'modal': 'lodgingModal',
        'he': {
            'title': "לינה בצ'רוויניה: איפה זול, איזה אזור, דירות ומלונות ומחירים · צ׳רוויניה לייב",
            'h1': "איפה להתארח בצ'רוויניה (Cervinia)",
            'desc': 'שלושת האזורים בכפר והעיירות בעמק, כמה עולה שבוע בכל אחד, סוגי לינה ומה לברר לפני שמזמינים; דירות מסוכנויות מקומיות, חניה, וחיפוש מלונות ודירות עם מחירים.',
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Where to stay in Cervinia: cheapest areas, flats and hotels, prices · Cervinia Live',
            'h1': 'Where to stay in Cervinia',
            'desc': "The village's three areas and the towns down the valley, what a week costs in each, the kinds of lodging and what to ask before booking; flats from local agencies, parking, and a hotel and flat search with prices.",
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'cost': {
        'modal': 'costModal',
        'he': {
            'title': "כמה עולה חופשת סקי בצ'רוויניה? מחשבון עלויות · צ׳רוויניה לייב",
            'h1': "כמה עולה חופשת סקי בצ'רוויניה (Cervinia)",
            'desc': "מחשבון לחופשת סקי בצ'רוויניה: סקי פס לפי המחירון הרשמי, לינה, ציוד, שיעורים, אוכל והגעה, לפי מספר הגולשים, הילדים והימים; ביורו, בדולר או בשקלים, עם טיפים לחסוך או להתפנק.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'What does a ski holiday in Cervinia cost? A cost calculator · Cervinia Live',
            'h1': 'What a ski holiday in Cervinia costs',
            'desc': 'A calculator for a ski holiday in Cervinia: the ski pass from the official price list, lodging, gear, lessons, food and getting there, by skiers, children and days; in euros, dollars or shekels, with tips to save or splurge.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'lessons': {
        'modal': 'lessonsModal',
        'he': {
            'title': "שיעורי סקי וסנובורד בצ'רוויניה 2027: מחירים, קבוצות, פרטי וילדים · צ׳רוויניה לייב",
            'h1': "שיעורי סקי וסנובורד בצ'רוויניה (Cervinia)",
            'desc': "מחירון 2026/27 של בתי הספר לסקי בצ'רוויניה: שיעורים קבוצתיים, פרטיים ולילדים, שעות, גילים ורמות, ואיך מזמינים; וסרטוני הדרכה למתחילים ולמתקדמים.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cervinia Ski Lessons 2027 and Ski Schools: Prices, Groups, Private and Children · Cervinia Live',
            'h1': 'Ski and snowboard lessons in Cervinia',
            'desc': "The 2026/27 prices of the ski schools in Cervinia: group, private and children's lessons, hours, ages and levels, and how to book; with instruction videos for beginners and the more advanced.",
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'rental': {
        'modal': 'rentalModal',
        'he': {
            'title': "השכרת ציוד סקי וסנובורד בצ'רוויניה: מחירים, חנויות וטיפים · צ׳רוויניה לייב",
            'h1': "השכרת ציוד סקי וסנובורד בצ'רוויניה (Cervinia)",
            'desc': "מחירון השכרת ציוד בצ'רוויניה, כל חנויות ההשכרה עם טלפון ומפה, ואיך לבחור מגפיים, מגלשיים, סנובורד וקסדה; ומתי עדיף לשכור מעיל ומכנסיים ומתי לקנות.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Ski Hire in Cervinia: Prices, Every Rental Shop and Tips · Cervinia Live',
            'h1': 'Ski and snowboard hire in Cervinia',
            'desc': 'Ski hire prices in Cervinia, every hire shop with its phone and map, and how to choose boots, skis, a snowboard and a helmet; and when to hire a jacket and trousers and when to buy them.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'weather': {
        'modal': 'forecastModal',
        'he': {
            'title': "מזג אוויר ושלג בצ'רוויניה: תחזית, גובה שלג וסכנת מפולות · צ׳רוויניה לייב",
            'h1': "מזג אוויר בצ'רוויניה (Cervinia): תחזית ושלג",
            'desc': "תחזית מזג האוויר לצ'רוויניה, ולטורננש ושמואה לימים הקרובים, גובה השלג בכפר ובהר, ורמת סכנת המפולות, מתעדכנים כל הזמן.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cervinia weather and snow: forecast, snow depth and avalanche danger · Cervinia Live',
            'h1': 'Cervinia weather: forecast and snow',
            'desc': 'The weather forecast for Cervinia, Valtournenche and Chamois for the coming days, the snow depth in the village and on the mountain, and the avalanche danger level, kept up to date.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'pistes': {
        'modal': 'pisteModal',
        'he': {
            'title': "מסלולי הסקי בצ'רוויניה: מדריך מסלולים, מפה ומה פתוח · צ׳רוויניה לייב",
            'h1': "מסלולי הסקי בצ'רוויניה (Cervinia) והאזור",
            'desc': "כל מסלולי הסקי של צ'רוויניה, ולטורננש וצרמט לפי דרגה, עם המלצות, בקתות ואפרה סקי, מפה וניווט על ההר, ומה פתוח היום.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': "Cervinia's ski runs: a piste guide, map and what is open · Cervinia Live",
            'h1': "Cervinia's ski runs and the area",
            'desc': 'Every run in Cervinia, Valtournenche and Zermatt by grade, with recommendations, mountain huts and après-ski, a map and navigation on the mountain, and what is open today.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'kids': {
        'modal': 'kidsModal',
        'he': {
            'title': "צ'רוויניה עם ילדים: סקי פס חינם עד גיל 8, פארקי שלג, מיני קלאב ושיעורים · צ׳רוויניה לייב",
            'h1': "צ'רוויניה (Cervinia) עם ילדים",
            'desc': "חופשת סקי משפחתית בצ'רוויניה: סקי פס חינם לילדים עד גיל 8, פארקי שלג לקטנים במרכז הכפר, מיני קלאב מגיל 8 חודשים, שיעורי סקי לילדים, סנו־טיובינג ומזחלות, ומה חובה לדעת.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cervinia with children: free ski passes up to 8, snow parks, a mini club and lessons · Cervinia Live',
            'h1': 'Cervinia with children',
            'desc': "A family ski holiday in Cervinia: free ski passes for children under 8, snow parks for little ones in the village, a mini club from 8 months, children's ski lessons, snow tubing and sledging, and what you must know.",
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'flights': {
        'modal': 'hotelModal',
        'boot': "if (typeof planGo === 'function') planGo('flight');",
        'he': {
            'title': "טיסות זולות לצ'רוויניה: לאיזה שדה לטוס, המחיר הזול בעונה וחיפוש טיסות · צ׳רוויניה לייב",
            'h1': "טיסות לסקי בצ'רוויניה (Cervinia)",
            'desc': "טיסות מישראל לסקי בצ'רוויניה: מלפנסה, ברגמו או טורינו, כמה רחוק כל שדה מהכפר, המחיר הזול ביותר שנמצא בכל העונה ומתעדכן כל יום, וחיפוש טיסות לפי תאריכים ונוסעים.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cheap flights to Cervinia: which airport, the season\'s lowest fare and a flight search · Cervinia Live',
            'h1': 'Flights for skiing in Cervinia',
            'desc': "Flights for skiing in Cervinia: Malpensa, Bergamo or Turin, how far each airport is from the village, the lowest fare found all season, updated daily, and a flight search by dates and passengers.",
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'zermatt-night': {
        'modal': 'zermattStayModal',
        'he': {
            'title': "צ'רוויניה עם לילה בצרמט: לישון בזול ולגלוש בשני הצדדים, סקי פס ולוקרים · צ׳רוויניה לייב",
            'h1': "צ'רוויניה (Cervinia) עם לילה בצרמט (Zermatt)",
            'desc': "רוב השבוע בצ'רוויניה הזולה, ולילה או שניים בצרמט כדי לגלוש בצד השוויצרי כמו שצריך: איך זה עובד, איזה סקי פס לקנות, לוקרים לציוד ליד הרכבל, ומה קורה כשהמעבר נסגר.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cervinia with a night in Zermatt: sleep cheap, ski both sides, ski pass and lockers · Cervinia Live',
            'h1': 'Cervinia with a night in Zermatt',
            'desc': "Most of the week in cheaper Cervinia, and a night or two in Zermatt to ski the Swiss side properly: how it works, which ski pass to buy, lockers for the gear by the lift, and what happens when the crossing closes.",
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'shabbat': {
        'modal': 'kosherModal',
        'boot': "if (typeof switchKoshMain === 'function') switchKoshMain('shabbat');",
        'he': {
            'title': "שבת בצ'רוויניה: זמני כניסת שבת, הכנה לשבת בדירה, מניין ומילאנו · צ׳רוויניה לייב",
            'h1': "שבת בצ'רוויניה (Cervinia)",
            'desc': "זמני כניסת השבת ויציאתה בצ'רוויניה לכל שבוע בעונה, מחושבים לגובה הכפר; איך מכינים דירה לשבת (חשמל, מפתח, חיישנים), מה להביא מהארץ, מתי לסיים לגלוש ביום שישי, ובתי כנסת ולינה לשומרי שבת במילאנו.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Shabbat in Cervinia: candle-lighting times, preparing a flat, minyan and Milan · Cervinia Live',
            'h1': 'Shabbat in Cervinia',
            'desc': "Shabbat start and end times in Cervinia for every week of the season, worked out for the village's height; how to get a flat ready for Shabbat (power, key, sensors), what to bring, when to stop skiing on Friday, and synagogues and Shabbat-friendly lodging in Milan.",
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    # Two more panels at an address of their own (13.12): the webcams and the
    # ski areas around are among the most opened panels of the site, and
    # "cervinia webcam" and "ski areas near Cervinia" are searched for.
    'webcams': {
        'modal': 'webcamModal',
        'he': {
            'title': "מצלמות חיות בצ'רוויניה: תמונות עדכניות מההר, פנורמות ווידאו חי · צ׳רוויניה לייב",
            'h1': "מצלמות חיות בצ'רוויניה (Cervinia)",
            'desc': "המצלמות של צ'רוויניה, ולטורננש וצרמט במקום אחד: תמונות שמתעדכנות כל כמה דקות מהאתר הרשמי, פנורמות של 360° מהתחנות, וקישור לווידאו חי מהמסלולים.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Cervinia Webcam Live: Every Webcam, Mountain Pictures and Video Today',
            'h1': 'Cervinia webcams',
            'desc': 'The webcams of Cervinia, Valtournenche and Zermatt in one place: pictures refreshed every few minutes from the official website, 360° panoramas from the lift stations, and a link to live video of the runs.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    'ski-areas': {
        'modal': 'skiAreasModal',
        'he': {
            'title': "אתרי סקי ליד צ'רוויניה: טורגנון, שמואה, פילה, מונטרוזה, קורמאיור ולה טואיל · צ׳רוויניה לייב",
            'h1': "אתרי סקי נוספים ליד צ'רוויניה (Cervinia)",
            'desc': "אתרי הסקי שסביב צ'רוויניה בעמק אאוסטה: כמה רחוק כל אחד מצ'רוויניה וממלפנסה, לאיזה גובה מגיעים, כמה קילומטרים של מסלולים, ואיזה מהם שווה ליום אחד או לחופשה שלמה.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Ski Resorts Near Cervinia: Day Trips and Which Is Worth It (Pila, Courmayeur, Monterosa…)',
            'h1': 'Other ski areas near Cervinia',
            'desc': 'The ski areas around Cervinia in the Aosta Valley: how far each is from Cervinia and from Malpensa, how high it goes, how many kilometres of runs, and which is worth a day or a whole holiday.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
    # Snow walks and cross-country skiing (Yossi, 21.12): one guide over three ways out into the snow.
    'snow-walks': {
        'modal': 'snowWalkModal',
        'he': {
            'title': "הליכה בשלג וסקי מישור בצ'רוויניה: נעלי שלג, סקי עממי ושבילים מהודקים · צ׳רוויניה לייב",
            'h1': "הליכה וסקי מישור בשלג ליד צ'רוויניה (Cervinia)",
            'desc': "שלוש דרכים לצאת לשלג בלי מגלשי סקי רגילים: סקי מישור בצ'רוויניה, בשמפלב ובטורגנון, הליכה בנעלי שלג (ciaspole) באגם Loz ומ-Salette, ושבילים מהודקים מ-Plan Maison ובשאמואה. מרחק, טיפוס, מחיר, השכרת ציוד וכללי בטיחות.",
            'full': 'לאתר המלא',
            'full_long': 'לאתר המלא: מצב רכבלים ומסלולים, ניווט על ההר, שלג ותכנון טיול',
            'other': 'English',
        },
        'en': {
            'title': 'Snowshoeing and cross-country skiing in Cervinia: tracks, trails and winter walks · Cervinia Live',
            'h1': 'Snow walks and cross-country skiing near Cervinia',
            'desc': 'Three ways out into the snow without ordinary skis: cross-country skiing in Cervinia, Champlève and Torgnon, snowshoeing at Lago di Loz and from Salette, and packed paths from Plan Maison and in Chamois. Distance, climb, price, gear hire and safety.',
            'full': 'The full site',
            'full_long': 'The full site: live lifts and runs, navigation on the mountain, snow and trip planning',
            'other': 'עברית',
        },
    },
}

esc = build_en.esc
sub1 = build_en.sub1

# What the page adds to the site's own style: everything around the panel is
# put away, and the panel stops being a box floating over a dimmed page and
# becomes the page. Other panels still open over it as they do in the site.
CSS = """
html[data-panel] #topstick, html[data-panel] body > .container, html[data-panel] body > footer,
html[data-panel] #version-badge, html[data-panel] #pwa-banner, html[data-panel] #alert-fab,
html[data-panel] #modal-float-x { display: none !important; }
html[data-panel] body { background: #eef2f7; overflow: auto !important; position: static !important;
  height: auto !important; width: auto !important; top: auto !important; }
html[data-panel] #%(modal)s { position: static !important; display: block !important; background: none !important;
  padding: 0 !important; height: auto !important; width: auto !important; overflow: visible !important; }
html[data-panel] #%(modal)s > .modal-content { width: auto !important; max-width: 760px !important;
  max-height: none !important; height: auto !important; margin: 0 auto !important; border-radius: 0 0 18px 18px;
  overflow: visible !important; box-sizing: border-box; }
html[data-panel] #%(modal)s > .modal-content > .close-btn { display: none !important; }
html[data-panel] #%(modal)s button[onclick^="closeM('%(modal)s')"] { display: none !important; }
/* The copy-link button sat beside the close button; with that gone it landed
   on whatever opens the panel - in "getting there", on the last tab. It goes
   up beside the page's heading instead, which leaves room for it. */
html[data-panel] #%(modal)s > .modal-content { position: relative; }
html[data-panel] #%(modal)s .panel-share:not(.inline) { top: -40px !important; inset-inline-end: 12px !important;
  opacity: 0.7; }
#panel-bar { background: #0a192f; color: #fff; }
#panel-bar .in { max-width: 760px; margin: 0 auto; padding: 12px 16px; display: flex; align-items: center;
  gap: 10px; flex-wrap: wrap; box-sizing: border-box; }
#panel-bar a.brand { color: #fff; text-decoration: none; font-weight: 700; display: flex; align-items: center; gap: 8px; }
#panel-bar a.brand img { width: 30px; height: 30px; border-radius: 7px; }
#panel-bar .sp { flex: 1; }
#panel-bar a.lang { color: #9fd8ee; text-decoration: none; font-size: 0.86rem; }
#panel-bar a.full { background: #4cc9f0; color: #0a192f; text-decoration: none; font-weight: 700;
  border-radius: 20px; padding: 7px 14px; font-size: 0.88rem; white-space: nowrap; }
#panel-h1 { max-width: 760px; margin: 0 auto; padding: 14px 16px 10px; padding-inline-end: 52px; box-sizing: border-box;
  font-size: 1.3rem; line-height: 1.35; color: #0a192f; background: #fff; }
#panel-faq { max-width: 760px; margin: 18px auto 0; padding: 0 16px; box-sizing: border-box; font-family: inherit; }
#panel-faq h2 { font-size: 1.1rem; color: #16314f; margin: 0 0 10px; }
#panel-faq details { background: #fff; border: 1px solid #dfe7f1; border-radius: 12px; margin: 0 0 8px; padding: 10px 14px; }
#panel-faq summary { font-weight: 700; color: #16314f; cursor: pointer; }
#panel-faq p { margin: 8px 0 0; color: #33455c; line-height: 1.75; font-size: 0.92rem; }
#panel-foot { max-width: 760px; margin: 16px auto 40px; padding: 0 16px; box-sizing: border-box; }
#panel-foot a { display: block; background: #0b6b3a; color: #fff; text-decoration: none; font-weight: 700;
  border-radius: 12px; padding: 14px 16px; text-align: center; }
""".strip()

# Open the panel as the page and keep it open: nothing here closes it, the
# back button is not asked to, and the title stays this page's own.
JS = """
(function () {
  var MODAL = %(modal)r, TITLE = %(title)r;
  function start() {
    try { if (typeof openM === 'function') openM(MODAL); } catch (e) {}
    try { %(boot)s } catch (e) {}
    try { document.title = TITLE; } catch (e) {}
  }
  try {
    // the link the copy button gives is this page's own address
    var _link = window.panelLink;
    if (typeof _link === 'function') window.panelLink = function (id) {
      return id === MODAL ? location.origin + location.pathname : _link.apply(this, arguments);
    };
    var _close = window.closeM;
    window.closeM = function (id) { if (id === MODAL) return; return _close.apply(this, arguments); };
    // The panel is the page, not a layer over one: it is never "the open
    // panel", so Escape and the phone's back button have nothing to close.
    var _open = window.openM;
    window.openM = function (id) {
      var r = _open.apply(this, arguments);
      if (id === MODAL) { try { _openModalId = null; } catch (e) {} try { _unlockBodyScroll(); } catch (e) {} }
      return r;
    };
  } catch (e) {}
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  setTimeout(function () { try { document.title = TITLE; } catch (e) {} }, 1500);
})();
""".strip()


def js_str(s):
    """A Python string as a JavaScript string literal."""
    import json
    return json.dumps(s, ensure_ascii=False)


def _price_facts():
    """The figures the questions quote, read from the price list in texts.json
    (18.12.2026): change the list there and the answers follow on the next
    build. A figure the list no longer has stops the build rather than print
    a wrong price."""
    import json as _json
    sp = _json.loads((ROOT / 'texts.json').read_text(encoding='utf-8'))['skipass']
    pr = sp['prices']
    cols = pr['columns']
    num = lambda v: re.sub(r'\.00$', '', str(v).strip())
    f = {}
    for key, tab in (('CV', pr['cervinia']), ('ZM', pr['zermatt'])):
        for i, row in enumerate(tab['rows']):
            for j, c in enumerate(cols):
                f['%s:%d:%s' % (key, i, c)] = num(row[j + 1])
    zn = re.sub(r'<[^>]+>', '', pr['zermatt']['note'])
    m = re.search(r'€\s*([\d.,]+)\s*למבוגר.*?€\s*([\d.,]+)\s*ל-?Junior', zn)
    if m:
        f['ZADD:Adult'], f['ZADD:Junior'] = num(m.group(1)), num(m.group(2))
    cn = re.sub(r'<[^>]+>', '', pr['cervinia']['note'])
    m = re.search(r'Keycard\s*€\s*([\d.,]+)', cn)
    if m: f['KEYCARD'] = num(m.group(1))
    m = re.search(r'ביטוח\s*€\s*([\d.,]+)\s*ליום', cn)
    if m: f['INS'] = num(m.group(1))
    y = int(re.search(r'(20\d\d)/\d\d', pr['season_label']).group(1))
    for b in sp['age_bands']:
        if b.get('age'):
            d, mth = (b.get('month_day') or '31/10').split('/')
            f['BORN:' + b['name']] = '%d.%d.%d' % (int(d), int(mth), y - int(b['age']))
    return f


_FACTS = None


def fill_prices(text):
    global _FACTS
    if _FACTS is None:
        _FACTS = _price_facts()
    def one(m):
        k = m.group(1)
        if k not in _FACTS:
            raise SystemExit('topic_faq: no figure for {%s} in texts.json - fix the question or the price list' % k)
        return _FACTS[k]
    return re.sub(r'\{([A-Z]+(?::[^{}]+)?)\}', one, text)


def faq_html(slug, lang):
    """The page's questions and answers, open to read and to search engines,
    with a schema.org FAQPage block of the same words (8.12.2026)."""
    qa = FAQ.get(slug, {}).get(lang)
    if not qa:
        return ''
    qa = [(fill_prices(q), fill_prices(a)) for q, a in qa]
    import json as _json
    plain = lambda h: re.sub(r'<[^>]+>', '', h)
    ld = {'@context': 'https://schema.org', '@type': 'FAQPage',
          'mainEntity': [{'@type': 'Question', 'name': q,
                          'acceptedAnswer': {'@type': 'Answer', 'text': plain(a)}} for q, a in qa]}
    head = 'Questions people ask' if lang == 'en' else 'שאלות שאנשים שואלים'
    items = ''.join('<details open><summary>%s</summary><p>%s</p></details>' % (esc(q), a) for q, a in qa)
    return ('<section id="panel-faq"><h2>%s</h2>%s</section>\n'
            '<script type="application/ld+json">%s</script>\n'
            % (head, items, _json.dumps(ld, ensure_ascii=False).replace('</', '<\\/')))


def build(src, slug, lang):
    tp = TOPICS[slug]
    m = tp[lang]
    he_url = '%s/%s/' % (SITE, slug)
    en_url = '%s/en/%s/' % (SITE, slug)
    url = en_url if lang == 'en' else he_url
    home = '/en/' if lang == 'en' else '/'
    other = ('/%s/' % slug) if lang == 'en' else ('/en/%s/' % slug)
    brand = 'Cervinia Live' if lang == 'en' else 'צ׳רוויניה לייב'

    t = build_en.build(src) if lang == 'en' else src
    if lang == 'en':
        t = sub1(r'<html lang="en" dir="ltr" data-page-lang="en">',
                 '<html lang="en" dir="ltr" data-page-lang="en" data-panel="%s">' % slug, t, '<html>')
        t = t.replace('GENERATED from index.html by tools/build_en.py.',
                      'GENERATED from index.html by tools/build_topics.py.', 1)
    else:
        # data-page-lang: this is the Hebrew address, so it is Hebrew whatever
        # language the reader last chose in the site - as /en/ is English
        t = sub1(r'<html lang="he" dir="rtl">',
                 '<html lang="he" dir="rtl" data-page-lang="he" data-panel="%s">' % slug, t, '<html>')
        # relative addresses are relative to the site's root, as in /en/
        t = sub1(r'<meta charset="UTF-8">',
                 '<meta charset="UTF-8">\n'
                 '<!-- GENERATED from index.html by tools/build_topics.py. Do not edit: it is overwritten. -->\n'
                 '<base href="/">\n'
                 '<script>\n'
                 'document.addEventListener("click", function (e) {\n'
                 '  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;\n'
                 '  if (!a || e.defaultPrevented) return;\n'
                 '  var h = a.getAttribute("href") || "";\n'
                 '  if (h.charAt(0) !== "#") return;\n'
                 '  e.preventDefault();\n'
                 '  if (h.length > 1) location.hash = h;\n'
                 '});\n'
                 '</script>', t, '<meta charset>')
        t = re.sub(r'<meta name="google-site-verification"[^>]*>\n?', '', t, count=1)

    t = sub1(r'<title>[^<]*</title>', '<title>' + esc(m['title']) + '</title>', t, '<title>')
    t = sub1(r'<meta name="description" content="[^"]*">',
             '<meta name="description" content="' + esc(m['desc']) + '">', t, 'description')
    t = sub1(r'<link rel="canonical" href="[^"]*">', '<link rel="canonical" href="' + url + '">', t, 'canonical')
    t = sub1(r'<link rel="alternate" hreflang="he" href="[^"]*">',
             '<link rel="alternate" hreflang="he" href="' + he_url + '">', t, 'hreflang he')
    t = sub1(r'<link rel="alternate" hreflang="en" href="[^"]*">',
             '<link rel="alternate" hreflang="en" href="' + en_url + '">', t, 'hreflang en')
    t = sub1(r'<link rel="alternate" hreflang="x-default" href="[^"]*">',
             '<link rel="alternate" hreflang="x-default" href="' + en_url + '">', t, 'hreflang x-default')
    t = sub1(r'<meta property="og:url" content="[^"]*">', '<meta property="og:url" content="' + url + '">', t, 'og:url')
    t = sub1(r'<meta property="og:title" content="[^"]*">',
             '<meta property="og:title" content="' + esc(m['h1']) + '">', t, 'og:title')
    t = sub1(r'<meta property="og:description" content="[^"]*">',
             '<meta property="og:description" content="' + esc(m['desc']) + '">', t, 'og:description')
    t = sub1(r'<meta name="twitter:title" content="[^"]*">',
             '<meta name="twitter:title" content="' + esc(m['h1']) + '">', t, 'twitter:title')
    t = sub1(r'<meta name="twitter:description" content="[^"]*">',
             '<meta name="twitter:description" content="' + esc(m['desc']) + '">', t, 'twitter:description')

    t = sub1(r'</head>', '<style id="panel-style">\n' + CSS % {'modal': tp['modal']} + '\n</style>\n</head>', t, '</head>')
    bar = ('<div id="panel-bar"><div class="in">'
           '<a class="brand" href="%s"><img src="icon-192.png" alt="">%s</a><span class="sp"></span>'
           '<a class="lang" href="%s" hreflang="%s">%s</a><a class="full" href="%s">%s</a>'
           '</div></div>\n<h1 id="panel-h1">%s</h1>\n'
           % (home, brand, other, 'he' if lang == 'en' else 'en', m['other'], home, m['full'], m['h1']))
    t, n = re.subn(r'(<body[^>]*>)', lambda mm: mm.group(1) + '\n' + bar, t, count=1)
    if n != 1:
        sys.exit('build_topics: could not find <body> in index.html')
    if ('id="%s"' % tp['modal']) not in t:
        sys.exit('build_topics: the panel %s is not in index.html' % tp['modal'])
    js = JS.replace('%(modal)r', js_str(tp['modal'])).replace('%(title)r', js_str(m['title'])).replace('%(boot)s', tp.get('boot', ''))
    foot = faq_html(slug, lang) + ('<div id="panel-foot"><a href="%s">%s</a></div>\n<script id="panel-boot">\n%s\n</script>\n'
            % (home, m['full_long'], js))
    i = t.rfind('</body>')
    if i < 0:
        sys.exit('build_topics: could not find </body> in index.html')
    return t[:i] + foot + t[i:]


def outputs():
    src = SRC.read_text(encoding='utf-8')
    out = {}
    for slug in TOPICS:
        out[ROOT / slug / 'index.html'] = build(src, slug, 'he')
        out[ROOT / 'en' / slug / 'index.html'] = build(src, slug, 'en')
    return out


def main():
    check = '--check' in sys.argv
    stale = []
    for path, text in outputs().items():
        if check:
            if not path.exists() or path.read_text(encoding='utf-8') != text:
                stale.append(str(path.relative_to(ROOT)))
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')
        print('wrote', path.relative_to(ROOT), len(text), 'chars')
    if stale:
        sys.exit('build_topics: out of date: ' + ', '.join(stale))


if __name__ == '__main__':
    main()
