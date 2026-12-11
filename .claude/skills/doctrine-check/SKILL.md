---
name: doctrine-check
description: Check a lesson, sermon, page or note against the church's Bylaws of Faith and Practice and list anything that conflicts with them, without editing. Use when asked whether a lesson lines up with the bylaws, for an alignment check, or before publishing doctrine material.
argument-hint: "<page, note or file>"
context: fork
---

# Doctrine check

Runs in its own context so the bylaws and the lesson don't fill the main
conversation. Return only the findings.

1. Read the bylaws as text, not HTML:
   `sed -n '/<body/,$p' "001 - Bylaws of Faith and Practice.html" | sed 's/<[^>]*>//g' | grep -v '^[[:space:]]*$'`
   (about 38 KB). The design skill's `references/bylaws-source.md` is a short
   summary if only a quick check is needed.
2. Read the material being checked once (for a site page, the same `sed` on it).
3. Compare teaching to teaching: what the material says against what the
   bylaws hold. Look especially at the Law and grace, the Sabbath and feasts,
   salvation and falling from grace, baptism and the Holy Ghost, church order,
   and marriage.
4. Report, most serious first, at most about 15 lines:
   - **Conflict:** the material's words (short quote and where) · what the bylaws
     hold, in plain words · a suggested fix
   - **Unclear:** wording a reader could take against the bylaws
   - **Citations:** any "Article"/"Section" numbers in student-facing text (the
     house voice never cites them)
   End with one line: `No conflicts found` or the count of each kind.
5. Don't edit anything. The user decides what to change.
