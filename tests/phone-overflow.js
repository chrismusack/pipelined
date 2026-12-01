const { chromium, devices } = require('playwright');
const U='file://'+__dirname+'/out/now-today.html#';
const check = async (m, label) => {
  const r = await m.evaluate(() => { const vw = document.documentElement.clientWidth; const off=[]; const seen=new Set();
    for (const el of document.querySelectorAll('body *')) { const cs=getComputedStyle(el); if(cs.display==='none'||cs.visibility==='hidden') continue; const rc=el.getBoundingClientRect(); if(!rc.width) continue;
      if (rc.right > vw+1 || rc.left < -1) { let p=el.parentElement, clip=false; while(p && p!==document.body){ const s=getComputedStyle(p); if(/(auto|scroll|hidden|clip)/.test(s.overflowX) && p.getBoundingClientRect().right<=vw+1){clip=true;break;} p=p.parentElement; } if(clip) continue;
        const pr=el.parentElement&&el.parentElement.getBoundingClientRect(); if(pr && (pr.right>vw+1)) continue; const d=el.tagName+'.'+String(el.className).trim().split(/\s+/).join('.'); if(!seen.has(d)){seen.add(d); off.push(d+' R'+Math.round(rc.right)+' txt:'+(el.textContent||'').slice(0,40).replace(/\s+/g,' '));} } }
    const hs=[]; for (const el of document.querySelectorAll('body *')) { const s=getComputedStyle(el); if(/(auto|scroll)/.test(s.overflowX) && el.scrollWidth>el.clientWidth+2 && el.clientWidth>0) hs.push(String(el.className||el.tagName)+' '+el.clientWidth+'/'+el.scrollWidth); }
    return { off, hs }; });
  const bad = r.off.length || r.hs.length; console.log((bad?'FAIL ':'ok   ')+label); r.off.slice(0,4).forEach(o=>console.log('     over:',o)); r.hs.slice(0,3).forEach(o=>console.log('     sideways-scroll:',o)); return !bad; };
(async () => { const b = await chromium.launch(); let fails = 0;
 const sizes = [['320',{viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['360',{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['390 iPhone',devices['iPhone 13']],['430',{viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3}],['768 tablet',{viewport:{width:768,height:1024}}],['820',{viewport:{width:820,height:1180}}]];
 for (const [nm, dev] of sizes) { const m = await b.newPage({ ...dev }); const errs=[]; m.on('pageerror', e=>errs.push(e.message)); const c = async (l) => { if(!(await check(m, nm+' · '+l))) fails++; };
  for (const pg of ['dashboard','actions','routes','route-rt-us-41-north','deals','accounts','inbox','acct-town-of-haubstadt','acct-ewsu']) { await m.goto(U+pg); await m.waitForTimeout(500); await c(pg); }
  await m.goto(U+'actions'); await m.waitForTimeout(500); await m.click('.alist .ac:not(.nn) .ac-r >> nth=0'); await m.waitForTimeout(100); const d = await m.$('.ac.open [data-a="ac-do"]'); if(d){ await d.click(); await m.click('.ac.open [data-res="discussion"]'); } await m.waitForTimeout(150); await c('actions card completing');
  const fb = await m.$('[data-a="fsheet"], [data-a="filter-sheet"], .fbar button'); if (fb && await fb.isVisible()) { await fb.click(); await m.waitForTimeout(200); await c('actions filter sheet'); }
  await m.goto(U+'routes'); await m.waitForTimeout(400); const ft = await m.$('[data-a="fold-rt"]'); if (ft && await ft.isVisible()) { await ft.click(); await m.waitForTimeout(150); await c('routes filters open'); }
  await m.click('[data-a="rt-edit"], [data-a="rt-new"]'); await m.waitForTimeout(300); await c('route settings sheet'); await m.evaluate(() => { const x = document.querySelector('[data-a="rt-close"]'); if (x) x.click(); }); await m.waitForTimeout(150); await m.evaluate(() => { const x = document.querySelector('[data-a="rt-close"]'); if (x) x.click(); }); await m.waitForTimeout(150);
  await m.goto(U+'accounts'); await m.waitForTimeout(400); const fa = await m.$('[data-a="fold-acct"]'); if (fa && await fa.isVisible()) { await fa.click(); await m.waitForTimeout(150); await c('accounts filters open'); }
  await m.goto(U+'inbox'); await m.waitForTimeout(400); for (const tab of await m.$$('[data-tab], [data-itab]')) { try { await tab.click(); await m.waitForTimeout(200); await c('inbox tab '+(await tab.textContent()).trim().slice(0,20)); } catch(e){} }
  await m.goto(U+'deals'); await m.waitForTimeout(400); const card = await m.$('.dcard, [data-deal]'); if (card) { await card.click(); await m.waitForTimeout(300); await c('deal sheet'); await m.evaluate(() => { const x = document.querySelector('#overlay .scrim'); if (x) x.click(); }); await m.waitForTimeout(150); }
  await m.goto(U+'deals'); await m.waitForTimeout(400); await m.click('[data-a="ops-open"]'); await m.waitForTimeout(300); await c('operations report'); await m.evaluate(() => { const x = document.querySelector('#overlay .scrim'); if (x) x.click(); }); await m.waitForTimeout(150);
  await m.goto(U+'dashboard'); await m.waitForTimeout(400); await m.evaluate(() => document.querySelector('[data-a="help"]').click()); await m.waitForTimeout(300); await c('help sheet'); await m.evaluate(() => { const x = document.querySelector('#overlay .scrim'); if (x) x.click(); }); await m.waitForTimeout(150);
  await m.goto(U+'route-rt-us-41-north'); await m.waitForTimeout(400); await m.click('.rgrid .ac.stop:not(.home) .ac-r >> nth=0'); await m.waitForTimeout(200); await c('route stop open');
  if (errs.length) { console.log('PAGE ERRORS', errs); fails++; }
  await m.close(); }
 console.log('TOTAL FAILS', fails); await b.close(); })();
