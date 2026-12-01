// Version 10.3: two phases on the Deals board, the Operations report covers Handed to Operations + Estimate sent + Follow-up,
// grouped by status, Operations check-in flags, quiet heat, status colors, no "Ops" wording anywhere in the UI.
const { chromium, devices } = require('playwright');
const U = 'file://' + __dirname + '/out/today.html#';   // clock fixed at 2026-11-15
let pass = 0, fail = 0;
const ok = (c, l, x) => { if (c) { pass++; console.log('PASS', l); } else { fail++; console.log('FAIL', l, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__CLIP__ = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__CLIP__ = t; } }, configurable: true }); });

  // 1. Board: phase labels, colored column edges
  await p.goto(U + 'deals'); await p.waitForTimeout(600);
  const grp = await p.$$eval('.board .bgrp b', e => e.map(x => x.textContent));
  ok(grp.join('|') === 'Your stages|Operations', 'board shows Your stages and Operations bands', grp);
  const band = await p.$eval('.board .bgrp.g-ops', e => { const r = e.getBoundingClientRect(), c = [...document.querySelectorAll('.board .col')].map(x => x.getBoundingClientRect()); return { l:Math.round(r.left), r:Math.round(r.right), c3:Math.round(c[3].left), c5:Math.round(c[5].right) }; });
  ok(Math.abs(band.l - band.c3) <= 2 && Math.abs(band.r - band.c5) <= 2, 'Operations band spans the last three columns', band);
  const tops = await p.$$eval('.board .col', e => e.map(x => getComputedStyle(x).borderTopColor));
  ok(tops[0] === 'rgb(77, 184, 255)' && tops[3] === 'rgb(179, 157, 255)' && tops[4] === 'rgb(63, 208, 201)' && tops[5] === 'rgb(143, 214, 148)', 'columns carry blue / violet / teal / green edges', tops);
  ok(/Operations report · \d+/.test(await p.textContent('[data-a="ops-open"]')), 'Deals button reads Operations report');

  // 2. Health labels: an old estimate is an Operations follow-up, and lands in Needs attention
  const mac = await p.$eval('.dcard[data-deal="deal-mw13r9raf25t"] .nx', e => e.textContent);
  ok(/^Operations follow-up due · 12 days$/.test(mac), 'estimate older than 7 days: Operations follow-up due', mac);
  ok(await p.$eval('.dcard[data-deal="deal-mw13r9raf25t"]', e => e.classList.contains('warn')), 'late Operations deal is flagged');

  // 3. Report: all three Operations stages, grouped, in order
  await p.click('.dcard[data-deal="deal-city-of-shawneetown"]'); await p.selectOption('.dsheet select[data-df="stage"]', 'handoff'); await p.waitForTimeout(300);
  ok(await p.isVisible('.dsheet select[data-df="opsOwner"]'), 'handoff asks for the Operations owner');
  const lbl = await p.textContent('.dsheet .hoff .lbl');
  ok(/^Operations · Waiting on estimate · 0 days$/.test(lbl), 'deal sheet section is labeled Operations', lbl);
  await p.selectOption('.dsheet select[data-df="opsOwner"]', 'Director of Field Operations'); await p.click('.dsheet [data-a="deal-close"]'); await p.waitForTimeout(200);
  // a fresh estimate on Mt. Vernon (follow-up) stays quiet
  await p.click('[data-a="ops-open"]'); await p.waitForTimeout(300);
  const heads = await p.$$eval('.dsheet .opstbl tr.grp b', e => e.map(x => x.textContent));
  ok(heads.join('|') === 'Waiting on estimate|Estimate sent|In follow-up', 'report groups by status in order', heads);
  const n = await p.$$eval('.dsheet .opstbl tr[data-deal]', e => e.length);
  const fx = require('./data/test-today.json').data.deals, fl = Array.isArray(fx) ? fx : Object.values(fx);
  const expect = fl.map(d => d.data && typeof d.data === 'object' && d.data.stage ? d.data : d).filter(d => d.status === 'open' && ['handoff','estimate','negotiating'].includes(d.stage)).length + 1; // + Shawneetown, just handed off
  ok(n === expect && n >= 18, 'report lists every open deal in the three Operations stages', { n, expect });
  ok(/Mt\. Vernon/.test(await p.textContent('.dsheet .opstbl tr.og-negotiating')), 'Follow-up deals are on the report');
  ok(/Operations follow-up due/.test(await p.textContent('.dsheet .opstbl tr[data-deal="deal-mw13r9raf25t"]')), 'report shows the check-in flag');
  const gbg = await p.$eval('.dsheet .opstbl tr.grp.g-estimate td', e => getComputedStyle(e).color);
  ok(gbg === 'rgb(63, 208, 201)', 'Estimate sent group is teal', gbg);
  await p.click('.dsheet [data-a="ops-copy"]'); await p.waitForTimeout(200);
  const clip = await p.evaluate(() => window.__CLIP__);
  ok(/^Operations report as of/.test(clip) && clip.indexOf('WAITING ON ESTIMATE') < clip.indexOf('ESTIMATE SENT ·') && clip.indexOf('ESTIMATE SENT ·') < clip.indexOf('IN FOLLOW-UP') && /Estimate \d+\/\d+ \(\d+ days\) · Operations follow-up due/.test(clip), 'Copy for email is grouped with the estimate clock', clip.slice(0, 300));
  await p.click('.dsheet [data-a="ops-close"]'); await p.waitForTimeout(150);

  // 5. Dashboard card
  await p.goto(U + 'dashboard'); await p.waitForTimeout(500);
  const card = await p.$$eval('.opscard .opsst .l', e => e.map(x => x.textContent));
  ok(card.join('|') === 'Waiting on estimate|Estimate sent|In follow-up' && /Operations/.test(await p.textContent('.opscard h2')), 'dashboard Operations card shows three statuses', card);

  // 6. No "Ops" wording left anywhere visible
  const pages = ['deals', 'dashboard', 'acct-city-of-shawneetown'];
  let hits = [];
  for (const pg of pages) { await p.goto(U + pg); await p.waitForTimeout(400); const t = await p.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('[title],[aria-label]')].map(x => (x.title || '') + ' ' + (x.getAttribute('aria-label') || '')).join(' ')); if (/\bOps\b/.test(t)) hits.push(pg + ': ' + t.match(/.{0,40}\bOps\b.{0,20}/)[0]); }
  await p.click('[data-a="help"]'); await p.waitForTimeout(300);
  const ht = await p.evaluate(() => document.getElementById('overlay').textContent); if (/\bOps\b/.test(ht)) hits.push('help: ' + ht.match(/.{0,40}\bOps\b.{0,20}/)[0]);
  ok(/Operations report/.test(ht) && /Follow-up \(green\)/.test(ht), 'Help explains the two phases and colors');
  await p.goto('about:blank'); await p.goto(U + 'deals'); await p.waitForTimeout(500); await p.click('[data-a="ops-open"]'); await p.waitForTimeout(200);
  const rt = await p.evaluate(() => document.body.innerText); if (/\bOps\b/.test(rt)) hits.push('report: ' + rt.match(/.{0,40}\bOps\b.{0,20}/)[0]);
  ok(!hits.length, 'no "Ops" wording in the UI', hits);

  // 7. Phone: phase heading sits right before the Handed to Operations column
  const m = await b.newPage({ ...devices['iPhone 13'] });
  await m.goto(U + 'deals'); await m.waitForTimeout(500);
  const order = await m.$$eval('.board > *', e => e.map(x => x.classList.contains('bgrp') ? '[' + x.querySelector('b').textContent + ']' : x.getAttribute('aria-label')));
  ok(order[0] === '[Your stages]' && order[4] === '[Operations]' && order[5] === 'Handed to Operations', 'phone order: heading, 3 stages, heading, 3 stages', order);

  ok(!errs.length, 'no page errors', errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
})();
