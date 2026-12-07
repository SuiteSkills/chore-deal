// Chore Deal: tests for the dealing engine.
// Run from the project folder:  node tests\test-deal.js
// Loads the "DEAL ENGINE" block straight out of app/ChoreDeal.html, so it tests the real code.
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'ChoreDeal.html'), 'utf8');
const m = /DEAL ENGINE: START[\s\S]*?\*\/([\s\S]*?)\/\* =+\s+DEAL ENGINE: END/.exec(html);
if (!m) { console.error('Could not find the DEAL ENGINE block in ChoreDeal.html'); process.exit(1); }
const E = new Function(m[1] + '\nreturn ChoreEngine;')();

// Seeded random numbers so runs are repeatable.
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; }
}

function activeSpread(members, chores, start, items) {
  const jobs = E.buildJobs(chores, start);
  const active = members.filter(mm => jobs.some(j => mm.age >= j.minAge));
  const counts = active.map(mm => items.filter(it => it.memberId === mm.id).length);
  return counts.length ? Math.max(...counts) - Math.min(...counts) : 0;
}

// Deal `n` weeks in a row, locking each one into history.
function run(data, firstStart, n, seed, opts) {
  const rng = mulberry32(seed);
  const weeks = data.weeks.slice();
  const out = [];
  let start = firstStart;
  for (let i = 0; i < n; i++) {
    const r = E.deal({ members: data.members, chores: data.chores, weeks, settings: data.settings, start, rng });
    weeks.push({ start, items: r.items });
    out.push(r);
    start = E.addDays(start, 7);
    if (opts && opts.onWeek) opts.onWeek(r, i);
  }
  return { results: out, weeks };
}

// ---------------------------------------------------------------- 12 weeks of the sample family
console.log('\n=== Sample family: 12 weeks in a row (deal day Friday) ===');
const sample = E.sampleData();
const first = E.dueWeekStart('2026-12-06', sample.settings.day);
let totalRepeats = 0;
const totals = {};
const { results } = run(sample, first, 12, 42, {
  onWeek(r) {
    const end = E.addDays(r.start, 6);
    const monthly = r.items.filter(it => it.freq === 'monthly').length;
    console.log(`\nWeek of ${r.start} to ${end}   (${r.items.length} jobs, ${monthly} monthly, repeats: ${r.repeats}, score: ${r.score})`);
    sample.members.forEach(mm => {
      const mine = r.items.filter(it => it.memberId === mm.id);
      totals[mm.name] = (totals[mm.name] || 0) + mine.length;
      console.log(`  ${mm.name.padEnd(4)} (${mine.length}): ` + mine.map(it => it.name + (it.repeat ? ' [repeat]' : '')).join(', '));
    });
    const un = r.items.filter(it => !it.memberId);
    if (un.length) console.log('  Unassigned: ' + un.map(it => it.name).join(', '));
    totalRepeats += r.repeats;
  }
});
console.log('\nTotals over 12 weeks: ' + Object.entries(totals).map(([k, v]) => `${k} ${v}`).join(', '));
console.log('Total repeats within the 3-week gap: ' + totalRepeats + '\n');

