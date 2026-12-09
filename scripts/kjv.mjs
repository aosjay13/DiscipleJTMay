#!/usr/bin/env node
/**
 * Scripture from the King James text, fetched rather than typed, so every verse
 * is exact and no one spends time or tokens writing it out.
 *
 * Fill a page body's placeholders (writes back to the same file unless --out):
 *   node scripts/kjv.mjs fill body.html [--out filled.html]
 *     <!--kjv James 1:2-5-->         a scripture-entry with the full text
 *     <!--kjv-inline Acts 14:19-->   (Acts 14:19) as a ref-inline, no text
 *     <!--kjv-index-->               "Every Scripture in This Message": each
 *                                    reference above, in Bible order, with the
 *                                    sections it appears in (· I · IV · Closing)
 *     <!--kjv-where Label-->         names the section for the index, where the
 *                                    nearest id="artN|intro|closing" won't do
 *
 * Build a scripture pack body (one block per "# Heading" line, then refs):
 *   node scripts/kjv.mjs pack refs.txt --out body.html
 *
 * Look one up:
 *   node scripts/kjv.mjs text "Psalm 23:1-3"
 *
 * References: "John 3:16", "James 1:2-5", "Matthew 5:48-6:1", "Psalm 23",
 * "Jude 3", "Romans 8:28, 31" (pieces joined with an ellipsis).
 * Chapters are cached in .cache/kjv/ so a page is fetched once.
 * Source: bible-api.com (public-domain KJV).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const BOOKS = [
  ['GEN', 'Genesis'], ['EXO', 'Exodus'], ['LEV', 'Leviticus'], ['NUM', 'Numbers'], ['DEU', 'Deuteronomy'],
  ['JOS', 'Joshua'], ['JDG', 'Judges'], ['RUT', 'Ruth'], ['1SA', '1 Samuel'], ['2SA', '2 Samuel'],
  ['1KI', '1 Kings'], ['2KI', '2 Kings'], ['1CH', '1 Chronicles'], ['2CH', '2 Chronicles'], ['EZR', 'Ezra'],
  ['NEH', 'Nehemiah'], ['EST', 'Esther'], ['JOB', 'Job'], ['PSA', 'Psalms', 'Psalm'], ['PRO', 'Proverbs'],
  ['ECC', 'Ecclesiastes'], ['SNG', 'Song of Solomon', 'Song of Songs'], ['ISA', 'Isaiah'], ['JER', 'Jeremiah'],
  ['LAM', 'Lamentations'], ['EZK', 'Ezekiel'], ['DAN', 'Daniel'], ['HOS', 'Hosea'], ['JOL', 'Joel'],
  ['AMO', 'Amos'], ['OBA', 'Obadiah'], ['JON', 'Jonah'], ['MIC', 'Micah'], ['NAM', 'Nahum'],
  ['HAB', 'Habakkuk'], ['ZEP', 'Zephaniah'], ['HAG', 'Haggai'], ['ZEC', 'Zechariah'], ['MAL', 'Malachi'],
  ['MAT', 'Matthew'], ['MRK', 'Mark'], ['LUK', 'Luke'], ['JHN', 'John'], ['ACT', 'Acts'],
  ['ROM', 'Romans'], ['1CO', '1 Corinthians'], ['2CO', '2 Corinthians'], ['GAL', 'Galatians'], ['EPH', 'Ephesians'],
  ['PHP', 'Philippians'], ['COL', 'Colossians'], ['1TH', '1 Thessalonians'], ['2TH', '2 Thessalonians'],
  ['1TI', '1 Timothy'], ['2TI', '2 Timothy'], ['TIT', 'Titus'], ['PHM', 'Philemon'], ['HEB', 'Hebrews'],
  ['JAS', 'James'], ['1PE', '1 Peter'], ['2PE', '2 Peter'], ['1JN', '1 John'], ['2JN', '2 John'],
  ['3JN', '3 John'], ['JUD', 'Jude'], ['REV', 'Revelation'],
];
const ONE_CHAPTER = new Set(['OBA', 'PHM', '2JN', '3JN', 'JUD']);
const BY_NAME = new Map();
BOOKS.forEach(([id, ...names], order) => {
  for (const n of names) BY_NAME.set(n.toLowerCase(), { id, order });
});
const CACHE = path.join(process.cwd(), '.cache', 'kjv');

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'fill') await fill(rest);
else if (cmd === 'pack') await pack(rest);
else if (cmd === 'text') console.log(await passage(rest.join(' ')));
else fail('Use: kjv.mjs fill <file> | pack <refs.txt> --out <file> | text "<reference>". See the top of this script.');

async function fill(argv) {
  const file = argv[0];
  if (!file) fail('kjv.mjs fill <file> [--out <file>]');
  const out = flag(argv, '--out') || file;
  let html = readFileSync(file, 'utf8');
  const seen = new Map();
  const tags = [...html.matchAll(/<!--kjv(-inline|-where|-index)?\s*([^>]*?)\s*-->/g)];

  // Work out the section each placeholder sits in, for the index.
  for (const t of tags) {
    if (t[1] === '-index' || t[1] === '-where') continue;
    const ref = t[2].trim();
    const where = sectionAt(html, t.index);
    const key = canonical(ref);
    if (!seen.has(key)) seen.set(key, { ref, where: [], sort: sortKey(ref) });
    const entry = seen.get(key);
    if (where && !entry.where.includes(where)) entry.where.push(where);
  }

  const texts = new Map();
  for (const t of tags) {
    if (t[1] === undefined && !texts.has(t[2].trim())) texts.set(t[2].trim(), await passage(t[2].trim()));
  }
  for (const e of seen.values()) if (!texts.has(e.ref)) texts.set(e.ref, await passage(e.ref));

  html = html.replace(/<!--kjv(-inline|-where|-index)?\s*([^>]*?)\s*-->/g, (_, kind, ref) => {
    ref = ref.trim();
    if (kind === '-where') return '';
    if (kind === '-inline') return `<span class="ref-inline">(${show(ref)})</span>`;
    if (kind === '-index') {
      return [...seen.values()]
        .sort((a, b) => a.sort - b.sort)
        .map(e => {
          const where = e.where.length ? ` <span class="index-where">· ${e.where.join(' · ')}</span>` : '';
          return `<div class="index-entry"><span class="scripture-ref">${show(e.ref)}${where}</span><span class="scripture-text">${texts.get(e.ref)}</span></div>`;
        })
        .join('\n');
    }
    return entry(ref, texts.get(ref));
  });
  writeFileSync(out, html);
  console.log(`${out}: ${texts.size} passages filled, ${seen.size} in the index list.`);
}

async function pack(argv) {
  const file = argv[0];
  const out = flag(argv, '--out');
  if (!file || !out) fail('kjv.mjs pack <refs.txt> --out <body.html>');
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const blocks = [];
  let current = null;
  let count = 0;
  for (const line of lines) {
    if (line.startsWith('#')) {
      current = { label: line.replace(/^#+\s*/, ''), refs: [] };
      blocks.push(current);
    } else {
      if (!current) { current = { label: 'Scripture', refs: [] }; blocks.push(current); }
      current.refs.push(line);
    }
  }
  const html = [];
  for (const b of blocks) {
    html.push(`<div class="scripture-block"><p class="scripture-label">${b.label}</p>`);
    for (const ref of b.refs) { html.push(entry(ref, await passage(ref))); count++; }
    html.push('</div>', '');
  }
  writeFileSync(out, html.join('\n'));
  console.log(`${out}: ${count} passages in ${blocks.length} groups.`);
}

