// Makes the 10 Etsy listing images (2700 x 2025, 4:3; Etsy asks for 2000+ px each way) in marketing/listing-images/,
// the Gumroad cover (2560 x 1440) and square thumbnail (1200 x 1200) in marketing/gumroad/,
// and a Pinterest pin (2000 x 3000, 2:3) in marketing/pinterest/.
// Run from the project folder:  node scripts\make-listing-images.js   (needs: npm install playwright)
// Add "etsy", "gumroad" or "pinterest" at the end to make just that set.
// Step 1 takes crisp, high-resolution screenshots of the app with a sample family.
// Step 2 lays each listing image out as an HTML page and renders it to PNG.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const appUrl = 'file:///' + path.join(root, 'app', 'ChoreDeal.html').replace(/\\/g, '/');
const outDir = path.join(root, 'marketing', 'listing-images');
const srcDir = path.join(outDir, '_src');
fs.mkdirSync(srcDir, { recursive: true });

// ------------------------------------------------------------ step 1: app screenshots
async function seeded(browser, opts) {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', ...opts });
  const page = await ctx.newPage();
  await page.goto(appUrl);
  await page.evaluate(() => {
    let a = 20261205; // fixed seed so the images are repeatable
    const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const E = ChoreEngine, d = E.sampleData();
    d.sample = false;
    const due = E.dueWeekStart(E.ymd(new Date()), d.settings.day);
    for (let i = 6; i >= 0; i--) {
      const start = E.addDays(due, -7 * i);
      const r = E.deal({ members: d.members, chores: d.chores, weeks: d.weeks, settings: d.settings, start, rng: rnd });
      r.items.forEach((it, k) => { it.done = i > 0 || k % 4 === 1; });
      d.weeks.push({ start, items: r.items });
    }
    localStorage.setItem('choreDeal.data', JSON.stringify(d));
  });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}
async function tab(page, t) {
  await page.evaluate(x => { location.hash = x; }, t);
  await page.waitForSelector(`.tab[data-tab=${t}][aria-current=page]`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
}
const src = f => path.join(srcDir, f);

async function captureApp(browser) {
  // Desktop, light
  let { ctx, page } = await seeded(browser, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2.5 });
  await page.screenshot({ path: src('week-desktop.png') });
  await page.locator('.hands').screenshot({ path: src('hands.png') });
  await tab(page, 'rotation');
  await page.screenshot({ path: src('rotation-desktop.png'), clip: { x: 0, y: 0, width: 1280, height: 800 } });
  await tab(page, 'chores');
  await page.screenshot({ path: src('chores-desktop.png') });
  await tab(page, 'family');
  await page.screenshot({ path: src('family-desktop.png') });
  await tab(page, 'setup');
  await page.screenshot({ path: src('setup-desktop.png') });
  await ctx.close();

  // Print sheet at US Letter width
  ({ ctx, page } = await seeded(browser, { viewport: { width: 560, height: 980 }, deviceScaleFactor: 3 }));
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await page.emulateMedia({ media: 'print' });
  await page.locator('#printSheet').screenshot({ path: src('print.png') });
  await ctx.close();

  // Phones, light and dark
  for (const scheme of ['light', 'dark']) {
    ({ ctx, page } = await seeded(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: scheme, isMobile: true, hasTouch: true }));
    await page.screenshot({ path: src(`week-phone-${scheme}.png`) });
    if (scheme === 'light') { await tab(page, 'rotation'); await page.screenshot({ path: src('rotation-phone.png') }); }
    await ctx.close();
  }
}

// ------------------------------------------------------------ step 2: listing images
const C = { cobalt: '#2f4bd8', tomato: '#e0472b', purple: '#9a37a8', teal: '#12968a', gold: '#c98a00', ink: '#1f2433', cream: '#fbf7f0' };

