const { chromium } = require('playwright');
const U='file://'+__dirname+'/out/today.html#';  // clock fixed at 2026-11-15; US-41 North runs 11/19, 12/17
let pass=0, fail=0;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport:{width:1280,height:900} });
 const errs=[]; p.on('pageerror', e => errs.push(e.message));
 const info = async (lab) => { const r = await p.evaluate(() => { const n = document.querySelector('.ac.open .nxbox, .newac .nxbox'); if(!n) return 'no next box'; const d = n.querySelector('input[type=date]').value; const c = n.querySelector('.rline'); const t = n.querySelector('[data-ntype].on'); return { type:t&&t.dataset.ntype, date:d, line:c ? c.textContent : 'NONE' }; }); return r; };
 const ok = (c, l, r) => { if(c){ pass++; console.log('PASS', l); } else { fail++; console.log('FAIL', l, JSON.stringify(r)); } };
 // create a visit on a route account, then complete it with Discussion
 await p.goto(U+'acct-town-of-haubstadt'); await p.waitForTimeout(600);
 await p.click('[data-a="add-action"]'); await p.click('.newac [data-ntype="visit"]'); { const r = await info(); ok(r.type==='visit' && r.date==='2026-11-19' && /Next on route/.test(r.line) && /✓/.test(r.line), 'new visit on a route account fills the next run', r); }
 await p.fill('.newac input[data-bind$=".nwhat"]', 'Drop in'); await p.click('[data-a="new-save"]'); await p.waitForTimeout(300);
 await p.click('.acts-sec .ac:not(.done) .ac-r'); await p.waitForTimeout(150);
 const doBtn = await p.$('.ac.open [data-a="ac-do"]'); if (doBtn) await doBtn.click(); await p.waitForTimeout(100);
 await p.click('.ac.open [data-res="discussion"]'); await p.waitForTimeout(100); { const r = await info(); ok(r.type==='visit' && r.date==='2026-11-19' && /✓/.test(r.line), 'preselected Visit uses the next run', r); }
 await p.click('.ac.open [data-res="meeting"]'); await p.waitForTimeout(100); await p.fill('.ac.open input[data-acmeet]', '2026-11-23'); await p.dispatchEvent('.ac.open input[data-acmeet]','input'); await p.waitForTimeout(150); { const r = await info(); ok(r.date==='2026-11-23' && !/✓/.test(r.line), 'meeting date wins', r); }
 await p.click('.ac.open [data-res="discussion"]'); await p.waitForTimeout(100); await p.click('.ac.open [data-ntype="call"]'); await p.click('.ac.open [data-ntype="visit"]'); { const r = await info(); ok(r.date==='2026-11-19' && /✓/.test(r.line), 'back to Visit returns to the run date', r); }
 await p.fill('.ac.open .nxbox input[type=date]', '2026-12-01'); await p.dispatchEvent('.ac.open .nxbox input[type=date]','input'); await p.waitForTimeout(100); await p.click('.ac.open [data-ntype="call"]'); await p.click('.ac.open [data-ntype="visit"]'); { const r = await info(); ok(r.date==='2026-12-01', 'a typed date is kept', r); }
 // non-route
 await p.goto(U+'acct-altstadt'); await p.waitForTimeout(500); await p.click('[data-a="add-action"]'); await p.click('.newac [data-ntype="visit"]'); { const r = await info(); ok(/No route/.test(r.line), 'no-route account shows No route', r); }
 ok(!errs.length, 'no page errors', errs); console.log('PASS', pass, 'FAIL', fail);
 await b.close(); })();
