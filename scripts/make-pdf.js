// Turns docs/Quick-Start.md into docs/Chore-Deal-Quick-Start.pdf using Playwright's Chromium.
// Run from the project folder:  node scripts\make-pdf.js   (needs: npm install playwright)
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const md = fs.readFileSync(path.join(root, 'docs', 'Quick-Start.md'), 'utf8');

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');

// A small Markdown subset: # and ## headings, "- " lists, paragraphs, **bold**, *italic*.
let body = '', list = false;
for (const line of md.split(/\r?\n/)) {
  if (/^- /.test(line)) { if (!list) { body += '<ul>'; list = true; } body += '<li>' + inline(line.slice(2)) + '</li>'; continue; }
  if (list) { body += '</ul>'; list = false; }
  if (/^## /.test(line)) body += '<h2>' + inline(line.slice(3)) + '</h2>';
  else if (/^# /.test(line)) body += '<h1>' + inline(line.slice(2)) + '</h1>';
  else if (line.trim()) body += '<p>' + inline(line) + '</p>';
}
if (list) body += '</ul>';

const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Nunito:wght@400;700;800&display=swap" rel="stylesheet">
<style>
@page{size:Letter;margin:14mm 16mm}
body{font-family:Nunito,"Segoe UI",Arial,sans-serif;font-size:10.6pt;line-height:1.42;color:#1f2433}
h1{font-family:Fredoka,"Trebuchet MS",sans-serif;font-weight:600;font-size:24pt;color:#fff;background:#2f4bd8;margin:0 0 10px;padding:12px 16px;border-radius:12px}
h2{font-family:Fredoka,"Trebuchet MS",sans-serif;font-weight:600;font-size:14pt;color:#2f4bd8;margin:14px 0 4px;break-after:avoid}
p{margin:4px 0}ul{margin:4px 0 4px 18px;padding:0}li{margin:2px 0}
strong{font-weight:800}
</style></head><body>${body}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle' }).catch(() => page.setContent(html));
  await page.evaluate(() => document.fonts.ready);
  const out = path.join(root, 'docs', 'Chore-Deal-Quick-Start.pdf');
  const pdf = await page.pdf({ path: out, format: 'Letter', printBackground: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  await browser.close();
  console.log(`Wrote ${out} (${pages} page${pages === 1 ? '' : 's'})`);
})();
