// Chore Deal: browser test and screenshots (needs Playwright: npm install playwright).
// Run from the project folder:  node tests\ui-test.js
// It drives app/ChoreDeal.html in headless Chromium, then saves screenshots to marketing/screenshots/.
'use strict';
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const url = 'file:///' + path.join(root, 'app', 'ChoreDeal.html').replace(/\\/g, '/');
const shots = path.join(root, 'marketing', 'screenshots');
fs.mkdirSync(shots, { recursive: true });

let passed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message.split('\n')[0]); process.exitCode = 1; }
}
const go = async (page, tab) => { await page.click(`a[data-tab=${tab}]`); await page.waitForSelector(`.tab[data-tab=${tab}][aria-current=page]`); };
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('choreDeal.data')));

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  // ---------- Functional test ----------
  console.log('=== Browser test ===');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  await page.goto(url);

  await check('opens on a draft for the due week with sample data', async () => {
    await page.waitForSelector('.bar.draft');
    assert.match(await page.textContent('.bar h2'), /^Draft: \w{3} \w{3} \d+ – \w{3} \w{3} \d+$/);
    assert.strictEqual(await page.locator('.hand').count(), 4);
    assert.ok(await page.locator('.banner.sample').isVisible());
    assert.strictEqual(await page.locator('.card input:disabled').count(), await page.locator('.card input').count());
  });
  await check('add a person', async () => {
    await go(page, 'family');
    await page.fill('#newName', 'Sam <b>&</b>');
    await page.fill('#newAge', '12');
    await page.click('form[data-form=member] button[type=submit]');
    assert.strictEqual(await page.locator('.row.member').count(), 5);
    assert.strictEqual(await page.locator('.row.member .tag').last().textContent(), 'Age 12');
    assert.strictEqual(await page.locator('.banner.sample').count(), 0, 'sample note should go after a real edit');
  });
  await check('add a chore', async () => {
    await go(page, 'chores');
    await page.fill('#newChore', 'Water the plants');
    await page.selectOption('#newFreq', 'weekly');
    await page.fill('#newQty', '2');
    await page.click('form[data-form=chore] button[type=submit]');
    assert.strictEqual(await page.locator('.row.chore').count(), 14);
  });
  await check('lock in the week, tick a chore', async () => {
    await go(page, 'week');
    assert.strictEqual(await page.locator('.hand').count(), 5);
    assert.ok((await page.textContent('.hands')).includes('Sam <b>&</b>'), 'name shown as text, not HTML');
    await page.click('[data-act=lock]');
    await page.waitForSelector('.bar:not(.draft)');
    await page.locator('.card').first().click();
    assert.match(await page.textContent('#doneLine'), /^1 of \d+ done · next deal on Friday$/);
  });
  await check('data survives a reload', async () => {
    await page.reload();
    await page.waitForSelector('.bar:not(.draft)');
    const d = await saved(page);
    assert.strictEqual(d.members.length, 5);
    assert.strictEqual(d.chores.length, 14);
    assert.strictEqual(d.weeks.length, 1);
    assert.strictEqual(d.weeks[0].items.filter(i => i.done).length, 1);
    assert.strictEqual(await page.locator('.card.done').count(), 1);
    assert.ok(d.weeks[0].items.some(i => i.name === 'Water the plants #2'));
  });
  await check('reshuffle a saved week, then keep the old list', async () => {
    const before = JSON.stringify((await saved(page)).weeks);
    await page.click('[data-act=reshuffle]');
    await page.waitForSelector('[data-act=keepOld]');
    await page.click('[data-act=keepOld]');
    await page.waitForSelector('.bar:not(.draft)');
    assert.strictEqual(JSON.stringify((await saved(page)).weeks), before);
  });
  await check('copy list (falls back to a text box if the clipboard is blocked)', async () => {
    await page.click('[data-act=copy]');
    await page.waitForSelector('.copybox textarea');
    const t = await page.inputValue('.copybox textarea');
    assert.match(t, /^Chores for /); assert.ok(t.includes('• '));
  });
  await check('print sheet fits on one page', async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'Letter' });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    await page.emulateMedia({ media: 'screen' });
    assert.strictEqual(pages, 1, pages + ' pages');
  });
  await check('changing the deal day drops a draft and keeps history', async () => {
    await go(page, 'setup');
    await page.selectOption('#setDay', '0');
    const d = await saved(page);
    assert.strictEqual(d.settings.day, 0); assert.strictEqual(d.weeks.length, 1);
    await page.selectOption('#setDay', '5');
  });
  await check('backup downloads a JSON file with the right name', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=backup]')]);
    assert.match(dl.suggestedFilename(), /^chore-deal-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const file = await dl.path();
    await page.setInputFiles('#restoreFile', file);
    await page.waitForSelector('.restore-ok');
    assert.match(await page.textContent('.restore-ok'), /5 people, 14 chores, 1 week\./);
    await page.click('[data-act=restoreNo]');
  });
  await check('restore rejects a file that is not a backup', async () => {
    await page.setInputFiles('#restoreFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await page.waitForSelector('#restoreMsg .formerr');
  });
  await check('clear history needs two taps', async () => {
    await page.click('[data-act=clearHistory]');
    assert.match(await page.textContent('[data-act=clearHistory]'), /^Tap again to clear history$/);
    assert.strictEqual((await saved(page)).weeks.length, 1);
    await page.click('[data-act=clearHistory]');
    assert.strictEqual((await saved(page)).weeks.length, 0);
  });
  await check('erase everything shows friendly empty states', async () => {
    await page.click('[data-act=eraseAll]'); await page.click('[data-act=eraseAll]');
    await go(page, 'week');
    await page.waitForSelector('.emptystate a[href="#family"]');
  });
  await ctx.close();

  // ---------- No sideways scrolling at 360px ----------
  const narrow = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const np = await narrow.newPage();
  np.on('pageerror', e => errors.push(e.message));
  await np.goto(url);
  for (const tab of ['week', 'family', 'chores', 'rotation', 'setup']) {
    await check(`no sideways scroll at 360px: #${tab}`, async () => {
      await np.evaluate(t => { location.hash = t; }, tab);
      await np.waitForTimeout(100);
      const w = await np.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(w <= 360, 'page is ' + w + 'px wide');
    });
  }
  await narrow.close();

  // ---------- Screenshots with a realistic history ----------
  const seed = async (p) => {
    await p.goto(url);
    await p.evaluate(() => {
      const E = ChoreEngine, d = E.sampleData();
      d.sample = false;
      const due = E.dueWeekStart(E.ymd(new Date()), d.settings.day);
      for (let i = 6; i >= 0; i--) {
        const start = E.addDays(due, -7 * i);
        const r = E.deal({ members: d.members, chores: d.chores, weeks: d.weeks, settings: d.settings, start });
        r.items.forEach((it, k) => { it.done = i > 0 || k % 3 === 0; });
        d.weeks.push({ start, items: r.items });
      }
      localStorage.setItem('choreDeal.data', JSON.stringify(d));
    });
    await p.reload();
    await p.evaluate(() => document.fonts && document.fonts.ready);
  };
  const shotList = [];
  for (const scheme of ['light', 'dark']) {
    for (const [label, vp] of [['desktop', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]]) {
      const c = await browser.newContext({ viewport: vp, colorScheme: scheme, deviceScaleFactor: label === 'phone' ? 2 : 1, reducedMotion: 'reduce' });
      const p = await c.newPage();
      p.on('pageerror', e => errors.push(e.message));
      await seed(p);
      for (const tab of ['week', 'family', 'chores', 'rotation', 'setup']) {
        await p.evaluate(t => { location.hash = t; }, tab);
        await p.waitForTimeout(150);
        const file = `${tab}-${label}-${scheme}.png`;
        await p.screenshot({ path: path.join(shots, file), fullPage: tab === 'week' || tab === 'rotation' });
        shotList.push(file);
      }
      if (scheme === 'light' && label === 'desktop') {
        await p.evaluate(() => { location.hash = 'week'; window.dispatchEvent(new Event('beforeprint')); });
        await p.emulateMedia({ media: 'print' });
        await p.screenshot({ path: path.join(shots, 'print-sheet.png'), fullPage: true });
      }
      await c.close();
    }
  }
  await browser.close();

  await check('no JavaScript errors on any page', async () => assert.deepStrictEqual(errors, []));
  console.log(`\n${passed} checks passed` + (process.exitCode ? ', some FAILED' : ', all good.'));
  console.log(`Saved ${shotList.length + 1} screenshots to marketing\\screenshots\\`);
})();