console.log('=== Checks ===');
check('sample: first due week for Sun 2026-12-06 starts Sat 2026-12-05', () => assert.strictEqual(first, '2026-12-05'));
check('sample: every week is as even as possible (spread <= 1)', () => {
  results.forEach(r => assert.ok(activeSpread(sample.members, sample.chores, r.start, r.items) <= 1, r.start + ' is uneven'));
});
check('sample: nothing unassigned', () => results.forEach(r => assert.strictEqual(r.unassigned, 0)));
check('sample: age limits respected', () => {
  const age = Object.fromEntries(sample.members.map(mm => [mm.id, mm.age]));
  const min = Object.fromEntries(sample.chores.map(c => [c.id, c.minAge]));
  results.forEach(r => r.items.forEach(it => assert.ok(age[it.memberId] >= min[it.choreId], it.name + ' given to someone too young')));
});
check('sample: monthly chores only in the first week of a month', () => {
  results.forEach(r => {
    const hasMonthly = r.items.some(it => it.freq === 'monthly');
    assert.strictEqual(hasMonthly, E.parseYmd(r.start).getDate() <= 7, r.start);
  });
});
check('sample: "Clean bathroom" qty 2 becomes #1 and #2', () => {
  const names = results[0].items.map(it => it.name);
  assert.ok(names.includes('Clean bathroom #1') && names.includes('Clean bathroom #2'));
});
check('sample: items come out in chore-list order', () => {
  const order = Object.fromEntries(sample.chores.map((c, i) => [c.id, i]));
  results.forEach(r => r.items.forEach((it, i) => { if (i) assert.ok(order[r.items[i - 1].choreId] <= order[it.choreId]); }));
});
check('sample: rotation works (far fewer repeats than dealing without history)', () => {
  // Baseline: deal each week ignoring history, then count how many jobs repeat within the gap.
  const rng = mulberry32(42), hist = [];
  let base = 0, start = first;
  for (let i = 0; i < 12; i++) {
    const r = E.deal({ members: sample.members, chores: sample.chores, weeks: [], settings: sample.settings, start, rng });
    const h = E.lastDone(hist, start);
    base += r.items.filter(it => it.memberId && h[it.memberId + '|' + it.choreId] < sample.settings.gap).length;
    hist.push({ start, items: r.items }); start = E.addDays(start, 7);
  }
  console.log(`       repeats with rotation: ${totalRepeats}, without: ${base}`);
  assert.ok(totalRepeats * 2 < base, `${totalRepeats} vs ${base}`);
});
check('rotation is perfect when there are plenty of people (6 adults, 4 chores)', () => {
  const d = { settings: { day: 5, gap: 3 }, chores: sample.chores.slice(2, 6).map(c => ({ ...c, qty: 1 })), weeks: [],
    members: [1, 2, 3, 4, 5, 6].map(i => ({ id: 'p' + i, name: 'P' + i, age: 30, c: i % 8 })) };
  const { results: rs } = run(d, '2026-12-12', 12, 9);
  assert.strictEqual(rs.reduce((a, r) => a + r.repeats, 0), 0);
});

