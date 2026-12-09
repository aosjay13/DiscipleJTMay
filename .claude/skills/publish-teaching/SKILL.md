---
name: publish-teaching
description: Publish a sermon, Bible study, teaching, doctrine paper, class lesson or Through the Word chapter on the DiscipleJTMay site from a vault note, Drive file or pasted text. Builds the page in the house style, adds its card to the right index page, updates the sitemap, pushes and confirms it is live. Use when asked to publish, post, add or put a message on the site.
argument-hint: "<note title or file> [sermon|study|teaching|history|doctrine|lesson N|chapter Book N]"
---

# Publish a teaching

The scripts do the mechanical parts so you only write the body. Never read an
index page (Teachings, Doctrine, Discipleship Class) whole, never retype the page
styles, and never type out Bible verses.

## 1. Source

Use what the user gave: a file path, an attachment, pasted text, or a vault note.
Vault notes are in Google Drive under `Jay's Vault/Teaching` (sermons in
`05_My Messages`): find it with the Drive connector by title. Read it once.

## 2. Where it goes

| Kind | File name | Index | Where |
|---|---|---|---|
| Sermon | `Title_With_Underscores.html` | `Teachings.html` | `--category cat-sermons` |
| Monthly Bible study | same | `Teachings.html` | `--category cat-biblestudies` |
| Teaching document | same | `Teachings.html` | `--category cat-teachings` |
| History study | same | `Teachings.html` | `--category cat-history` |
| Doctrine paper | `NNN_-_Title_With_Underscores.html` (next number after the highest `NNN_-_` file) | `Doctrine.html` | `--category` from `--list` |
| Class lesson | `N.1 - Lesson - Title.html` | `Discipleship Class.html` | `--lesson N` (new lesson: add `--lesson-title`) |
| Chapter | `Through the Word - <Book> <N>.html` | the book page | `--chapter "<Book> <N>"` |

`node scripts/add-card.mjs --list <index>` prints the categories (or lessons)
and the newest page in each. Ask only if the kind is unclear.

## 3. Write the body

1. **Shell page:** the newest page of the same kind, from `--list`.
2. Look at how that page's body is built, one slice only:
   `sed -n '/<div class="doc-body">/,/<\/section>/p' "<shell>" | head -90`.
   Use the same components (the theological-class-designer skill lists them all)
   and the same section ids: `intro`, `art1`, `art2`..., `closing`, `related`,
   `scriptures`.
3. Write only the inside of `<div class="doc-body">` to a scratch file
   (`body.html` in the scratchpad), keeping the source's words, order and
   points. Follow the design skill's doctrine voice: plain teaching language,
   no "Article I" or "Section 2" citations.
4. **Scripture as placeholders, never typed:**
   - `<!--kjv James 1:2-5-->` a passage quoted in full (inside a `scripture-block`)
   - `<!--kjv-inline Acts 14:19-->` a reference in a sentence
   - `<!--kjv-index-->` once, inside the "Every Scripture in This Message" section
5. Class lessons: follow the newest lesson's layout (recent lessons hold the
   lesson, the study questions and the teacher's answer key in one document).
   Make the student/teacher pair from the design skill only when asked.

## 4. Build and link

```bash
node scripts/kjv.mjs fill body.html
node scripts/new-page.mjs --from "<shell>" --out "<new file>" --body body.html \
  --title "..." --subtitle "..." --eyebrow "..." --tab-title "..." \
  --description "..." --footer "..."
node scripts/add-card.mjs --index "<index>" <where> --page "<new file>" \
  --tag "..." --title "..." --blurb "..."
node scripts/generate-sitemap.mjs
```

Copy the eyebrow, tab-title and footer patterns from the shell page's own
(`grep -n 'header-eyebrow\|<title>\|footer-text' "<shell>"`). The card blurb is
one or two sentences in the style of its neighbours. A chapter page needs only
`--chapter`; the deploy refreshes the chapter counts.

Check: `grep -c '<!--kjv' "<new file>"` prints 0, and `git status` shows only the
new page, its index and `sitemap.xml`.

## 5. Ship and confirm

Commit as `Add the <kind> <Title> to the <index> page.` Then open a pull
request and merge it, or push to `main` if the user said to. In cloud sessions
`gh pr` is refused; use REST with `R=repos/aosjay13/DiscipleJTMay`:
`gh api $R/pulls -f title=... -f head=<branch> -f base=main -f body=...`, then
`gh api -X PUT $R/pulls/<n>/merge -f merge_method=squash`. A push to `main`
deploys through `.github/workflows/deploy.yml`. When that run finishes:

```bash
curl -s -o /dev/null -w '%{http_code}\n' "https://disciplejtmay.jtmay3.workers.dev/<file name without .html, URL-encoded>"
```

200 means live. Report the live link in one line. Only start `npx wrangler dev`
to look at the page if the user asks or the layout changed.
