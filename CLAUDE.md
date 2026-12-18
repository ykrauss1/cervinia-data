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
- Commit straight to main and push.

## Wording (Yossi's rules)
- Hebrew on the site: some formal language is fine. Change only the wordings Yossi picks; when in doubt, ask him first.
- Never write "כבלית" anywhere. Write "רכבל".
- Friday goodbye in the navigation: "שבת שלום ומבורך".

## Set up on 18.12.2026
- Topic-page questions and answers live in tools/topic_faq.py. Prices in them are placeholders
  such as `{CV:1:Adult}`, `{ZM:0:Adult}`, `{ZADD:Adult}`, `{KEYCARD}`, `{INS}`, `{BORN:Junior}`,
  filled at build time from the price list in texts.json (skipass.prices, skipass.age_bands).
  Do not type prices into the answers. Not covered by the list: mini club €90, Zermatt locker CHF 12,
  the words "2026/27" - check them each season.
- Partner clicks are GoatCounter events `aff/<kind>/<partner>` (`_affTrack`, `AFF_PATHS` in index.html).
  A new partner link needs a line in `_affKind` and in `AFF_PATHS`. The admin card "🤝 שיתופי פעולה" reads them.
- IndexNow (.github/workflows/indexnow.yml, key file 55ac2e09eab0e274a2ac416132896348.txt at the root)
  tells Bing which pages changed after each push. Do not delete the key file.
- The site is in Bing Webmaster Tools (imported from Search Console).