const baseCss = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1200px;height:900px;overflow:hidden}
body{font-family:Nunito,"Segoe UI",sans-serif;color:${C.ink};background:${C.cream};position:relative}
h1{font-family:Fredoka,"Trebuchet MS",sans-serif;font-weight:600;line-height:1.05;letter-spacing:-.5px}
.sub{font-size:27px;line-height:1.35;color:#4a5164;font-weight:600}
.browser{background:#fff;border-radius:16px;box-shadow:0 30px 70px rgba(20,24,60,.25),0 6px 16px rgba(20,24,60,.12);overflow:hidden;border:1px solid #d9dceb}
.browser .bar{height:34px;background:#eceef5;display:flex;align-items:center;gap:7px;padding:0 14px;border-bottom:1px solid #dcdfea}
.browser .bar i{width:11px;height:11px;border-radius:50%;background:#ff6159}
.browser .bar i:nth-child(2){background:#ffbd2e}.browser .bar i:nth-child(3){background:#28c941}
.browser .bar span{margin-left:14px;flex:1;max-width:380px;height:21px;border-radius:11px;background:#fff;font-size:12px;color:#6b7186;display:flex;align-items:center;padding-left:12px;font-weight:700}
.browser img{display:block;width:100%}
.browser .vp{overflow:hidden}
.phone{background:#15171f;border-radius:54px;padding:13px;box-shadow:0 30px 70px rgba(20,24,60,.35),0 6px 16px rgba(20,24,60,.15);position:relative}
.phone .scr{border-radius:42px;overflow:hidden;background:#2f4bd8;padding-top:40px}
.phone img{display:block;width:100%}
.phone::before{content:"";position:absolute;top:24px;left:50%;transform:translateX(-50%);width:90px;height:24px;border-radius:14px;background:#15171f;z-index:2}
.badge{display:inline-flex;align-items:center;gap:10px;font-weight:800;font-size:21px;padding:10px 20px;border-radius:999px;background:#fff;color:${C.ink};box-shadow:0 4px 14px rgba(0,0,0,.08)}
.badge b{width:12px;height:12px;border-radius:50%;background:${C.tomato}}
.brand{position:absolute;left:60px;bottom:36px;display:flex;align-items:center;gap:12px;font-family:Fredoka,sans-serif;font-weight:600;font-size:24px;color:${C.cobalt}}
.brand small{font-family:Nunito,sans-serif;font-weight:700;font-size:18px;color:#6b7186}
.card{position:absolute;width:120px;height:168px;border-radius:14px;background:#fff;box-shadow:0 10px 26px rgba(20,24,60,.18);border:1px solid #e3e5ee}
.card::after{content:attr(data-l);position:absolute;top:10px;left:14px;font-family:Fredoka,sans-serif;font-weight:600;font-size:30px;color:var(--c)}
.card::before{content:"";position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:var(--c);opacity:.9}
`;
const logo = `<svg width="34" height="38" viewBox="0 0 64 70"><rect x="10" y="8" width="38" height="54" rx="7" fill="${C.cobalt}" opacity=".25" transform="rotate(-12 29 35)"/><rect x="16" y="6" width="38" height="56" rx="7" fill="#fff" stroke="${C.cobalt}" stroke-width="4"/><path d="M24 34l7 7 14-16" fill="none" stroke="${C.tomato}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const brand = (light) => `<div class="brand" ${light ? 'style="color:#fff"' : ''}>${logo}Chore Deal <small ${light ? 'style="color:rgba(255,255,255,.8)"' : ''}>· Digital download</small></div>`;
const browser = (img, h) => `<div class="browser"><div class="bar"><i></i><i></i><i></i><span>ChoreDeal.html</span></div><div class="vp" style="height:${h}px"><img src="${img}"></div></div>`;
const phone = (img) => `<div class="phone"><div class="scr"><img src="${img}"></div></div>`;

const slides = {
  '01-hero': `
<style>body{background:linear-gradient(160deg,${C.cobalt} 0%,#2238a8 100%);color:#fff}
.t{position:absolute;left:60px;top:58px;width:1080px}
.t h1{font-size:72px}.t .sub{color:rgba(255,255,255,.9);margin-top:12px;font-size:27px}
.lap{position:absolute;left:60px;top:300px;width:860px}
.ph{position:absolute;right:62px;top:262px;width:262px}
.b{position:absolute;right:60px;bottom:34px}</style>
<div class="t"><h1>Fair, rotating chores<br>for the whole family</h1><div class="sub">Deals out the chores evenly, by age, and rotates them for you.</div></div>
<div class="lap">${browser('week-desktop.png', 470)}</div>
<div class="ph">${phone('week-phone-light.png')}</div>
${brand(true)}
<div class="b"><span class="badge"><b></b>Phone · Tablet · Computer</span></div>`,

  '02-the-deal': `
<style>.t{position:absolute;left:60px;top:56px;width:1080px}.t h1{font-size:66px}.t .sub{margin-top:12px}
.h{position:absolute;left:60px;right:60px;top:240px;background:#fff;border-radius:22px;padding:22px;box-shadow:0 24px 60px rgba(20,24,60,.16)}
.h img{display:block;width:100%}</style>
<div class="t"><h1>Everyone gets a fair hand,<br>every week</h1><div class="sub">Each person gets their own column of chore cards to tick off.</div></div>
<div class="h"><img src="hands.png"></div>
${brand()}`,

  '03-fridge-chart': `
<style>body{background:linear-gradient(90deg,#d9dde3 0%,#eef0f3 45%,#e3e6ea 100%)}
.t{position:absolute;left:60px;top:150px;width:470px}.t h1{font-size:64px}.t .sub{margin-top:18px}
.t ul{margin-top:26px;list-style:none;font-size:24px;font-weight:700;line-height:1.7}
.t li::before{content:"✓";color:${C.tomato};font-weight:900;margin-right:12px}
.paper{position:absolute;right:80px;top:170px;width:600px;background:#fff;padding:30px 28px;transform:rotate(2.2deg);box-shadow:0 22px 50px rgba(0,0,0,.22),0 2px 4px rgba(0,0,0,.08);overflow:hidden}
.paper img{width:100%;display:block}
.mag{position:absolute;right:340px;top:142px;width:62px;height:62px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8a70,${C.tomato} 60%,#a92f18);box-shadow:0 8px 16px rgba(0,0,0,.3);z-index:3}</style>
<div class="t"><h1>Print a chart for the fridge</h1><div class="sub">One clean black and white page, ready to stick up.</div>
<ul><li>A tick box for every chore</li><li>Daily boxes for daily jobs</li><li>Fits on one page</li></ul></div>
<div class="paper"><img src="print.png"></div><div class="mag"></div>
${brand()}`,

  '04-rotation': `
<style>.t{position:absolute;left:60px;top:56px;width:1080px}.t h1{font-size:62px}.t .sub{margin-top:12px}
.w{position:absolute;left:150px;right:150px;top:236px}</style>
<div class="t"><h1>Rotates chores so nobody's stuck<br>with the same job</h1><div class="sub">See who did what, week by week, and how many chores everyone has done.</div></div>
<div class="w">${browser('rotation-desktop.png', 490)}</div>
${brand()}`,

  '05-age-limits': `
<style>.t{position:absolute;left:60px;top:56px;width:1080px}.t h1{font-size:64px}.t .sub{margin-top:12px}
.w{position:absolute;left:60px;width:700px;top:236px}
.ages{position:absolute;right:60px;top:250px;width:350px;display:flex;flex-direction:column;gap:14px}
.ages div{font-family:Fredoka,sans-serif;font-weight:600;font-size:30px;padding:14px 22px;border-radius:16px;background:#fff;box-shadow:0 8px 20px rgba(20,24,60,.1);display:flex;justify-content:space-between;align-items:center}
.ages span{font-family:Nunito,sans-serif;font-size:18px;font-weight:700;color:#6b7186}</style>
<div class="t"><h1>Adults-only jobs stay<br>with the grown-ups</h1><div class="sub">Set who can do each chore. Little ones only get jobs they can manage.</div></div>
<div class="w">${browser('chores-desktop.png', 500)}</div>
<div class="ages">
<div style="border-left:10px solid ${C.teal}">Anyone <span>Wipe the table</span></div>
<div style="border-left:10px solid ${C.cobalt}">8+ <span>Wash dishes</span></div>
<div style="border-left:10px solid ${C.gold}">13+ <span>Laundry</span></div>
<div style="border-left:10px solid ${C.tomato}">Adults only <span>Oven</span></div>
<div style="background:transparent;box-shadow:none;padding:0 4px;font-size:21px;font-family:Nunito,sans-serif;font-weight:700;color:#4a5164;display:block">Also 6+, 10+ and 16+</div></div>
${brand()}`,

  '06-phone': `
<style>body{background:linear-gradient(135deg,${C.cream} 0%,#ece8ff 100%)}
.t{position:absolute;left:60px;top:170px;width:440px}.t h1{font-size:64px}.t .sub{margin-top:18px}
.t ul{margin-top:26px;list-style:none;font-size:24px;font-weight:700;line-height:1.7}
.t li::before{content:"✓";color:${C.cobalt};font-weight:900;margin-right:12px}
.p1{position:absolute;left:560px;top:60px;width:290px;transform:rotate(-4deg)}
.p2{position:absolute;left:860px;top:110px;width:290px;transform:rotate(4deg)}</style>
<div class="t"><h1>Works on any phone or computer</h1><div class="sub">Just a file you open in your web browser.</div>
<ul><li>iPhone, Android, iPad</li><li>Windows, Mac, Chromebook</li><li>Light and dark mode</li></ul></div>
<div class="p1">${phone('week-phone-light.png')}</div>
<div class="p2">${phone('week-phone-dark.png')}</div>
${brand()}`,

  '07-family-setup': `
<style>.t{position:absolute;left:60px;top:56px;width:1080px}.t h1{font-size:64px}.t .sub{margin-top:12px}
.w{position:absolute;left:150px;right:150px;top:200px}
.n{position:absolute;width:64px;height:64px;border-radius:50%;background:${C.tomato};color:#fff;font-family:Fredoka,sans-serif;font-weight:600;font-size:34px;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px rgba(0,0,0,.2);z-index:3}</style>
<div class="t"><h1>Set up your family in a minute</h1><div class="sub">Add names and ages, choose your chores, and tap "Lock it in". Done.</div></div>
<div class="w">${browser('family-desktop.png', 540)}</div>
${brand()}`,

  '08-features': `
<style>.t{position:absolute;left:60px;top:56px;width:1080px;text-align:center}.t h1{font-size:62px}
.g{position:absolute;left:60px;right:60px;top:190px;display:grid;grid-template-columns:repeat(4,1fr);gap:22px}
.f{background:#fff;border-radius:22px;padding:26px 22px;box-shadow:0 10px 26px rgba(20,24,60,.08);height:280px;display:flex;flex-direction:column;gap:12px}
.i{width:72px;height:72px;border-radius:20px;background:var(--c);color:#fff;font-family:Fredoka,sans-serif;font-weight:600;font-size:30px;display:flex;align-items:center;justify-content:center}
.f h3{font-family:Fredoka,sans-serif;font-weight:600;font-size:27px;line-height:1.1}
.f p{font-size:19px;line-height:1.35;color:#4a5164;font-weight:600}</style>
<div class="t"><h1>Everything you need, nothing you don't</h1></div>
<div class="g">
<div class="f" style="--c:${C.cobalt}"><div class="i" style="font-size:44px">=</div><h3>Even split</h3><p>Chores shared out as evenly as possible.</p></div>
<div class="f" style="--c:${C.teal}"><div class="i">↻</div><h3>Rotation</h3><p>No repeats for 3 weeks (you choose 2–5).</p></div>
<div class="f" style="--c:${C.tomato}"><div class="i">18+</div><h3>Age limits</h3><p>From "Anyone" to "Adults only".</p></div>
<div class="f" style="--c:${C.purple}"><div class="i" style="font-size:24px">DWM</div><h3>Daily, weekly, monthly</h3><p>Monthly jobs come up in week one.</p></div>
<div class="f" style="--c:${C.gold}"><div class="i">✓</div><h3>Tick off</h3><p>Check chores off as they get done.</p></div>
<div class="f" style="--c:#3a86cf"><div class="i"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z" fill="#3a86cf"/></svg></div><h3>Print</h3><p>A one-page chart for the fridge.</p></div>
<div class="f" style="--c:#c2364b"><div class="i">✉</div><h3>Copy to chat</h3><p>Paste the list into a family text.</p></div>
<div class="f" style="--c:#6b7d1c"><div class="i">⇩</div><h3>Backup</h3><p>Save and restore with one tap.</p></div>
</div>
${brand()}`,

  '09-private': `
<style>body{background:linear-gradient(160deg,#1d2a7a 0%,${C.cobalt} 100%);color:#fff}
.t{position:absolute;left:60px;top:120px;width:560px}.t h1{font-size:76px}.t .sub{color:rgba(255,255,255,.9);margin-top:16px}
.l{position:absolute;left:60px;top:430px;display:flex;flex-direction:column;gap:18px}
.l div{font-size:30px;font-weight:800;display:flex;align-items:center;gap:16px}
.l b{width:44px;height:44px;border-radius:50%;background:#fff;color:${C.cobalt};display:flex;align-items:center;justify-content:center;font-size:26px}
.lock{position:absolute;right:120px;top:190px;width:380px;height:470px}</style>
<div class="t"><h1>Private by design</h1><div class="sub">Your family's information never leaves your device.</div></div>
<div class="l"><div><b>✓</b>No account or sign-up</div><div><b>✓</b>No subscription, no ads</div><div><b>✓</b>Works offline</div><div><b>✓</b>Built-in backup and restore</div></div>
<svg class="lock" viewBox="0 0 380 470"><path d="M90 200V140a100 100 0 0 1 200 0v60" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="38" stroke-linecap="round"/>
<rect x="30" y="190" width="320" height="260" rx="40" fill="#fff"/><rect x="118" y="255" width="144" height="190" rx="18" fill="${C.cobalt}" opacity=".12"/>
<rect x="135" y="232" width="110" height="154" rx="14" fill="#fff" stroke="${C.cobalt}" stroke-width="8"/><path d="M160 312l22 22 42-48" fill="none" stroke="${C.tomato}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg>
${brand(true)}`,

  '10-what-you-get': `
<style>.t{position:absolute;left:60px;top:56px;width:1080px;text-align:center}.t h1{font-size:64px}.t .sub{margin-top:10px}
.files{position:absolute;left:60px;right:60px;top:270px;display:flex;justify-content:center;gap:34px}
.file{width:240px;display:flex;flex-direction:column;align-items:center;gap:16px;text-align:center}
.doc{width:150px;height:190px;border-radius:14px;background:#fff;position:relative;box-shadow:0 14px 30px rgba(20,24,60,.14);border:2px solid #e3e5ee;display:flex;align-items:flex-end;justify-content:center;padding-bottom:22px}
.doc::before{content:"";position:absolute;right:-2px;top:-2px;width:46px;height:46px;background:linear-gradient(225deg,${C.cream} 50%,#e3e5ee 50%);border-bottom-left-radius:10px}
.doc span{font-family:Fredoka,sans-serif;font-weight:600;font-size:26px;color:#fff;background:var(--c);padding:4px 14px;border-radius:8px}
.file h3{font-family:Fredoka,sans-serif;font-weight:600;font-size:24px}.file p{font-size:18px;color:#4a5164;font-weight:600;line-height:1.3}
.ship{position:absolute;left:150px;right:150px;bottom:170px;background:${C.cobalt};color:#fff;border-radius:22px;padding:22px 30px;display:flex;justify-content:space-between;align-items:center;font-size:24px;font-weight:700}
.ship b{font-family:Fredoka,sans-serif;font-weight:600;font-size:32px}</style>
<div class="t"><h1>What you get</h1><div class="sub">One instant download (a ZIP file) with:</div></div>
<div class="files">
<div class="file" style="--c:${C.cobalt}"><div class="doc"><span>HTML</span></div><h3>ChoreDeal.html</h3><p>The app. Double-click to open.</p></div>
<div class="file" style="--c:${C.tomato}"><div class="doc"><span>PDF</span></div><h3>Quick Start guide</h3><p>A friendly 2-page guide</p></div>
<div class="file" style="--c:${C.teal}"><div class="doc"><span>TXT</span></div><h3>Read Me First</h3><p>Get going in one minute</p></div>
<div class="file" style="--c:${C.purple}"><div class="doc"><span>TXT</span></div><h3>License</h3><p>For personal, household use</p></div>
</div>
<div class="ship"><b>Digital download. Nothing ships.</b><span>Needs any web browser</span></div>
${brand()}`
};

// ------------------------------------------------------------ Gumroad cover and thumbnail
// Gumroad asks for a cover of at least 1280 x 720; these render at 2x (2560 x 1440 and 1200 x 1200).
const gumDir = path.join(root, 'marketing', 'gumroad');
const chips = (...t) => `<div class="chips">${t.map(x => `<span>${x}</span>`).join('')}</div>`;
const gumroad = {
  'gumroad-cover': { w: 1280, h: 720, body: `
<style>html,body{width:1280px;height:720px}
body{background:linear-gradient(150deg,${C.cobalt} 0%,#2238a8 100%);color:#fff}
.t{position:absolute;left:64px;top:96px;width:470px}
.logo{display:flex;align-items:center;gap:14px;font-family:Fredoka,sans-serif;font-weight:600;font-size:22px;opacity:.9;margin-bottom:18px}
.logo svg{width:44px;height:50px}
.t h1{font-size:92px;line-height:.98}
.t .sub{color:rgba(255,255,255,.92);margin-top:18px;font-size:30px}
.chips{display:grid;grid-template-columns:repeat(2,max-content);gap:12px;margin-top:30px}
.chips span{font-weight:800;font-size:20px;padding:9px 18px;text-align:center;border-radius:999px;background:rgba(255,255,255,.15);border:2px solid rgba(255,255,255,.45)}
.by{position:absolute;left:64px;bottom:40px;font-weight:700;font-size:20px;color:rgba(255,255,255,.8)}
.lap{position:absolute;left:560px;top:110px;width:780px}
.ph{position:absolute;left:1000px;top:250px;width:230px}</style>
<div class="t"><div class="logo">${logo}Digital download</div><h1>Chore Deal</h1>
<div class="sub">Fair, rotating chores<br>for the whole family</div>
${chips('Even split', 'Rotation', 'Age limits', 'Printable chart')}</div>
<div class="lap">${browser('week-desktop.png', 520)}</div>
<div class="ph">${phone('week-phone-light.png')}</div>
<div class="by">from The Victorian Curator</div>` },

  'gumroad-thumbnail': { w: 600, h: 600, body: `
<style>html,body{width:600px;height:600px}
body{background:linear-gradient(160deg,${C.cobalt} 0%,#2238a8 100%);color:#fff;text-align:center}
.t{position:absolute;left:0;right:0;top:42px}
.t h1{font-size:76px}
.t .sub{color:rgba(255,255,255,.92);margin-top:8px;font-size:25px}
.ph{position:absolute;left:50%;top:205px;width:250px;margin-left:-125px}
.k{position:absolute;top:290px;width:96px;height:132px;border-radius:12px;background:#fff;box-shadow:0 12px 26px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center}
.k svg{width:52px;height:52px}</style>
<div class="t"><h1>Chore Deal</h1><div class="sub">Fair, rotating family chores</div></div>
<div class="k" style="left:56px;transform:rotate(-12deg)"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="${C.tomato}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
<div class="k" style="right:56px;transform:rotate(12deg)"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="${C.teal}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
<div class="ph">${phone('week-phone-light.png')}</div>` },
};

async function render(page, body, out) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Nunito:wght@600;700;800&display=swap" rel="stylesheet">
<style>${baseCss}</style></head><body>${body}</body></html>`;
  const file = path.join(srcDir, 'slide.html');
  fs.writeFileSync(file, html);
  await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out });
  fs.unlinkSync(file);
  console.log('  ' + path.relative(root, out));
}

// ------------------------------------------------------------ Pinterest pin
// Pinterest's standard pin is 1000 x 1500 (2:3); this renders at 2x (2000 x 3000).
const pinDir = path.join(root, 'marketing', 'pinterest');
const pinterest = {
  'pinterest-pin': { w: 1000, h: 1500, body: `
<style>html,body{width:1000px;height:1500px}
body{background:linear-gradient(180deg,${C.cream} 0%,#eef0fb 100%)}
.t{position:absolute;left:70px;right:70px;top:72px;text-align:center}
.kick{display:inline-flex;align-items:center;gap:12px;font-family:Fredoka,sans-serif;font-weight:600;font-size:28px;color:${C.tomato};letter-spacing:2px;text-transform:uppercase}
.kick svg{width:36px;height:40px}
.t h1{font-size:92px;color:${C.cobalt};margin-top:18px;line-height:1.02}
.t .sub{font-size:32px;margin-top:20px}
.paper{position:absolute;left:70px;top:620px;width:430px;background:#fff;padding:22px 20px;transform:rotate(-5deg);box-shadow:0 22px 50px rgba(0,0,0,.2),0 2px 4px rgba(0,0,0,.08);overflow:hidden}
.paper img{width:100%;display:block}
.mag{position:absolute;left:250px;top:590px;width:56px;height:56px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff8a70,${C.tomato} 60%,#a92f18);box-shadow:0 8px 16px rgba(0,0,0,.3);transform:rotate(-5deg)}
.ph{position:absolute;left:480px;top:500px;width:400px;transform:rotate(3deg)}
.band{position:absolute;left:0;right:0;bottom:0;height:290px;background:${C.cobalt};color:#fff;text-align:center;padding-top:48px;z-index:2}
.band .f{display:flex;justify-content:center;gap:34px;font-size:32px;font-weight:800}
.band .f span::before{content:"✓";margin-right:10px;color:#ffd166}
.band .d{font-family:Fredoka,sans-serif;font-weight:600;font-size:44px;margin-top:34px}
.band .by{font-size:24px;font-weight:700;opacity:.85;margin-top:14px}</style>
<div class="t"><div class="kick">${logo}Family chore chart</div>
<h1>Fair, rotating chores for the whole family</h1>
<div class="sub">Deals out the chores evenly, by age.<br>Print a chart for the fridge.</div></div>
<div class="paper"><img src="print.png"></div><div class="mag"></div>
<div class="ph">${phone('week-phone-light.png')}</div>
<div class="band"><div class="f"><span>Even split</span><span>Rotates weekly</span><span>Age limits</span></div>
<div class="d">Chore Deal · Instant download</div>
<div class="by">The Victorian Curator · Works on any phone or computer</div></div>` },
};

(async () => {
  const only = process.argv[2]; // "etsy", "gumroad" or "pinterest" makes just that set
  const browserApp = await chromium.launch();
  console.log('Taking app screenshots...');
  await captureApp(browserApp);

  if (!only || only === 'etsy') {
    const page = await browserApp.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2.25 });
    for (const [name, body] of Object.entries(slides)) await render(page, body, path.join(outDir, name + '.png'));
    await page.close();
  }
  for (const [set, dir, items] of [['gumroad', gumDir, gumroad], ['pinterest', pinDir, pinterest]]) {
    if (only && only !== set) continue;
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, g] of Object.entries(items)) {
      const page = await browserApp.newPage({ viewport: { width: g.w, height: g.h }, deviceScaleFactor: 2 });
      await render(page, g.body, path.join(dir, name + '.png'));
      await page.close();
    }
  }
  await browserApp.close();
  console.log('Done.');
})();
