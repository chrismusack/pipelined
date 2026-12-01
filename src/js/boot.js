// ---------- boot ----------
function fromHash(){
  const h = (location.hash||'').slice(1);
  if(h.startsWith('acct-')){ ui.page = 'profile'; ui.acct = h.slice(5); ui.prev = 'actions'; return; }
  if(h.startsWith('route-')){ ui.page = 'route'; ui.rid = h.slice(6); ui.prev = 'route'; return; }
  ui.stv = false;
  if(h === 'drafts' || h === 'review' || h === 'servicetitan') ui.inboxTab = h === 'drafts' ? 'send' : h === 'review' ? 'review' : 'st';
  const map = (p) => p === 'today' || p === 'logs' ? 'actions' : (p === 'drafts' || p === 'review' || p === 'servicetitan') ? 'inbox' : p;
  if(NAV.some(n => n[0] === map(h))){ ui.page = map(h); ui.prev = ui.page; return; }
  const saved = map(lsGet('crm2-page', 'actions')); ui.page = NAV.some(n => n[0] === saved) ? saved : 'actions'; ui.prev = ui.page;
}
fromHash();
window.addEventListener('hashchange', () => { const p = ui.page, a = ui.acct, tb = ui.inboxTab, rr = ui.rid; fromHash(); if(p !== ui.page || a !== ui.acct || tb !== ui.inboxTab || rr !== ui.rid){ if(rr !== ui.rid) ui.rdate = ''; render(true); } });
render(true);
(async () => {
  let db = null;
  try { db = await window.claude.use('db'); } catch(e){ db = null; }
  if(!db){ S.err = 'The record isn’t available here.'; render(true); return; }
  DB = db;
  try { const u = await window.claude.use('user'); if(u && typeof u.isOwner === 'function'){ const own = await u.isOwner(); RO = own === false; } } catch(e){ RO = false; }
  const need = 11; let got = 0;
  const first = () => { if(++got === need){ S.ready = true; index(); render(true); } else if(S.ready) soon(); };
  const fail = (e) => { S.err = (e && e.message) || 'The record could not be read.'; render(true); };
  ['accounts','actions','deals','drafts','requests','review','routes','runs','suggestions'].forEach(name => {
    let f1 = true;
    db.collection(name).onSnapshot(snap => { S[name] = snap.docs.map(d => Object.assign({ id:d.id }, d.data())); if(f1){ f1 = false; first(); } else soon(); }, fail);
  });
  [['goals','goals'],['settings','settings']].forEach(([doc, key]) => {
    let f1 = true;
    db.doc('system/'+doc).onSnapshot(snap => { S[key] = snap.exists ? (snap.data() || {}) : (key === 'goals' ? null : {}); if(f1){ f1 = false; first(); } else soon(); }, fail);
  });
})();
})();