const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{ width:1280, height:900 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message)); p.on('console', m => { if(m.type()==='error') errs.push('CONSOLE '+m.text()); });
  await p.goto('file://'+__dirname+'/out/loaded.html#actions'); await p.waitForTimeout(800);
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ')+m); };
  const n = await p.$$eval('.alist .ac', e => e.length); ok(n > 0, 'actions cards: '+n);
  ok(!(await p.$('.routep')), 'no generate route panel');
  await p.screenshot({ path:'/home/claude/v10/shots/actions.png' });
  // open first card, complete with next
  await p.click('.alist .ac .ac-r >> nth=0'); await p.waitForTimeout(200);
  ok(!!(await p.$('.ac.open [data-a="ac-do"]')), 'card opens in place');
  await p.click('.ac.open [data-a="ac-do"]'); await p.waitForTimeout(200);
  await p.click('.ac.open [data-res="discussion"]'); await p.waitForTimeout(150);
  await p.fill('.ac.open textarea[data-bind$=".note"]', 'Talked about the liner job.');
  const nd = await p.inputValue('.ac.open input[data-bind$=".ndue"]'); ok(!!nd, 'next date suggested: '+nd);
  await p.screenshot({ path:'/home/claude/v10/shots/complete.png' });
  const before = await p.evaluate(() => window.__WRITES__.length);
  await p.click('.ac.open [data-a="ac-save"]'); await p.waitForTimeout(400);
  const w1 = await p.evaluate((n) => window.__WRITES__.slice(n), before);
  ok(w1.some(x => x[0]==='update' && x[2].status==='done' && x[2].loop) && w1.some(x => x[0]==='set' && x[2].status==='open' && x[2].loop), 'save+next logs and creates loop action');
  // Later
  await p.click('.alist .ac:not(.nn) .ac-r >> nth=0'); await p.click('.ac.open [data-a="ac-do"]'); await p.click('.ac.open [data-res="voicemail"]'); await p.waitForTimeout(100);
  const vm = await p.inputValue('.ac.open textarea[data-bind$=".note"]'); ok(/voicemail/i.test(vm), 'voicemail note autofill');
  await p.click('.ac.open [data-a="ac-later"]'); await p.waitForTimeout(400);
  const nnc = await p.$$eval('.alist .ac.nn', e => e.length); ok(nnc === 1, 'Next? card at top: '+nnc);
  const first = await p.$eval('.alist .ac', e => e.className); ok(/nn/.test(first), 'Next? is first');
  await p.screenshot({ path:'/home/claude/v10/shots/nextq.png' });
  await p.click('.alist .ac.nn .ac-r'); await p.waitForTimeout(150);
  await p.fill('.ac.open input[data-bind$=".ndue"]', '2026-11-20'); await p.fill('.ac.open input[data-bind$=".nwhat"]', 'Call back');
  await p.click('.ac.open [data-a="nn-save"]'); await p.waitForTimeout(400);
  ok((await p.$$eval('.alist .ac.nn', e => e.length)) === 0, 'Next? filled and gone');
  // Complete loop
  await p.click('.alist .ac .ac-r >> nth=0'); await p.click('.ac.open [data-a="ac-do"]'); await p.click('.ac.open [data-res="emailed"]'); await p.fill('.ac.open textarea[data-bind$=".note"]', 'Sent it.');
  const b2 = await p.evaluate(() => window.__WRITES__.length);
  await p.click('.ac.open [data-a="ac-loop"]'); await p.waitForTimeout(400);
  const w2 = await p.evaluate((n) => window.__WRITES__.slice(n), b2);
  ok(w2.length >= 1 && !w2.some(x => x[0]==='set' && x[1].startsWith('actions/')), 'complete loop: no new action ('+w2.map(x=>x[0]+' '+x[1]).join(', ')+')');
  // Tue run day
  await p.click('.days button[data-day="2026-11-17"]'); await p.waitForTimeout(300);
  const rb = await p.$$eval('.rblock', e => e.map(x => x.querySelector('.rb-t').textContent));
  ok(rb.length >= 1, 'route block on 11/17: '+rb.join(' | '));
  await p.screenshot({ path:'/home/claude/v10/shots/runday.png', fullPage:false });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
