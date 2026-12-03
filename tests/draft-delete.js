// 10.3.1: Delete draft in the Inbox and on the account's AI email card, behind "are you sure?".
const { chromium, devices } = require('playwright');
const U = 'file://' + __dirname + '/out/today.html#';
let pass = 0, fail = 0;
const ok = (c, l, x) => { if (c) { pass++; console.log('PASS', l); } else { fail++; console.log('FAIL', l, x === undefined ? '' : JSON.stringify(x)); } };
// Seed an open AI email action with a draft (the fixture's drafts belong to finished actions).
const seed = () => {
  let v; Object.defineProperty(window, '__DATA__', { configurable:true, get(){ return v; }, set(d){
    const D = d.data || d, A = D.actions, R = D.drafts;
    const act = { account:'parkview-care-center', accountName:'Parkview Care Center', type:'autodraft', description:'Check in on the liner estimate', due:'', status:'open', loop:'act-aiseed', createdAt:'2026-11-14T12:00:00Z' };
    const dr = { account:'parkview-care-center', accountName:'Parkview Care Center', actionId:'act-aiseed', to:'Office', subject:'Checking in on the liner estimate', body:'Hi,', status:'open', createdAt:'2026-11-14T12:05:00Z' };
    if (Array.isArray(A)) { A.push(Object.assign({ id:'act-aiseed' }, act)); R.push(Object.assign({ id:'d-act-aiseed' }, dr)); } else { A['act-aiseed'] = act; R['d-act-aiseed'] = dr; }
    v = d; } });
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport:{ width:1400, height:900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(seed);
  const doc = (c, i) => p.evaluate(([c, i]) => { const m = window.__STORE__[c]; return m && m.get ? m.get(i) : (m || {})[i]; }, [c, i]);

  // Inbox: every open draft has Delete draft; cancel keeps it
  await p.goto(U + 'inbox'); await p.waitForTimeout(600);
  const n0 = await p.$$eval('.panel.draft', e => e.length), nb = await p.$$eval('.panel.draft [data-a="del-draft"]', e => e.length);
  ok(n0 >= 3 && nb === n0, 'every open draft in the Inbox has Delete draft', { n0, nb });
  await p.click('.panel.draft [data-a="del-draft"][data-id="20261009-kaiser-aluminum-1"]'); await p.waitForTimeout(200);
  const mt = await p.textContent('.modal').catch(() => '');
  ok(/Delete this email draft\?/.test(mt) && /Kaiser/.test(mt) && /can’t be undone/.test(mt), 'asks are you sure, naming the account', mt.slice(0, 160));
  await p.click('.modal [data-a="modal-cancel"]'); await p.waitForTimeout(150);
  ok(!!(await doc('drafts', '20261009-kaiser-aluminum-1')), 'Cancel keeps the draft');
  await p.click('.panel.draft [data-a="del-draft"][data-id="20261009-kaiser-aluminum-1"]'); await p.waitForTimeout(150);
  await p.click('.modal [data-a="modal-ok"]'); await p.waitForTimeout(300);
  ok(!(await doc('drafts', '20261009-kaiser-aluminum-1')) && (await p.$$eval('.panel.draft', e => e.length)) === n0 - 1, 'confirming deletes an email-intake draft');

  // Account page: the AI email card shows Delete draft; deleting removes the draft and its open AI action, logs nothing
  const logs0 = await p.evaluate(() => [...window.__STORE__.actions.values ? window.__STORE__.actions.values() : Object.values(window.__STORE__.actions)].filter(x => x.status === 'done').length);
  await p.goto(U + 'acct-parkview-care-center'); await p.waitForTimeout(600);
  await p.click('[data-a="ac-toggle"][data-id="act-aiseed"]'); await p.waitForTimeout(250);
  const btn = await p.$('[data-a="del-draft"][data-id="d-act-aiseed"]');
  ok(!!btn, 'account AI email card has Delete draft');
  if (btn) { await btn.click(); await p.waitForTimeout(150); const t = await p.textContent('.modal').catch(() => ''); ok(/and its AI email action are removed/.test(t), 'warns the AI email action goes too', t.slice(0, 160)); await p.click('.modal [data-a="modal-ok"]'); await p.waitForTimeout(300); }
  ok(!(await doc('drafts', 'd-act-aiseed')) && !(await doc('actions', 'act-aiseed')), 'draft and open AI action deleted');
  const logs1 = await p.evaluate(() => [...window.__STORE__.actions.values ? window.__STORE__.actions.values() : Object.values(window.__STORE__.actions)].filter(x => x.status === 'done').length);
  ok(logs1 === logs0, 'nothing logged', { logs0, logs1 });
  // a draft whose action is already done: only the draft goes
  await p.goto(U + 'inbox'); await p.waitForTimeout(400);
  await p.click('[data-a="del-draft"][data-id="d-n-parkview-care-center"]'); await p.waitForTimeout(150); await p.click('.modal [data-a="modal-ok"]'); await p.waitForTimeout(300);
  ok(!(await doc('drafts', 'd-n-parkview-care-center')) && !!(await doc('actions', 'n-parkview-care-center')), 'finished log stays when its draft is deleted');

  // Read-only viewers don't get the button
  const r = await b.newPage(); await r.addInitScript(() => { window.__RO__ = true; }); await r.goto(U + 'inbox'); await r.waitForTimeout(600);
  ok((await r.$$('[data-a="del-draft"]')).length > 0 && !(await r.isVisible('[data-a="del-draft"]')), 'read-only view hides Delete draft');

  // Phone: buttons fit
  const m = await b.newPage({ ...devices['iPhone SE'] }); await m.goto(U + 'inbox'); await m.waitForTimeout(600);
  const over = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(over <= 0 && !!(await m.$('[data-a="del-draft"]')), 'phone: Delete draft shows, nothing wider than the screen', over);

  ok(!errs.length, 'no page errors', errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
})();
