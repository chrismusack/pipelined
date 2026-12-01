const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport:{ width:1280, height:900 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR '+e.message)); p.on('console', m => { if(m.type()==='error') errs.push('CONSOLE '+m.text()); });
  const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ')+m);
  const W = () => p.evaluate(() => window.__WRITES__.length), since = (n) => p.evaluate((n) => window.__WRITES__.slice(n), n);
  await p.goto('file://'+__dirname+'/out/loaded.html#routes'); await p.waitForTimeout(800);
  const rows = await p.$$eval('.tbl-wrap tbody tr', e => e.map(x => x.innerText.replace(/\s+/g,' ').slice(0,90)));
  ok(rows.length >= 8, 'routes rows '+rows.length); console.log(rows.slice(0,9).join('\n'));
  await p.screenshot({ path:'/home/claude/v10/shots/routes.png' });
  const un = await p.$('[data-a="unrouted"]'); console.log('unrouted btn', un ? await un.innerText() : 'none');
  // open US-41 North
  await p.selectOption('#rt-route', 'rt-us-41-north'); await p.waitForTimeout(200);
  await p.click('.tbl-wrap [data-a="open-route"] >> nth=0'); await p.waitForTimeout(400);
  ok(/US-41 North/.test(await p.innerText('main')), 'route page opens');
  const stops = await p.$$eval('.rb-list .ac.stop:not(.home)', e => e.map(x => x.innerText.replace(/\s+/g,' ').slice(0,80)));
  console.log('stops:', stops.join(' || '));
  const pend = await p.$$eval('.pend .prow', e => e.map(x => x.innerText.replace(/\s+/g,' ').slice(0,60)));
  console.log('pending:', pend.join(' || '));
  await p.screenshot({ path:'/home/claude/v10/shots/route.png', fullPage:true });
  let n = await W(); await p.click('[data-a="run-opt"]'); await p.waitForTimeout(300); let w = await since(n);
  ok(w.some(x => x[1].startsWith('runs/rt-us-41-north_2026-11-19') && Array.isArray(x[2].order)), 'optimize writes run order');
  // bump first stop
  n = await W(); await p.click('.rb-list [data-a="stop-bump"] >> nth=0'); await p.waitForTimeout(300); w = await since(n);
  ok(w.some(x => (x[2].bumped||[]).length === 1), 'bump writes bumped');
  // add from pending
  n = await W(); await p.click('.pend [data-a="stop-add"] >> nth=0'); await p.waitForTimeout(300); w = await since(n);
  ok(w.some(x => (x[2].added||[]).length >= 1), 'add from pending');
  // skip + undo
  n = await W(); await p.click('[data-a="run-skip"]'); await p.waitForTimeout(300);
  ok(/skipped/i.test(await p.innerText('main')), 'run skipped');
  await p.click('[data-a="run-unskip"]'); await p.waitForTimeout(300);
  ok(!!(await p.$('[data-a="run-skip"]')), 'skip undone');
  // drag: move stop 2 before stop 1
  n = await W(); await p.locator('.rb-list .ac.stop[draggable="true"]').nth(1).dragTo(p.locator('.rb-list .ac.stop[draggable="true"]').nth(0)); await p.waitForTimeout(300); w = await since(n); ok(w.some(x => x[1].startsWith('runs/') && x[2].order), 'drag reorder writes order');
  // next run arrow
  await p.click('[data-a="run-go"] >> nth=1'); await p.waitForTimeout(200); ok(/12\/17/.test(await p.innerText('.p-head')), 'next run arrow → 12/17');
  // settings sheet
  await p.click('[data-a="rt-edit"]'); await p.waitForTimeout(200);
  await p.screenshot({ path:'/home/claude/v10/shots/settings.png' });
  await p.fill('#rt-town', 'Patoka'); await p.press('#rt-town', 'Enter'); await p.waitForTimeout(150);
  ok(/Patoka/.test(await p.innerText('.dsheet')), 'town added');
  await p.click('[data-a="rt-set"][data-k="startMode"][data-v="office"]'); await p.fill('input[data-bind="redit.officeAddress"]', '2501 S Kentucky Ave, Evansville, IN 47714');
  n = await W(); await p.click('[data-a="rt-save"]'); await p.waitForTimeout(300); w = await since(n);
  ok(w.some(x => x[1] === 'routes/rt-us-41-north' && x[2].towns.includes('Patoka') && x[2].startMode === 'office') && w.some(x => x[1] === 'system/settings' && x[2].officeAddress), 'route saved + office address');
  // new route
  await p.goto('file://'+__dirname+'/out/loaded.html#routes'); await p.waitForTimeout(400);
  await p.click('[data-a="rt-new"]'); await p.fill('input[data-bind="redit.name"]', 'Test Loop'); await p.fill('#rt-town','Lewisport'); await p.click('[data-a="rt-town-add"]');
  n = await W(); await p.click('[data-a="rt-save"]'); await p.waitForTimeout(300); w = await since(n); ok(w.some(x => x[1].startsWith('routes/rt-test-loop')), 'new route created');
  // Tue 11/17 run day on Actions, log a stop
  await p.goto('file://'+__dirname+'/out/loaded.html#actions'); await p.waitForTimeout(500);
  await p.click('.days button[data-day="2026-11-17"]'); await p.waitForTimeout(300); ok(!(await p.$('.rblock .rb-list')), 'route block collapsed by default'); await p.$$eval('.rblock [data-a="rb-toggle"]', e => e.forEach(x => x.click())); await p.waitForTimeout(250);
  await p.click('.rblock .ac.stop .ac-r >> nth=0'); await p.waitForTimeout(200);
  ok(!!(await p.$('.rblock .ac.open')), 'stop opens');
  await p.screenshot({ path:'/home/claude/v10/shots/stop-open.png' });
  ok(!(await p.$('.rblock .ac.open [data-a="stop-do"]')), 'no Complete before run day (future)');
  // collapse
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
