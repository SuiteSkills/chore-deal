// Makes the short Etsy listing video: marketing/listing-video/chore-deal-etsy.mp4
// (1440 x 1080, 4:3 like the listing images, 30 fps, about 14 seconds, H.264, no sound).
// Run from the project folder:  node scripts\make-listing-video.js   (needs: npm install playwright)
//
// How it works: the app runs in headless Chromium with a fake cursor and captions laid over it.
// Every frame is a screenshot, with the app's own animations paused and stepped to the exact
// moment, so the video is smooth and repeatable. Chromium's built-in WebCodecs encoder turns the
// frames into H.264, and the small MP4 writer at the bottom of this file packs them into a file.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const appUrl = 'file:///' + path.join(root, 'app', 'ChoreDeal.html').replace(/\\/g, '/');
const outDir = path.join(root, 'marketing', 'listing-video');
const outFile = path.join(outDir, 'chore-deal-etsy.mp4');
const FPS = 30, VW = 1200, VH = 900, SCALE = 1.2; // 1200 x 900 CSS px at 1.2 = 1440 x 1080
const W = VW * SCALE, H = VH * SCALE;
const previewDir = process.argv[2] ? path.resolve(process.argv[2]) : null; // optional: save sample frames here

// ------------------------------------------------------------ overlay (cursor, captions, end card)
const OVERLAY = `
#vo{position:fixed;inset:0;pointer-events:none;z-index:99999;font-family:Fredoka,"Segoe UI",system-ui,sans-serif}
#vo .cap{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);background:#2f4bd8;color:#fff;font-size:34px;font-weight:600;
  padding:14px 34px;border-radius:999px;box-shadow:0 10px 30px rgba(20,30,90,.35);white-space:nowrap;border:3px solid #fff}
#vo .ptr{position:absolute;left:0;top:0;width:34px;height:34px;filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))}
#vo .rip{position:absolute;width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;border:5px solid #e0472b;background:rgba(224,71,43,.18)}
#vo .end{position:absolute;inset:0;background:#2f4bd8;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
#vo .end .card{width:120px;height:160px;border-radius:16px;background:#fff;box-shadow:0 14px 34px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;margin-bottom:30px;transform:rotate(-6deg)}
#vo .end h1{font-size:110px;font-weight:600;margin:0;line-height:1}
#vo .end p{font-family:Nunito,"Segoe UI",system-ui,sans-serif;font-size:36px;margin:18px 0 34px;opacity:.95}
#vo .end .chips{display:flex;gap:16px}
#vo .end .chips span{background:rgba(255,255,255,.16);border:2px solid rgba(255,255,255,.5);border-radius:999px;padding:10px 24px;font-size:28px}
#vo .end .by{margin-top:44px;font-family:Nunito,"Segoe UI",system-ui,sans-serif;font-size:26px;opacity:.85}
`;
const OVERLAY_HTML = `
<div class="cap"></div>
<div class="rip"></div>
<svg class="ptr" viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15.5 L12.2 22 L15.4 20.5 L12.3 14 L19 14 Z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>
<div class="end">
  <div class="card"><svg width="70" height="70" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#12968a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
  <h1>Chore Deal</h1>
  <p>Fair, rotating chores for the whole family</p>
  <div class="chips"><span>Instant download</span><span>No subscription</span><span>Phone or computer</span></div>
  <div class="by">from The Victorian Curator</div>
</div>`;

