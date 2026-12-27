# Notes for coding agents

Loaded into every session, so it stays short: facts that save rediscovering the
site. Change it only when a command or the layout changes.

- A static site with no build step: every page is a hand-written `.html` file in
  the root, served at its clean URL (`./One_Law`). Preview with `npx wrangler dev`
  (README explains why a plain file server 404s).
- A push to `main` deploys (`.github/workflows/deploy.yml`), which also refreshes
  the Through the Word chapter counts.
- The index pages (`Teachings.html`, `Doctrine.html`, `Discipleship Class.html`,
  `Through the Word*.html`) are 20-60 KB: don't read them whole.
  `node scripts/add-card.mjs --list <file>` shows their categories and newest pages,
  and the same script adds cards.
- Publishing a page: the `publish-teaching` skill. Its scripts: `new-page.mjs`
  copies an existing page's shell (styles, header, footer), `kjv.mjs` fills
  Scripture from the KJV and builds the scripture index, `add-card.mjs` links the
  page, `generate-sitemap.mjs` must run after a page is added or renamed.
- Never type Bible verses out: use `scripts/kjv.mjs`.
- House style and doctrine voice: the `theological-class-designer` skill.
- `.assetsignore` keeps `.claude/`, `CLAUDE.md` and `.cache/` off the live site.
- Printable PDF of a page: `node scripts/print-pdf.mjs "<page>.html" --out <file>.pdf`.
  Handouts are Letter, 2 pages at most, with narrow 0.25in margins (never the
  pages' own ~0.7in); the script picks the largest type that fits. Send the PDF
  to the user.
