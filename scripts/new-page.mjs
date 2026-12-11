#!/usr/bin/env node
/**
 * Starts a new page from an existing one of the same kind, so the styles
 * (about 23 KB), the back bar and the footer are copied instead of retyped.
 * Only the body and the page's own words are new.
 *
 *   node scripts/new-page.mjs --from Footmen_Then_Horses.html --out New_Page.html \
 *     --body body.html --title "Page Title" --subtitle "The subtitle" \
 *     --eyebrow "Wednesday Evening Sermon · December 9, 2026" \
 *     --tab-title "Page Title · Wednesday Evening Sermon · December 2026" \
 *     --description "One or two sentences for search results." \
 *     [--footer "Closing line · Book 1:2"] [--force]
 *
 * --body is a file holding only what goes inside <div class="doc-body">.
 * Fill its Scripture first with scripts/kjv.mjs. Text is written as given,
 * so write &amp; for a literal ampersand.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const args = parseArgs(process.argv.slice(2));
for (const need of ['from', 'out', 'body', 'title']) {
  if (!args[need]) fail(`--${need} is required. See the comment at the top of this script.`);
}
if (existsSync(args.out) && !args.force) fail(`${args.out} already exists. Pass --force to replace it.`);

let html = readFileSync(args.from, 'utf8');
const body = readFileSync(args.body, 'utf8').trim();
if (/<!--kjv/.test(body)) fail(`${args.body} still has <!--kjv ...--> placeholders. Run scripts/kjv.mjs fill on it first.`);

html = swap(html, /(<h1 class="doc-title">)[\s\S]*?(<\/h1>)/, args.title, 'doc-title');
if (args.subtitle !== undefined) html = swap(html, /(<p class="doc-subtitle">)[\s\S]*?(<\/p>)/, args.subtitle, 'doc-subtitle');
if (args.eyebrow !== undefined) html = swap(html, /(<p class="header-eyebrow">)[\s\S]*?(<\/p>)/, args.eyebrow, 'header-eyebrow');
if (args.footer !== undefined) html = swap(html, /(<p class="footer-text">)[\s\S]*?(<\/p>)/, args.footer, 'footer-text');
html = swap(html, /(<title>)[\s\S]*?(<\/title>)/, args['tab-title'] ?? args.title, 'title');
if (args.description !== undefined) {
  html = swap(html, /(<meta name="description" content=")[^"]*(">)/, args.description.replace(/"/g, '&quot;'), 'meta description');
}

const open = '<div class="doc-body">';
const start = html.indexOf(open);
if (start < 0 || html.indexOf(open, start + 1) >= 0) fail(`${args.from} needs exactly one ${open}.`);
const footer = html.indexOf('<footer class="doc-footer">', start);
if (footer < 0) fail(`${args.from} has no <footer class="doc-footer"> after the body.`);
const close = html.lastIndexOf('</div>', footer);
html = html.slice(0, start + open.length) + '\n\n' + body + '\n\n  ' + html.slice(close);

writeFileSync(args.out, html);
console.log(`Wrote ${args.out} (${Math.round(html.length / 1024)} KB) from ${args.from}.`);

function swap(text, re, value, what) {
  const hits = text.match(new RegExp(re.source, 'g')) || [];
  if (hits.length !== 1) fail(`Expected one ${what} in ${args.from}, found ${hits.length}.`);
  return text.replace(re, (_, a, b) => a + value + b);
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