function entry(ref, text) {
  return `<div class="scripture-entry"><span class="scripture-ref">${show(ref)}</span><span class="scripture-text">${text}</span></div>`;
}

// The section label for the index: the nearest kjv-where marker, or else the
// nearest element id before the placeholder (art3 -> III, intro -> Intro).
function sectionAt(html, at) {
  const before = html.slice(0, at);
  const marker = before.lastIndexOf('<!--kjv-where');
  const id = [...before.matchAll(/<(?:section|div)\b[^>]*\bid="([^"]+)"/g)].pop();
  if (marker >= 0 && (!id || marker > id.index)) {
    return before.slice(marker).match(/<!--kjv-where\s*([^>]*?)\s*-->/)?.[1] || '';
  }
  if (!id) return '';
  const art = id[1].match(/^art(\d+)$/);
  if (art) return roman(Number(art[1]));
  return id[1].charAt(0).toUpperCase() + id[1].slice(1);
}

function roman(n) {
  const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of map) while (n >= v) { s += r; n -= v; }
  return s;
}

function parse(ref) {
  const m = ref.trim().match(/^((?:[123]\s+)?[A-Za-z][A-Za-z ]*?)\s+(\d+)(?::([\d,\s\-–]+(?::\d+)?)|[-–](\d+))?$/);
  if (!m) fail(`Can't read the reference "${ref}".`);
  const book = BY_NAME.get(m[1].replace(/\s+/g, ' ').toLowerCase());
  if (!book) fail(`Unknown book in "${ref}".`);
  let chapter = Number(m[2]);
  let rest = m[3];
  if (!rest && ONE_CHAPTER.has(book.id)) { rest = String(chapter); chapter = 1; }
  const pieces = [];
  if (!rest && m[4]) {
    pieces.push({ from: [chapter, 1], to: [Number(m[4]), Infinity] });
  } else if (!rest) {
    pieces.push({ from: [chapter, 1], to: [chapter, Infinity] });
  } else {
    for (const part of rest.split(',').map(s => s.trim()).filter(Boolean)) {
      const r = part.match(/^(\d+)(?:\s*[-–]\s*(\d+)(?::(\d+))?)?$/);
      if (!r) fail(`Can't read the verses "${part}" in "${ref}".`);
      const from = [chapter, Number(r[1])];
      const to = r[3] ? [Number(r[2]), Number(r[3])] : [chapter, Number(r[2] ?? r[1])];
      pieces.push({ from, to });
    }
  }
  return { book, pieces };
}