// ---------------------------------------------------------------- edge cases
check('1-person family: everything goes to them, no crash', () => {
  const d = { settings: { day: 5, gap: 3 }, members: [{ id: 'a', name: 'Solo', age: 30, c: 0 }], chores: sample.chores, weeks: [] };
  const { results: rs } = run(d, '2026-12-05', 4, 1);
  rs.forEach(r => r.items.forEach(it => assert.strictEqual(it.memberId, 'a')));
  assert.ok(rs[1].items.every(it => it.repeat), 'week 2 jobs should be marked as repeats');
});
check('adults-only household (2 adults): even split, nothing unassigned', () => {
  const d = { settings: { day: 5, gap: 3 }, members: [{ id: 'a', name: 'Al', age: 35, c: 0 }, { id: 'b', name: 'Bo', age: 33, c: 1 }], chores: sample.chores, weeks: [] };
  const { results: rs } = run(d, '2026-12-05', 8, 2);
  rs.forEach(r => { assert.strictEqual(r.unassigned, 0); assert.ok(activeSpread(d.members, d.chores, r.start, r.items) <= 1); });
});
check('chore nobody is old enough for goes to Unassigned, rest still even', () => {
  const d = { settings: { day: 5, gap: 3 }, members: [{ id: 'k1', name: 'Kid', age: 9, c: 0 }, { id: 'k2', name: 'Tot', age: 6, c: 1 }],
    chores: [{ id: 'x', name: 'Adults job', freq: 'weekly', qty: 1, minAge: 18 }, { id: 'y', name: 'Toys', freq: 'weekly', qty: 2, minAge: 0 }], weeks: [] };
  const r = E.deal({ ...d, start: '2026-12-05', rng: mulberry32(3) });
  assert.strictEqual(r.unassigned, 1);
  assert.strictEqual(r.items.find(it => it.choreId === 'x').memberId, null);
  assert.ok(activeSpread(d.members, d.chores, r.start, r.items) <= 1);
});
check('no members or no chores: no crash', () => {
  assert.strictEqual(E.deal({ members: [], chores: sample.chores, weeks: [], settings: {}, start: '2026-12-05' }).unassigned, 14 + 4 - 4);
  assert.strictEqual(E.deal({ members: sample.members, chores: [], weeks: [], settings: {}, start: '2026-12-05' }).items.length, 0);
});
check('month boundary: Sat Jan 30 2027 has no monthly chores, Sat Feb 6 does', () => {
  assert.ok(!E.buildJobs(sample.chores, '2027-01-30').some(j => j.freq === 'monthly'));
  assert.strictEqual(E.buildJobs(sample.chores, '2027-02-06').filter(j => j.freq === 'monthly').length, 4);
  assert.strictEqual(E.addDays('2027-01-30', 6), '2027-02-05');
  assert.strictEqual(E.addDays('2026-12-26', 7), '2027-01-02');
});
check('deal day changed mid-history (Friday to Tuesday): still even, history still read', () => {
  const d = JSON.parse(JSON.stringify(sample));
  const { weeks } = run(d, '2026-12-05', 4, 5);                  // Sat-start weeks up to Jan 2
  d.weeks = weeks; d.settings.day = 2;                            // now Tuesday: weeks run Wed to Tue
  const start = E.dueWeekStart('2027-01-03', 2);                  // Sun Jan 3 -> current week began Wed Dec 30
  assert.strictEqual(start, '2026-12-30');
  const h = E.lastDone(d.weeks, start);
  assert.ok(Object.values(h).every(v => v >= 1), 'weeksAgo must be at least 1');
  const { results: rs } = run(d, start, 6, 6);
  rs.forEach(r => assert.ok(activeSpread(d.members, d.chores, r.start, r.items) <= 1, r.start));
});
check('due week: deal day gives tomorrow, other days give the current week', () => {
  // Fri Dec 4 2026 is a deal day (Friday)
  assert.strictEqual(E.dueWeekStart('2026-12-04', 5), '2026-12-05');
  assert.strictEqual(E.dueWeekStart('2026-12-05', 5), '2026-12-05');
  assert.strictEqual(E.dueWeekStart('2026-12-10', 5), '2026-12-05');
  assert.strictEqual(E.dueWeekStart('2026-12-11', 5), '2026-12-12');
  assert.strictEqual(E.dueWeekStart('2026-12-06', 0), '2026-12-07'); // Sunday deal day -> Monday
  assert.strictEqual(E.dueWeekStart('2026-12-12', 6), '2026-12-13'); // Saturday deal day -> Sunday
});
check('dates across daylight-saving changes stay on whole days', () => {
  assert.strictEqual(E.addDays('2027-03-13', 1), '2027-03-14');
  assert.strictEqual(E.addDays('2027-11-06', 7), '2027-11-13');
  assert.strictEqual(E.daysBetween('2027-03-06', '2027-03-20'), 14);
  assert.strictEqual(E.parseYmd('2027-02-30'), null);
});
check('normalize: rejects junk, keeps a valid backup, caps history at 52 weeks', () => {
  assert.strictEqual(E.normalize(null), null);
  assert.strictEqual(E.normalize({ hello: 1 }), null);
  assert.strictEqual(E.normalize([1, 2]), null);
  const big = JSON.parse(JSON.stringify(sample));
  for (let i = 0; i < 60; i++) big.weeks.push({ start: E.addDays('2026-01-03', i * 7), items: [] });
  const n = E.normalize(big);
  assert.strictEqual(n.members.length, 4); assert.strictEqual(n.chores.length, 13); assert.strictEqual(n.weeks.length, 52);
  const odd = E.normalize({ members: [{ name: '<b>x</b>', age: 'abc' }], chores: [{ name: 'Y', freq: 'yearly', qty: 99, minAge: 11 }] });
  assert.strictEqual(odd.chores[0].qty, 20); assert.strictEqual(odd.chores[0].freq, 'weekly'); assert.strictEqual(odd.chores[0].minAge, 10);
});

console.log(`\n${passed} checks passed` + (process.exitCode ? ', some FAILED' : ', all good.'));
