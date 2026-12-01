// Version 10.2 (names as of 10.3): Handed to Operations stage, Operations report, lead source, BD numbers, AI email type, edit-to-Visit route date, heat.
const { chromium, devices } = require('playwright');
const U = 'file://' + __dirname + '/out/today.html#';   // clock fixed at 2026-11-15
let pass = 0, fail = 0;
const ok = (c, l, x) => { if (c) { pass++; console.log('PASS', l); } else { fail++; console.log('FAIL', l, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__CLIP__ = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__CLIP__ = t; } }, configurable: true }); });
  const writes = () => p.evaluate(() => window.__WRITES__);
  const doc = (col, id) => p.evaluate(([c, i]) => { const m = window.__STORE__[c]; return m && m.get ? m.get(i) : (m || {})[i]; }, [col, id]);

  // 1. Deals board has the new column
  await p.goto(U + 'deals'); await p.waitForTimeout(600);
  const cols = await p.$$eval('.board .col header b', e => e.map(x => x.textContent));
  ok(cols.length === 6 && cols[3] === 'Handed to Operations' && cols[5] === 'Follow-up', 'board has 6 stages with Handed to Operations 4th', cols);
  ok(await p.isVisible('[data-a="ops-open"]'), 'With Ops report button on Deals');

  // 2. Log "Handed to Ops" on an account with one open deal (Shawneetown, lead)
  await p.goto(U + 'acct-city-of-shawneetown'); await p.waitForTimeout(600);
  await p.click('.acts-sec .ac:not(.done):not(.nn) .ac-r'); await p.waitForTimeout(150);
  await p.click('.ac.open [data-a="ac-do"]'); await p.waitForTimeout(100);
  ok(await p.isVisible('.ac.open [data-res="handedoff"]'), 'Handed to Ops is a result chip');
  await p.click('.ac.open [data-res="handedoff"]');
  await p.fill('.ac.open textarea[data-bind$=".note"]', 'Walked the lagoon with the Team Lead. Needs sludge haul + CCTV on 2 lines. Contact Matt, clerk.');
  await p.click('.ac.open [data-a="ac-loop"]'); await p.waitForTimeout(500);
  let d = await doc('deals', 'deal-city-of-shawneetown');
  ok(d && d.stage === 'handoff' && d.handoffDate === '2026-11-15' && /lagoon/.test(d.handoffNote || ''), 'logging Handed to Ops moves the deal, stamps the date, copies the note', d && { stage: d.stage, hd: d.handoffDate, n: d.handoffNote });
  ok(d && d.probability === 45, 'stage probability 45%', d && d.probability);
  ok(await p.isVisible('.dsheet select[data-df="opsOwner"]'), 'deal sheet opens asking for the Ops owner');
  await p.selectOption('.dsheet select[data-df="opsOwner"]', 'Municipal & Trenchless Team Lead'); await p.waitForTimeout(300);
  d = await doc('deals', 'deal-city-of-shawneetown');
  ok(d.opsOwner === 'Municipal & Trenchless Team Lead', 'Ops owner saved', d.opsOwner);
  await p.selectOption('.dsheet select[data-df="leadSource"]', 'Dormant revival'); await p.waitForTimeout(300);
  d = await doc('deals', 'deal-city-of-shawneetown');
  ok(d.leadSource === 'Dormant revival', 'lead source saved on the deal', d.leadSource);
  await p.click('.dsheet [data-a="deal-close"]'); await p.waitForTimeout(200);

  // 3. Log "Handed to Ops" on an account with no deal: prompt creates one at Handed to Ops
  await p.goto(U + 'acct-curtis-palmer'); await p.waitForTimeout(600);
  await p.click('.acts-sec .ac:not(.done):not(.nn) .ac-r'); await p.waitForTimeout(150);
  await p.click('.ac.open [data-a="ac-do"]'); await p.click('.ac.open [data-res="handedoff"]');
  await p.fill('.ac.open textarea[data-bind$=".note"]', 'Basement drain line, wants a liner quote.');
  await p.click('.ac.open [data-a="ac-loop"]'); await p.waitForTimeout(500);
  ok(await p.isVisible('.dprompt [data-bind$=".owner"]'), 'no-deal account gets the Handed to Ops prompt');
  await p.fill('.dprompt input[data-bind$=".title"]', 'Basement drain liner');
  await p.selectOption('.dprompt select[data-bind$=".owner"]', 'Underground Team Lead');
  await p.click('.dprompt [data-a="dp-save"]'); await p.waitForTimeout(500);
  const created = (await writes()).filter(w => w[0] === 'set' && /^deals\//.test(w[1]) && w[2].stage === 'handoff').pop();
  ok(created && created[2].opsOwner === 'Underground Team Lead' && /liner/.test(created[2].handoffNote) && created[2].handoffDate === '2026-11-15' && created[2].value === 0, 'prompt creates a Handed to Ops deal (value optional)', created && created[2]);

  // 4. With Ops report
  await p.goto(U + 'deals'); await p.waitForTimeout(500);
  await p.click('[data-a="ops-open"]'); await p.waitForTimeout(300);
  const rows = await p.$$eval('.dsheet .opstbl tbody tr[data-deal]', e => e.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(rows.length >= 2 && /Shawneetown/.test(rows.join(' ')) && /Curtis Palmer/.test(rows.join(' ')), 'report lists both handed-off deals', rows.length);
  await p.click('.dsheet [data-a="ops-copy"]'); await p.waitForTimeout(200);
  const clip = await p.evaluate(() => window.__CLIP__);
  ok(/^Operations report as of/.test(clip) && /WAITING ON ESTIMATE/.test(clip) && /City of Shawneetown/.test(clip) && /Owner: Municipal & Trenchless Team Lead/.test(clip) && /Handoff note: Walked the lagoon/.test(clip) && /Contact:/.test(clip), 'Copy for email has account, owner, note and contact', clip.slice(0, 400));
  await p.selectOption('.dsheet select[data-bind="opsRep.owner"]', 'Underground Team Lead'); await p.waitForTimeout(200);
  ok((await p.$$('.dsheet .opstbl tbody tr[data-deal]')).length === 1, 'owner filter narrows the report');
  await p.click('.dsheet [data-a="ops-owners-edit"]'); await p.fill('.dsheet textarea[data-bind="opsRep.ownersText"]', 'Director of Field Operations\nUnderground Team Lead\nPlumbing Service Manager');
  await p.click('.dsheet [data-a="ops-owners-save"]'); await p.waitForTimeout(300);
  const st = await doc('system', 'settings');
  ok(st && Array.isArray(st.opsOwners) && st.opsOwners.includes('Plumbing Service Manager'), 'Ops owner list saved to settings', st && st.opsOwners);
  await p.click('.dsheet [data-a="ops-close"]'); await p.waitForTimeout(200);
  ok(!(await p.$('.dsheet')), 'report closes');

  // 5. Deal card health and heat
  const card = await p.$eval('.dcard[data-deal="deal-city-of-shawneetown"] .nx', e => e.textContent).catch(() => '');
  ok(/Waiting on estimate · 0 days/.test(card), 'deal card shows the Operations status', card);
  await p.selectOption('select[data-bind="D.source"]', 'Dormant revival'); await p.waitForTimeout(300);
  ok((await p.$$('.dcard')).length === 1, 'Deals filter by lead source');

  // 6. Dashboard: BD numbers, With Ops card, lead source card
  await p.goto(U + 'dashboard'); await p.waitForTimeout(500);
  const bn = await p.$$eval('.bdnums .bn span', e => e.map(x => x.textContent));
  ok(bn.join('|') === 'Handoffs to Operations|New accounts|Discovery conversations|Site visits walked', 'BD numbers section', bn);
  ok(/^2$/.test(await p.$eval('.bdnums .bn.bnhi b', e => e.textContent)), 'handoffs counted (2 this week)');
  ok(await p.isVisible('.opscard [data-a="ops-open"]') && await p.isVisible('text=By lead source'), 'Operations and lead source cards');

  // 7. AI email as a Next type
  await p.goto(U + 'acct-city-of-huntingburg'); await p.waitForTimeout(500);
  await p.click('[data-a="add-action"]'); await p.click('.newac [data-ntype="autodraft"]'); await p.waitForTimeout(150);
  ok(!(await p.$('.newac input[type=date]')), 'AI email hides the date');
  await p.fill('.newac input[data-bind$=".nwhat"]', 'Thank them for the meeting and send the rate sheet');
  await p.click('.newac [data-a="new-save"]'); await p.waitForTimeout(400);
  const ai = (await writes()).filter(w => w[0] === 'set' && /^actions\//.test(w[1]) && w[2].type === 'autodraft').pop();
  ok(ai && ai[2].due === '' && /rate sheet/.test(ai[2].description), 'AI email action saved with no date', ai && ai[2]);

  // 8. Edit an action to Visit on a route account: date moves to the next run
  await p.goto(U + 'acct-city-of-boonville'); await p.waitForTimeout(500);
  await p.click('.acts-sec .ac:not(.done):not(.nn) .ac-r'); await p.click('.ac.open [data-a="ac-edit"]'); await p.waitForTimeout(150);
  await p.selectOption('.ac.open select[data-xf="type"]', 'visit'); await p.waitForTimeout(400);
  const bx = await doc('actions', 'act-mvh6aaizaxis');
  ok(bx.type === 'visit' && bx.due === '2026-11-26', 'edit to Visit sets the next I-64 East run', bx && { t: bx.type, d: bx.due });
  ok(await p.isVisible('.ac.open .rline .rsug'), 'edit form shows the route line');

  // 9. Phone: every field 16px (no iPhone zoom)
  const m = await b.newPage({ ...devices['iPhone 13'] });
  await m.goto(U + 'acct-city-of-boonville'); await m.waitForTimeout(500);
  const sizes = await m.$$eval('input.inp, select.inp, textarea.inp', e => [...new Set(e.filter(x => x.offsetParent).map(x => getComputedStyle(x).fontSize))]);
  ok(sizes.length && sizes.every(s => s === '16px'), 'phone fields are 16px', sizes);

  ok(!errs.length, 'no page errors', errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
})();
