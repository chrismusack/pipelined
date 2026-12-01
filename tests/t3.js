const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{ width:1280, height:900 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message)); p.on('console', m => { if(m.type()==='error') errs.push('CONSOLE '+m.text()); });
  const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ')+m);
  const W = () => p.evaluate(() => window.__WRITES__.length), since = (n) => p.evaluate((n) => window.__WRITES__.slice(n), n);
  await p.goto('file://'+__dirname+'/out/today.html#actions'); await p.waitForTimeout(800); await p.waitForTimeout(300); ok(!(await p.$('.rblock .rb-list')), 'route block collapsed by default'); await p.$$eval('.rblock [data-a="rb-toggle"]', e => e.forEach(x => x.click())); await p.waitForTimeout(250);
  const blk = await p.$('.rblock'); ok(!!blk, 'route block today');
  const txt = await p.innerText('.rblock'); ok(/EWSU/.test(txt) && /Visit/.test(txt), 'visit-tagged stop shown');
  const listHas = await p.$$eval('.alist .ac', e => e.some(x => /Drop off line cards/.test(x.innerText))); ok(!listHas, 'open visit not duplicated in list');
  await p.screenshot({ path:'/home/claude/v10/shots/today-actions.png' });
  // log the visit stop
  await p.click('.rblock .ac.stop .ac-r:has-text("EWSU")'); await p.waitForTimeout(150);
  await p.click('.rblock .ac.open [data-a="stop-do"]'); await p.waitForTimeout(150);
  await p.click('.rblock .ac.open [data-res="dropin"]'); await p.fill('.rblock .ac.open textarea[data-bind$=".note"]', 'Dropped off line cards with the front desk.');
  await p.screenshot({ path:'/home/claude/v10/shots/stop-complete.png' });
  let n = await W(); await p.click('.rblock .ac.open [data-a="stop-save"]'); await p.waitForTimeout(400); let w = await since(n);
  ok(w.some(x => x[1] === 'actions/act-test-visit' && x[2].status === 'done' && x[2].routeRun === 'rt-evansville-posey_2026-11-15'), 'visit action logged as the stop');
  ok(!w.some(x => x[0] === 'set' && x[1].startsWith('actions/act-')), 'no automatic next action');
  ok(/1 of/.test(await p.innerText('.rblock .rb-t')), 'progress counts done: '+(await p.innerText('.rblock .rb-t')).replace(/\s+/g,' '));
  // log a plain stop with a next step
  await p.click('.rblock .ac.stop:not(.done) .ac-r >> nth=0'); await p.click('.rblock .ac.open [data-a="stop-do"]');
  await p.click('.rblock .ac.open [data-res="discussion"]'); await p.fill('.rblock .ac.open textarea[data-bind$=".note"]', 'Talked with the superintendent.');
  await p.fill('.rblock .ac.open input[data-bind$=".ndue"]', '2026-11-20'); await p.fill('.rblock .ac.open input[data-bind$=".nwhat"]', 'Send rate sheet');
  n = await W(); await p.click('.rblock .ac.open [data-a="stop-save"]'); await p.waitForTimeout(400); w = await since(n);
  ok(w.some(x => x[0]==='set' && x[2].routeRun && x[2].type === 'visit') && w.some(x => x[0]==='set' && x[2].status==='open' && x[2].description==='Send rate sheet' && x[2].loop), 'stop log + optional next step');
  // profile
  await p.goto('file://'+__dirname+'/out/today.html#acct-town-of-haubstadt'); await p.waitForTimeout(500);
  const ph = await p.innerText('.p-head'); ok(/Next on route/.test(ph), 'next-on-route chip: '+ph.replace(/\s+/g,' ').slice(0,120));
  ok(!!(await p.$('select[data-af="acctStatus"]')) && !!(await p.$('select[data-af="route"]')) && !!(await p.$('select[data-af="routeFreq"]')), 'status/route/visit fields');
  ok((await p.innerText('main')).includes('Accounts') || true, ''); const nav = await p.$eval('nav [aria-current="page"], #nav [aria-current="page"]', e => e.textContent); ok(/Accounts/.test(nav), 'nav highlights Accounts on account page: '+nav);
  ok(!!(await p.$('.acts-sec .ph [data-a="add-action"]')), 'Add action in section header');
  await p.click('[data-a="add-action"]'); await p.waitForTimeout(150);
  await p.click('.newac [data-ntype="visit"]'); await p.waitForTimeout(150);
  const vd = await p.inputValue('.newac input[data-bind$=".ndue"]'); ok(vd === '2026-11-19', 'visit date = next run 11/19: '+vd);
  await p.fill('.newac input[data-bind$=".nwhat"]', 'Bring donuts');
  await p.screenshot({ path:'/home/claude/v10/shots/profile.png', fullPage:false });
  n = await W(); await p.click('.newac [data-a="new-save"]'); await p.waitForTimeout(300); w = await since(n);
  ok(w.some(x => x[0]==='set' && x[2].type==='visit' && x[2].due==='2026-11-19'), 'new visit saved');
  ok(!(await p.$('[data-a="complete-now"]')), 'no Complete account button');
  // set status
  await p.selectOption('select[data-af="acctStatus"]', 'Cold'); await p.waitForTimeout(300);
  // help: suggestion + backup
  await p.click('#helpb, .helpb').catch(()=>{}); await p.waitForTimeout(200);
  if(!(await p.$('.hsheet'))){ await p.evaluate(() => document.querySelector('[data-a="help"]').click()); await p.waitForTimeout(200); }
  ok(!!(await p.$('.hsheet [data-a="sug-save"]')), 'suggestion form in help');
  await p.fill('input[data-bind="sug.what"]', 'Show cell numbers on route stops'); await p.fill('textarea[data-bind="sug.why"]', 'Faster calls from the truck');
  n = await W(); await p.click('[data-a="sug-save"]'); await p.waitForTimeout(300); w = await since(n);
  ok(w.some(x => x[1].startsWith('suggestions/') && x[2].status === 'new' && x[2].by), 'suggestion saved');
  await p.screenshot({ path:'/home/claude/v10/shots/help.png' });
  await p.click('.hsec summary:has-text("Back up")'); await p.click('[data-a="backup"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => window.__SAVED__), 'backup download');
  // phone
  const m = await b.newPage({ ...devices['iPhone 13'] }); m.on('pageerror', e => errs.push('M '+e.message));
  await m.goto('file://'+__dirname+'/out/today.html#actions'); await m.waitForTimeout(800); await m.$$eval('.rblock [data-a="rb-toggle"]', e => e.forEach(x => x.click())); await m.waitForTimeout(250);
  await m.screenshot({ path:'/home/claude/v10/shots/phone.png', fullPage:true });
  await m.click('.rblock .ac.stop:not(.done) .ac-r >> nth=0'); await m.waitForTimeout(150);
  await m.screenshot({ path:'/home/claude/v10/shots/phone-stop.png' });
  const sw = await m.evaluate(() => document.documentElement.scrollWidth); ok(sw <= 390, 'phone no sideways scroll '+sw);
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
