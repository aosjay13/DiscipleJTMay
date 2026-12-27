#!/usr/bin/env node
/**
 * Prints a site page to a Letter PDF handout with narrow margins, using the
 * largest type that still fits the page limit. The site page is not changed.
 *
 *   node scripts/print-pdf.mjs "Level 1 Summary.html" --out handout.pdf \
 *     [--max-pages 2] [--margin 0.25in]
 *
 * 0.25in is about the least most printers can print without clipping.
 * Needs Playwright (preinstalled in cloud sessions).
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [page, ...rest] = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = rest.indexOf(`--${name}`);
  return i < 0 ? fallback : rest[i + 1];
};
const out = opt('out');
const max = Number(opt('max-pages', 2));
const margin = opt('margin', '0.25in');
if (!page || !out || !(max > 0)) fail('Usage: print-pdf.mjs <page.html> --out <file.pdf> [--max-pages 2] [--margin 0.25in]');

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
try {
  const tab = await browser.newPage();
  await tab.goto(pathToFileURL(path.resolve(page)).href, { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);

  // The running bands live in the page margin, so they go when it is narrow.
  const boxes = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right']
    .map((b) => `@${b} { content: none; background: none; border: none; }`).join(' ');
  const css = `@page { size: Letter; margin: ${margin}; ${boxes} }
    @page :first { margin: ${margin}; }
    @media print { .doc-body { padding-left: 0.2in !important; padding-right: 0.2in !important; } }`;

  let done = false;
  for (let zoom = 150; zoom >= 70 && !done; zoom -= 5) {
    await tab.evaluate(([base, z]) => {
      let el = document.getElementById('print-pdf');
      if (!el) document.head.append(el = Object.assign(document.createElement('style'), { id: 'print-pdf' }));
      el.textContent = `${base} @media print { .page { zoom: ${z}%; } }`;
    }, [css, zoom]);
    const pdf = await tab.pdf({ preferCSSPageSize: true, printBackground: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || []).length;
    if (pages && pages <= max) {
      writeFileSync(out, pdf);
      console.log(`${out}: ${pages} page(s), ${margin} margins, type at ${zoom}%.`);
      done = true;
    }
  }
  if (!done) fail(`${page} does not fit ${max} page(s) even at 70% type. Shorten it or raise --max-pages.`);
} finally {
  await browser.close();
}

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright'); } catch {
    return require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
