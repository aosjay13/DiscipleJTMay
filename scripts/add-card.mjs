#!/usr/bin/env node
/**
 * Adds a page's card to an index page, so nobody has to open (and pay to read)
 * a 20-60 KB index just to paste seven lines into it.
 *
 * See what an index holds (category ids, names and card counts):
 *   node scripts/add-card.mjs --list Teachings.html
 *
 * Add a card at the end of a category (Teachings.html, Doctrine.html):
 *   node scripts/add-card.mjs --index Teachings.html --category cat-sermons \
 *     --page Footmen_Then_Horses.html --tag "Wednesday Evening &middot; December 2026" \
 *     --title "Footmen, Then Horses" --blurb "One or two sentences."
 *   Doctrine.html's "Seven Teachings" style count goes up by one by itself.
 *
 * Add a card to a Discipleship Class lesson (a new lesson needs --lesson-title):
 *   node scripts/add-card.mjs --index "Discipleship Class.html" --lesson 8 \
 *     --lesson-title "Water Baptism" --page "8.1 - Lesson - Water Baptism.html" \
 *     --tag "The Whole Lesson" --title "Water Baptism" --blurb "..."
 *
 * Point a Through the Word chapter card at its new page:
 *   node scripts/add-card.mjs --chapter "Genesis 3"
 *
 * Text is written as given: use HTML entities (&amp; &rsquo; &middot;).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const args = parseArgs(process.argv.slice(2));


function list(file) {
  const html = readFileSync(file, 'utf8');
  const re = /<div class="(category|level)"(?: id="([^"]+)")?>\s*<div class="(?:category|level)-head"><h3>([\s\S]*?)<\/h3><span class="count">([\s\S]*?)<\/span>/g;
  let m;
  const heads = [];
  while ((m = re.exec(html))) heads.push({ at: m.index, id: m[2] || '(no id)', name: m[3], count: m[4] });
  heads.forEach((h, i) => {
    const end = i + 1 < heads.length ? heads[i + 1].at : html.length;
    const links = [...html.slice(h.at, end).matchAll(/class="doc-card" href="\.\/([^"]+)"/g)];
    const last = links.length ? `  last: ${decodeURIComponent(links[links.length - 1][1])}.html` : '';
    console.log(`${h.id.padEnd(22)} ${String(links.length).padStart(3)} cards  ${h.name}  [${h.count}]${last}`);
  });
  const lessons = [...html.matchAll(/<!-- LESSON (\d+) -->\s*<p class="lesson-title"[^>]*>([\s\S]*?)<span><\/span><\/p>/g)];
  for (const l of lessons) {
    const grid = html.slice(l.index, html.indexOf('</div>', l.index));
    const links = [...grid.matchAll(/class="doc-card" href="\.\/([^"]+)"/g)].map(x => decodeURIComponent(x[1]) + '.html');
    console.log(`  lesson ${l[1]}: ${l[2].trim()}  pages: ${links.join(' | ')}`);
  }
}

function chapter(spec) {
  const m = spec.match(/^(.+?)\s+(\d+)$/);
  if (!m) fail('--chapter takes "<Book> <number>", like "Genesis 3".');
  const [, book, n] = m;
  const page = `Through the Word - ${book} ${n}.html`;
  if (!existsSync(page)) fail(`${page} does not exist yet. Write the chapter page first.`);
  const file = `Through the Word - ${book}.html`;
  let html = readFileSync(file, 'utf8');
  const soon = `href="./Through%20the%20Word%20-%20Coming%20Soon?book=${encodeURIComponent(book)}&amp;chapter=${n}"`;
  const hits = html.split(soon).length - 1;
  if (hits !== 1) fail(`Expected one Coming Soon link for ${book} ${n} in ${file}, found ${hits}.`);
  html = html.replace(soon, `href="${href(page)}"`);
  writeFileSync(file, html);
  console.log(`${file}: chapter ${n} now links to ${page}. The deploy refreshes the chapter counts.`);
}

function addCard() {
  for (const need of ['index', 'page', 'tag', 'title', 'blurb']) {
    if (!args[need]) fail(`--${need} is required. See the comment at the top of this script.`);
  }
  if (!existsSync(args.page)) fail(`${args.page} does not exist. Make the page first.`);
  let html = readFileSync(args.index, 'utf8');
  const link = href(args.page);
  if (html.includes(`href="${link}"`)) fail(`${args.index} already has a card for ${args.page}.`);

  const card = [
    `        <a class="doc-card" href="${link}">`,
    `          <span class="doc-tag">${args.tag}</span>`,
    `          <h4>${args.title}</h4>`,
    `          <p>${args.blurb}</p>`,
    `          <span class="read">Read</span>`,
    `        </a>`,
  ].join('\n');

  let gridStart;
  let where;
  if (args.category) {
    const open = `<div class="category" id="${args.category}">`;
    const at = html.indexOf(open);
    if (at < 0) fail(`No category ${args.category} in ${args.index}. Run --list to see them.`);
    const catEnd = divEnd(html, at);
    gridStart = html.lastIndexOf('<div class="doc-grid">', catEnd);
    if (gridStart < at) fail(`Category ${args.category} has no doc-grid.`);
    where = args.category;
  } else if (args.lesson) {
    const marker = `<!-- LESSON ${args.lesson} -->`;
    let at = html.indexOf(marker);
    if (at < 0) {
      if (!args['lesson-title']) fail(`Lesson ${args.lesson} is new: pass --lesson-title too.`);
      const last = [...html.matchAll(/<!-- LESSON (\d+) -->/g)].pop();
      if (!last) fail(`${args.index} has no <!-- LESSON n --> blocks.`);
      const lastGrid = html.indexOf('<div class="doc-grid">', last.index);
      const after = divEnd(html, lastGrid);
      const block = `\n\n      ${marker}\n      <p class="lesson-title" style="margin-top:2.8rem;">Lesson ${args.lesson} &middot; ${args['lesson-title']} <span></span></p>\n      <div class="doc-grid">\n      </div>`;
      html = html.slice(0, after) + block + html.slice(after);
      at = html.indexOf(marker);
    }
    gridStart = html.indexOf('<div class="doc-grid">', at);
    where = `lesson ${args.lesson}`;
  } else {
    fail('Pass --category (Teachings, Doctrine) or --lesson (Discipleship Class).');
  }

  const close = divEnd(html, gridStart) - '</div>'.length;
  const inside = html.slice(gridStart, close);
  const spaced = /<\/a>\n\n/.test(inside);
  const head = html.slice(0, close).replace(/\s*$/, '');
  const fresh = head.endsWith('<div class="doc-grid">');
  html = head + (fresh ? '\n' : spaced ? '\n\n' : '\n') + card + (spaced ? '\n\n' : '\n') + '      ' + html.slice(close);
  if (args.category) html = bumpCount(html, html.indexOf(`<div class="category" id="${args.category}">`));
  writeFileSync(args.index, html);
  console.log(`${args.index}: added "${args.title}" to ${where}.`);
}

// Index just past the </div> that closes the <div ...> starting at `from`.
function divEnd(html, from) {
  const re = /<div\b|<\/div>/g;
  re.lastIndex = from;
  let depth = 0;
  let m;
  while ((m = re.exec(html))) {
    depth += m[0] === '</div>' ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  fail('Unbalanced <div> tags.');
}

const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

// Doctrine.html counts its cards in words ("Seven Teachings"); "Growing" and the like stay as they are.
function bumpCount(html, catAt) {
  const re = /(<span class="count">)(\w+) (Teachings?)(<\/span>)/y;
  const headAt = html.indexOf('<span class="count">', catAt);
  re.lastIndex = headAt;
  const m = re.exec(html);
  if (!m) return html;
  const n = WORDS.indexOf(m[2]);
  if (n < 0 || n + 1 >= WORDS.length) return html;
  const now = `${m[1]}${WORDS[n + 1]} Teachings${m[4]}`;
  return html.slice(0, headAt) + now + html.slice(headAt + m[0].length);
}

function href(page) {
  return './' + encodeURIComponent(page.replace(/\.html$/, ''));
}

function parseArgs(list) {
  const out = {};
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) fail(`Unexpected argument: ${list[i]}`);
    const key = list[i].slice(2);
    const next = list[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (args.list) list(args.list);
else if (args.chapter) chapter(args.chapter);
else addCard();