async function passage(ref) {
  const { book, pieces } = parse(ref);
  const parts = [];
  for (const p of pieces) {
    const words = [];
    for (let c = p.from[0]; c <= p.to[0]; c++) {
      const verses = await chapterText(book.id, c);
      for (const v of verses) {
        const after = c > p.from[0] || v.verse >= p.from[1];
        const before = c < p.to[0] || v.verse <= p.to[1];
        if (after && before) words.push(v.text);
      }
    }
    if (!words.length) fail(`No verses found for "${ref}".`);
    parts.push(words.join(' '));
  }
  return parts.join(' &hellip; ');
}

async function chapterText(id, chapter) {
  const file = path.join(CACHE, `${id}-${chapter}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const url = `https://bible-api.com/data/kjv/${id}/${chapter}`;
  let body;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 429 && attempt < 5) { await sleep(5000 * attempt); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      body = await res.json();
      break;
    } catch (err) {
      if (attempt >= 5) {
        try { body = JSON.parse(execFileSync('curl', ['-fsS', url], { encoding: 'utf8' })); break; }
        catch { fail(`Couldn't fetch ${url}: ${err.message}`); }
      }
      await sleep(2000 * attempt);
    }
  }
  const verses = body.verses.map(v => ({ verse: v.verse, text: clean(v.text) }));
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(verses));
  await sleep(1200); // stay well inside the site's request limit
  return verses;
}

function clean(text) {
  return text.replace(/\s+/g, ' ').trim()
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function show(ref) {
  return ref.trim().replace(/(\d)\s*-\s*(\d)/g, '$1–$2');
}

function canonical(ref) {
  return show(ref).replace(/\s+/g, ' ').toLowerCase();
}

function sortKey(ref) {
  const { book, pieces } = parse(ref);
  return book.order * 1e6 + pieces[0].from[0] * 1e3 + pieces[0].from[1];
}

function flag(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
