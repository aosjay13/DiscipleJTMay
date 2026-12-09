---
name: scripture-pack
description: Make a print-ready scripture handout with every passage a study, sermon or lesson uses, quoted in full from the King James Bible and grouped by part, as a letter-size PDF and optionally a site page. Use for a scripture supplement, scripture PDF, or "all the verses for the study".
argument-hint: "<study page, note or list of references>"
---

# Scripture pack

The verses come from `scripts/kjv.mjs`, never from memory, so they are exact.

1. **Collect the references, in teaching order.**
   - From a site page: `grep -o 'class="scripture-ref">[^<]*' "<page>" | sed 's/.*>//' | awk '!seen[$0]++'`
     (add the `ref-inline` ones the same way if wanted).
   - From a note: read it once and list every reference.
2. **Write `refs.txt`** (scratchpad): a `# Part name` line before each group,
   then one reference per line (`John 3:16`, `James 1:2-5`, `Psalm 23`).
3. **Build:**
   ```bash
   node scripts/kjv.mjs pack refs.txt --out body.html
   node scripts/new-page.mjs --from "<the study's page, or the newest Scripture Supplements page>" \
     --out "<Study> - Scripture Supplement.html" --body body.html \
     --title "<Study>" --subtitle "Every Passage in Full · King James Version" \
     --eyebrow "Scripture Supplement" --tab-title "<Study> · Scripture Supplement" \
     --description "Every passage in <Study>, quoted in full from the King James Bible."
   ```
4. **PDF** (letter size, backgrounds on), with Playwright:
   ```bash
   node -e "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.argv[1]);await p.pdf({path:process.argv[2],format:'Letter',printBackground:true});await b.close()})()" "$PWD/<file>.html" "<scratchpad>/<Study> - Scripture.pdf"
   ```
   Send the PDF to the user.
5. Publishing it on the site is optional: ask, then follow the publish-teaching
   skill's steps 4-5 (card and sitemap). Otherwise delete the HTML file.

Report the number of passages and pages in one line.