// ------------------------------------------------------------ recording
async function record(page, encode) {
  // Overlay state, applied to the page before every frame.
  const st = { cap: '', capOp: 0, x: 1000, y: 760, ptrOp: 0, rip: null, endOp: 0 };
  let frame = 0, tapAt = -99, tapX = 0, tapY = 0, animAt = 0, last = null;

  async function shoot() {
    const ripT = (frame - tapAt) / 12;
    await page.evaluate(([s, ripT, tx, ty, t]) => {
      const vo = document.getElementById('vo');
      const cap = vo.querySelector('.cap'), ptr = vo.querySelector('.ptr'), rip = vo.querySelector('.rip'), end = vo.querySelector('.end');
      cap.textContent = s.cap; cap.style.opacity = s.capOp; cap.style.display = s.cap ? '' : 'none';
      ptr.style.opacity = s.ptrOp; ptr.style.transform = `translate(${s.x - 5}px, ${s.y - 3}px)`;
      if (ripT >= 0 && ripT <= 1) {
        rip.style.display = ''; rip.style.left = tx + 'px'; rip.style.top = ty + 'px';
        rip.style.transform = `scale(${0.35 + ripT * 0.9})`; rip.style.opacity = 1 - ripT;
      } else rip.style.display = 'none';
      end.style.opacity = s.endOp; end.style.display = s.endOp > 0 ? '' : 'none';
      (window.__anims || []).forEach(a => { a.currentTime = t; });
    }, [st, ripT, tapX, tapY, (frame - animAt) * 1000 / FPS]);
    const png = await page.screenshot({ type: 'png' });
    const same = last && png.equals(last);
    await encode(same ? null : png, frame);
    if (!same) last = png;
    if (previewDir && frame % 15 === 0) fs.writeFileSync(path.join(previewDir, `f${String(frame).padStart(4, '0')}.png`), png);
    frame++;
  }
  const hold = async n => { for (let i = 0; i < n; i++) await shoot(); };
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const centre = sel => page.evaluate(sel => {
    const r = (typeof sel === 'string' ? document.querySelector(sel) : null).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel);
  async function moveTo(sel, n) {
    const to = typeof sel === 'string' ? await centre(sel) : sel, fx = st.x, fy = st.y;
    for (let i = 1; i <= n; i++) { const e = ease(i / n); st.x = fx + (to.x - fx) * e; st.y = fy + (to.y - fy) * e; await shoot(); }
  }
  // Click the element under the cursor, then pause any animation the click started so each
  // frame can step it to the right time.
  async function tap(sel) {
    tapAt = frame; tapX = st.x; tapY = st.y;
    await page.evaluate(sel => {
      document.querySelector(sel).click();
      window.__anims = document.getAnimations().filter(a => a.playState === 'running');
      window.__anims.forEach(a => a.pause());
    }, sel);
    animAt = frame;
  }
  async function caption(text) { // quick cross-fade between captions
    for (let i = 1; i <= 5 && st.cap; i++) { st.capOp = 1 - i / 5; await shoot(); }
    st.cap = text;
    for (let i = 1; i <= 5; i++) { st.capOp = i / 5; await shoot(); }
  }

  // Scene 1: deal the week
  st.cap = "Deal the week's chores in one tap"; st.capOp = 1; st.ptrOp = 1;
  await hold(12);
  await moveTo('[data-act=reshuffle]', 20);
  await tap('[data-act=reshuffle]');
  await hold(52);
  // Scene 2: lock it in
  await caption('Lock it in for the week');
  await moveTo('[data-act=lock]', 16);
  await tap('[data-act=lock]');
  await hold(12);
  await moveTo({ x: st.x - 80, y: st.y + 90 }, 12); // move off the button that replaces "Lock it in"
  await hold(10);
  // Scene 3: tick chores off (Ava's first card, then Leo's first card)
  await caption("Tick chores off as they're done");
  const box = (hand, card) => `.hands > .hand:nth-child(${hand}) .card:nth-child(${card}) .box`;
  await moveTo(box(3, 1), 16); await tap(box(3, 1)); await hold(10);
  await moveTo(box(4, 1), 14); await tap(box(4, 1)); await hold(26);
  // Scene 4: rotation history
  await caption('Rotates chores so nobody gets stuck');
  for (let i = 1; i <= 6; i++) { st.ptrOp = 1 - i / 6; await shoot(); }
  await page.evaluate(() => { location.hash = '#rotation'; });
  await page.waitForSelector('.tab[data-tab=rotation][aria-current=page]');
  await page.evaluate(() => document.fonts.ready);
  await hold(66);
  // Scene 5: end card
  for (let i = 1; i <= 12; i++) { st.endOp = ease(i / 12); await shoot(); }
  st.cap = '';
  await hold(66);
  return frame;
}

// ------------------------------------------------------------ encoding (WebCodecs H.264 in Chromium)
async function makeEncoder(browser) {
  const blank = path.join(os.tmpdir(), 'chore-deal-encoder.html');
  fs.writeFileSync(blank, '<!doctype html><title>encoder</title>');
  const page = await (await browser.newContext()).newPage();
  await page.goto('file:///' + blank.replace(/\\/g, '/')); // a file page is a secure context, which WebCodecs needs
  const codec = await page.evaluate(async ([w, h, fps]) => {
    let config = null;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
      const c = { codec, width: w, height: h, bitrate: 8_000_000, framerate: fps, avc: { format: 'avc' } };
      if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; }
    }
    if (!config) throw new Error('This Chromium has no H.264 encoder');
    const E = window.__enc = { chunks: [], desc: null, err: null, bmp: null };
    E.enc = new VideoEncoder({
      output: (chunk, meta) => {
        const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b);
        E.chunks.push({ ts: chunk.timestamp, key: chunk.type === 'key', data: b });
        const d = meta && meta.decoderConfig && meta.decoderConfig.description;
        if (d && !E.desc) E.desc = new Uint8Array(d instanceof ArrayBuffer ? d.slice(0) : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
      },
      error: e => { E.err = String(e); },
    });
    E.enc.configure(config);
    return config.codec;
  }, [W, H, FPS]);

  async function encode(png, i) {
    await page.evaluate(async ([b64, i, fps]) => {
      const E = window.__enc;
      if (E.err) throw new Error(E.err);
      if (b64) { if (E.bmp) E.bmp.close(); E.bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()); }
      const f = new VideoFrame(E.bmp, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      E.enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
      while (E.enc.encodeQueueSize > 4) await new Promise(r => E.enc.addEventListener('dequeue', r, { once: true }));
    }, [png ? png.toString('base64') : null, i, FPS]);
  }
  async function finish() {
    const r = await page.evaluate(async () => {
      const E = window.__enc; await E.enc.flush(); if (E.err) throw new Error(E.err);
      const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
      return { desc: b64(E.desc), chunks: E.chunks.map(c => ({ ts: c.ts, key: c.key, data: b64(c.data) })) };
    });
    const samples = r.chunks.map(c => ({ ts: c.ts, key: c.key, data: Buffer.from(c.data, 'base64') }));
    samples.forEach((s, i) => { if (i && s.ts <= samples[i - 1].ts) throw new Error('Encoder reordered frames (B-frames); the MP4 writer does not handle that'); });
    return { desc: Buffer.from(r.desc, 'base64'), samples };
  }
  return { codec, encode, finish };
}

