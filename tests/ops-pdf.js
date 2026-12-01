// Operations report PDF builds. The PDF library is served from tests/vendor (no network needed).
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
 const b = await chromium.launch(); const p = await b.newPage({ viewport:{width:1400,height:900} }); const errs = []; p.on('pageerror', e => errs.push(e.message));
 await p.route(/jspdf(@[\d.]+)?\/dist\/jspdf\.umd\.min\.js/, r => r.fulfill({ path: __dirname + '/vendor/jspdf.umd.min.js', contentType:'text/javascript' }));
 await p.route(/jspdf-autotable(@[\d.]+)?\/dist\/jspdf\.plugin\.autotable\.min\.js/, r => r.fulfill({ path: __dirname + '/vendor/jspdf.plugin.autotable.min.js', contentType:'text/javascript' }));
 const page = 'today';
 await p.goto('file://' + __dirname + '/out/' + page + '.html#deals'); await p.waitForTimeout(600);
 if (page === 'today') { // hand one deal to Operations first
   await p.click('.dcard[data-deal="deal-city-of-shawneetown"]'); await p.selectOption('.dsheet select[data-df="stage"]', 'handoff'); await p.waitForTimeout(300);
   await p.selectOption('.dsheet select[data-df="opsOwner"]', 'Director of Field Operations'); await p.click('.dsheet [data-a="deal-close"]'); }
 await p.click('[data-a="ops-open"]'); await p.waitForTimeout(200); await p.click('[data-a="ops-pdf"]');
 let f = null; for (let i = 0; i < 40 && !f; i++) { await p.waitForTimeout(250); f = await p.evaluate(() => window.__SAVED__); }
 if (f) { const b64 = await p.evaluate(async () => { const buf = await window.__SAVED_DATA__.arrayBuffer(); let s = ''; new Uint8Array(buf).forEach(c => s += String.fromCharCode(c)); return btoa(s); });
   fs.mkdirSync(__dirname + '/out', { recursive:true }); fs.writeFileSync(__dirname + '/out/operations-report.pdf', Buffer.from(b64, 'base64'));
   console.log('PASS ops PDF saved as', f, '(' + Math.round(b64.length * 0.75 / 1024) + ' KB, tests/out/operations-report.pdf)'); }
 else console.log('FAIL ops PDF', await p.evaluate(() => (document.getElementById('toast') || {}).textContent || ''));
 if (errs.length) console.log('FAIL page errors', errs); else console.log('PASS no page errors'); await b.close(); })();
