const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for(const f of ['live.html','loaded.html'].filter(f => require('fs').existsSync(__dirname+'/out/'+f))){
    const p = await b.newPage({ viewport:{ width:1280, height:900 } });
    p.on('pageerror', e => errs.push(f+' PAGEERR '+e.message));
    for(const h of ['dashboard','actions','routes','deals','accounts','inbox','acct-ewsu','route-rt-ohio-river','acct-chastain-excavating']){
      await p.goto('file://'+__dirname+'/out/'+f+'#'+h); await p.waitForTimeout(500);
      const t = await p.innerText('main'); if(/hit a problem/.test(t)) errs.push(f+' '+h+': '+t.slice(0,200));
    }
    // filters: show done logs and all days
    await p.goto('file://'+__dirname+'/out/'+f+'#actions'); await p.waitForTimeout(400);
    await p.click('.days button[data-day="all"]'); await p.waitForTimeout(200);
    await p.click('[data-pop="status"]'); await p.waitForTimeout(100); await p.click('[data-fall="status"]'); await p.waitForTimeout(200);
    const n = await p.$$eval('.alist .ac', e => e.length); console.log(f, 'all incl logs:', n);
    await p.click('[data-sort="account"]'); await p.waitForTimeout(150);
    await p.click('.alist .ac.done .ac-r >> nth=0'); await p.waitForTimeout(100);
    await p.close();
  }
  // read-only viewer
  const p = await b.newPage(); p.on('pageerror', e => errs.push('RO '+e.message));
  await p.addInitScript(() => { window.__RO__ = 1; });
  await p.goto('file://'+__dirname+'/out/loaded.html#actions'); await p.evaluate(() => {}); 
  console.log(errs.length ? errs.join('\n') : 'no errors on any page'); await b.close();
})();