// ------------------------------------------------------------ minimal MP4 writer (one H.264 track)
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16BE(n & 0xffff); return b; };
const box = (type, ...parts) => { const body = Buffer.concat(parts.map(p => Buffer.isBuffer(p) ? p : Buffer.from(p, 'latin1'))); return Buffer.concat([u32(8 + body.length), Buffer.from(type, 'latin1'), body]); };
const full = (type, v, flags, ...parts) => box(type, Buffer.from([v, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255]), ...parts);
const MATRIX = Buffer.concat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));
function mp4({ w, h, fps, desc, samples }) {
  const n = samples.length, ts = fps * 1000, delta = 1000, durMs = Math.round(n * 1000 / fps);
  const keys = samples.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
  const moov = off => {
    const avc1 = box('avc1', Buffer.alloc(6), u16(1), u16(0), u16(0), Buffer.alloc(12), u16(w), u16(h), u32(0x480000), u32(0x480000),
      u32(0), u16(1), Buffer.alloc(32), u16(0x18), u16(0xffff), box('avcC', desc));
    const stbl = box('stbl', full('stsd', 0, 0, u32(1), avc1),
      full('stts', 0, 0, u32(1), u32(n), u32(delta)),
      full('stss', 0, 0, u32(keys.length), ...keys.map(u32)),
      full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
      full('stsz', 0, 0, u32(0), u32(n), ...samples.map(s => u32(s.data.length))),
      full('stco', 0, 0, u32(1), u32(off)));
    const minf = box('minf', full('vmhd', 0, 1, Buffer.alloc(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl);
    const mdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(n * delta), u16(0x55c4), u16(0)),
      full('hdlr', 0, 0, u32(0), 'vide', Buffer.alloc(12), 'VideoHandler\0'), minf);
    const tkhd = full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), Buffer.alloc(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(w * 65536), u32(h * 65536));
    const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), Buffer.alloc(10), MATRIX, Buffer.alloc(24), u32(2));
    return box('moov', mvhd, box('trak', tkhd, mdia));
  };
  const ftyp = box('ftyp', 'isom', u32(512), 'isom', 'iso2', 'avc1', 'mp41');
  const head = ftyp.length + moov(0).length; // moov comes first so the video can start playing before it has fully loaded
  const data = Buffer.concat(samples.map(s => s.data));
  return Buffer.concat([ftyp, moov(head + 8), u32(8 + data.length), Buffer.from('mdat'), data]);
}

