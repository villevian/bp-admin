# Business Partner — Admin

Teacher dashboard: students by level, homework answers, scores, comments.
Opens with the admin key (stored only in the database). Data: Supabase project "Business Partner".

## Shared scripts for lesson pages
- `vocab-kit.js` — word cards + "＋ My vocabulary". Every lesson page built by `bp_page.py` loads it.
  Card details shared by all sites live in `lexicon.json` (key = headword without a / an / the / to):
  `pos`, `co` (collocations), `fam` ([word, part of speech, translation]), `nu` (nuance), `syn` ([word, how it differs, translation]), `tip`.
  The site's own `vocab.json` / the page's `VI` give translation, meaning and example; the card adds the lexicon fields when the word is there.
  Pages with their own cards (`a.vw` + `const VI`) open the same card.
- `mark-kit.js` — teacher marks (4 highlight colours, bold, italic, strikethrough). Loaded by `vocab-kit.js`; pages without the kit load it directly.
  The toolbar shows only in a browser that has the teacher key (`bp_admin_key`); students see the marks. Data: `sql/page_notes.sql` (table `page_notes`, one row per site + page).