// ------------------------------------------------------------ main
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  if (previewDir) fs.mkdirSync(previewDir, { recursive: true });
  const browser = await chromium.launch();
  const enc = await makeEncoder(browser);

  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: SCALE });
  // Seeded random numbers, so every run deals the same cards.
  await ctx.addInitScript(() => {
    let a = 20261205;
    window.__rng = v => (v === undefined ? a : (a = v)); // read or set the generator's state
    Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  });
  const page = await ctx.newPage();
  await page.goto(appUrl);
  // Sample family with 6 weeks of history, and this week not dealt yet (so it opens on a draft).
  await page.evaluate(() => {
    const E = ChoreEngine, d = E.sampleData();
    d.sample = false;
    d.settings.gap = 2; // a 2-week gap suits a family with one young child (fewer "Had this recently" notes)
    const due = E.dueWeekStart(E.ymd(new Date()), d.settings.day);
    for (let i = 6; i >= 1; i--) {
      const start = E.addDays(due, -7 * i);
      const r = E.deal({ members: d.members, chores: d.chores, weeks: d.weeks, settings: d.settings, start });
      r.items.forEach(it => { it.done = true; });
      d.weeks.push({ start, items: r.items });
    }
    localStorage.setItem('choreDeal.data', JSON.stringify(d));
    location.hash = '#week';
  });
  await page.reload();
  await page.evaluate(([css, html]) => {
    const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    const d = document.createElement('div'); d.id = 'vo'; d.innerHTML = html; document.body.appendChild(d);
    return document.fonts.ready;
  }, [OVERLAY, OVERLAY_HTML]);
  // Find a deal with the fewest "Had this recently" notes for the on-screen Reshuffle: try deals
  // out of sight, then rewind the random numbers so the visible tap deals the best one again.
  let best = null;
  for (let i = 0; i < 40; i++) {
    const r = await page.evaluate(() => { const s = window.__rng(); document.querySelector('[data-act=reshuffle]').click(); return { s, reps: document.querySelectorAll('.rep').length }; });
    if (!best || r.reps < best.reps) best = r;
    if (best.reps === 0) break;
  }
  // Show a different deal first, so the on-screen tap visibly changes the cards.
  await page.evaluate(s => { document.querySelector('[data-act=reshuffle]').click(); window.__rng(s); }, best.s);
  console.log('Best deal found has', best.reps, 'repeat note(s)');
  await page.waitForTimeout(1500); // let the opening deal animation finish

  const frames = await record(page, enc.encode);
  const { desc, samples } = await enc.finish();
  await browser.close();
  if (samples.length !== frames) throw new Error(`Encoded ${samples.length} of ${frames} frames`);
  const file = mp4({ w: W, h: H, fps: FPS, desc, samples });
  fs.writeFileSync(outFile, file);
  console.log(`Wrote ${path.relative(root, outFile)}: ${W} x ${H}, ${(frames / FPS).toFixed(1)} s, ${enc.codec}, ${(file.length / 1048576).toFixed(1)} MB`);
})().catch(e => { console.error(e); process.exit(1); });
