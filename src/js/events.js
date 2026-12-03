// ---------- events ----------
function setPath(path, val){
  const ks = path.split('.'); let o = ui;
  for(let i = 0; i < ks.length-1; i++){ if(o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; }
  const k = ks[ks.length-1];
  if(path === 'ld.quiet' || path === 'la.showLogged') val = val === '1';
  if(path === 'newLog.inbound') val = val === '1';
  o[k] = val;
}
document.addEventListener('input', (e) => {
  const t = e.target;
  if(t.dataset.bind){
    setPath(t.dataset.bind, t.value);
    if(t.dataset.bind === 'newLog.accountName' && ui.newLog && logAcct(ui.newLog) !== ui.newLog._acct) logAcctChanged();
    if(/^next\./.test(t.dataset.bind)){ const n = ui.next[t.dataset.bind.split('.')[1]]; if(n) n.auto = false; }
    if(t.dataset.nt){ const f = ui.acf[t.dataset.nt]; if(f){ f._nt = true; if(/\.ndue$/.test(t.dataset.bind)) f._dt = true; } }
    if(t.dataset.acmeet){ const f = ui.acf[t.dataset.acmeet]; if(f && f.result === 'meeting' && !f._nt){ f.ntype = 'visit'; f.ndue = f.meet; if(!String(f.nwhat).trim() || f.nwhat === 'Follow up') f.nwhat = 'Meeting / site visit'; } }
    if(/^form\./.test(t.dataset.bind)){ const foot = t.closest('.next'); if(foot){ const xid = t.dataset.bind.split('.')[1]; const m = foot.querySelector('.needline'); if(m && ui.form[xid]){ const f = ui.form[xid], x = S.actions.find(z => z.id === xid)||{}; const need = []; if(!f.result) need.push('result'); if(!String(f.resultNote).trim()) need.push('result description'); if(f.result==='meeting'&&!f.meet) need.push('meeting date'); if(!x.description) need.push('description'); m.textContent = need.length ? 'Still needed: '+need.join(', ') : 'Ready to log.'; } } }
  }
  if(t.id === 'acct-q'){ ui.acctF.q = t.value; liveSearch('acct-q'); }
  if(t.id === 'act-q'){ ui.A.q = t.value; ui.A.limit = 150; liveSearch('act-q'); }
  if(t.id === 'deal-q'){ ui.D.q = t.value; liveSearch('deal-q'); }
  if(t.id === 'la-q'){ ui.la.q = t.value; liveSearch('la-q'); }
  if(t.id === 'r-zip') ui.route.zip = t.value;
  if(t.id === 'r-date') ui.route.date = t.value;
  if(t.id === 'r-count') ui.route.count = t.value;
});
function liveSearch(id){
  const el = $(id), pos = el.selectionStart; render(true);
  const n = $(id); if(n){ n.focus(); try { n.setSelectionRange(pos, pos); } catch(e){} }
}
document.addEventListener('change', async (e) => {
  const t = e.target;
  if(t.dataset.daysel){ ui.A.day = t.value; ui.A.limit = 150; render(true); return; }
  if(t.dataset.ft){ // multiselect filter
    const k = t.dataset.ft, key = k === 'type' ? 'types' : 'status', all = k === 'type' ? Object.keys(TYPES) : STATUS_OPTS.map(o => o[0]);
    let cur = ui.A[key] === null ? all.slice() : ui.A[key].slice();
    cur = t.checked ? Array.from(new Set(cur.concat(t.value))) : cur.filter(z => z !== t.value);
    ui.A[key] = cur.length === all.length ? null : all.filter(z => cur.includes(z));
    ui.A.limit = 150; render(true); return;
  }
  if(t.dataset.sel){ if(t.checked) ui.sel.add(t.dataset.sel); else ui.sel.delete(t.dataset.sel); render(true); return; }
  if(t.dataset.seg !== undefined){ // account type multi-select
    const aid = t.dataset.seg;
    const pick = (cur) => t.checked ? SEGMENTS.filter(v => cur.includes(v) || v === t.value) : cur.filter(v => v !== t.value);
    if(aid === '__new'){ if(ui.newAcct) ui.newAcct.segments = pick(ui.newAcct.segments || []); render(true); return; }
    await w(() => upd('accounts', aid, { segments:pick(segsOf(accOf(aid))) })); render(true); return;
  }
  if(t.dataset.asel){ if(t.checked) ui.asel.add(t.dataset.asel); else ui.asel.delete(t.dataset.asel); render(true); return; }
  if(t.id === 'rg-from' || t.id === 'rg-to'){ const cur = rangeOf(ui.R); if(!t.value){ render(true); return; } ui.R.preset = 'custom'; ui.R.from = t.id === 'rg-from' ? t.value : cur[0]; ui.R.to = t.id === 'rg-to' ? t.value : cur[1]; saveR(); render(true); return; }
  if(t.id === 'cr-days'){ const n = parseInt(String(t.value).trim(), 10); if(!(n >= 1 && n <= 365)){ toast('Trailing days: 1 to 365.'); render(true); return; } ui.R.trail = n; saveR(); render(true); return; }
  if(t.id === 'g-month'){ ui.goalDraft = initGoalDraft(t.value); render(true); return; }
  if(t.id === 'msort'){ const [k, d] = t.value.split(':'); ui.A.sort = { key:k, dir:+d }; saveA(); render(true); return; }
  const rtk = { 'rt-range':'range', 'rt-route':'route', 'rt-sort':'sort', 'rt-show':'show' }[t.id];
  if(rtk){ ui.RT[rtk] = t.value; render(true); return; }
  if(t.dataset.bind){
    setPath(t.dataset.bind, t.value);
    if(t.dataset.autofill){ // result picked: prefill the quiet results
      const xid = t.dataset.autofill, f = ui.form[xid], a = accOf((S.actions.find(z => z.id === xid)||{}).account) || {};
      const who = a.contact ? ' for '+a.contact : '';
      const auto = f.result === 'voicemail' ? 'Left a voicemail'+who+'.' : f.result === 'noanswer' ? 'Called'+(a.contact?' '+a.contact:'')+', no answer.' : '';
      if(auto && (!f.resultNote.trim() || f.resultNote === f._auto)){ f.resultNote = auto; f._auto = auto; }
      render(true); return;
    }
    if(t.dataset.rerender || /^(next\.[^.]+\.type)$/.test(t.dataset.bind) || t.dataset.acmeet) render(true);
    return;
  }
  if(t.dataset.df){ // deal field
    const id = t.dataset.id, k = t.dataset.df, d = dealOf(id); let v = t.value; if(!d) return;
    if(k === 'stage'){ await setStage(id, v); return; }
    if(k === 'value'){ const n = parseMoney(v); if(isNaN(n)){ toast('Enter a dollar amount, like 12500.'); render(true); return; } if(n === dval(d)) return; await w(() => upd('deals', id, { value:n }), 'Value saved'); render(true); return; }
    if(k === 'probability'){ const raw = String(v).trim(); const data = raw === '' ? { probability:STAGE_PROB[d.stage], probAuto:true } : { probability:Math.max(0, Math.min(100, parseInt(raw, 10) || 0)), probAuto:false }; await w(() => upd('deals', id, data), 'Saved'); render(true); return; }
    if(k === 'margin'){ const n = parseMargin(v); if(Number.isNaN(n)){ toast('Margin is a percent from 0 to 100.'); render(true); return; } if(n === (marginOf(d) == null ? '' : marginOf(d))) return; await w(() => upd('deals', id, { margin:n }), n !== '' && n < MARGIN_MIN ? 'Saved · under '+MARGIN_MIN+'% margin' : 'Saved'); render(true); return; }
    if(k === 'title' && !String(v).trim()){ toast('The deal needs a name.'); render(true); return; }
    await w(() => upd('deals', id, { [k]: String(v).trim() }), 'Saved'); render(true); return;
  }
  if(t.dataset.af){ // account field
    const id = t.dataset.id, k = t.dataset.af; let v = t.value;
    if(k === 'name' && !v.trim()){ toast('The account needs a name.'); render(true); return; }
    if(k === 'dealValue'){
      const raw = String(v).replace(/[$,\s]/g, ''), n = parseFloat(raw);
      if(raw && !(n >= 0)){ toast('Enter a dollar amount, like 12500.'); render(true); return; }
      const val = raw ? Math.round(n * 100) / 100 : 0;
      if(val === (Number((accOf(id)||{}).dealValue) || 0)){ render(true); return; }
      await w(() => upd('accounts', id, { dealValue:val, dealDate:val ? today() : '' }), val ? 'Deal set to '+money(val) : 'Deal cleared'); render(true); return;
    }
    await w(() => upd('accounts', id, { [k]: typeof v === 'string' ? v.trim() : v }), 'Saved');
    return;
  }
  if(t.dataset.xf){ // open action field
    const id = t.dataset.id, k = t.dataset.xf, v = t.value;
    if((k === 'due' || k === 'description') && !String(v).trim()){ toast('That field is required.'); render(true); return; }
    if(k === 'type'){ // switching to or from the AI draft action
      const x = S.actions.find(z => z.id === id), data = { type:v };
      let msg = v === 'autodraft' ? 'Now an AI draft. Write the email prompt, then tap Draft email.' : 'Saved';
      if(v === 'autodraft') data.due = ''; else if(x && !x.due) data.due = today();
      const ac = x && accOf(x.account), nr = v === 'visit' && ac ? nextOnRoute(ac) : null;
      if(nr){ data.due = nr.d; msg = 'Visit set for the next '+nr.r.name+' run · '+dayMD(nr.d); }
      await w(() => upd('actions', id, data), msg);
      render(true); return;
    }
    await w(() => upd('actions', id, { [k]: String(v).trim() }), 'Saved');
    return;
  }
});
document.addEventListener('toggle', (e) => { if(e.target.id === 'kbd') lsSet('crm2-kb', e.target.open ? '1' : '0'); if(e.target.id === 'agingd') ui.R.agingOpen = e.target.open; if(e.target.id === 'histd') lsSet('crm2-hist', e.target.open ? '1' : '0'); if(e.target.id === 'fdet') ui.fieldsOpen = e.target.open; if(e.target.id === 'routep') ui.routeOpen = e.target.open; }, true);
let dragId = '';
document.addEventListener('dragstart', (e) => { if(RO){ e.preventDefault(); return; } const c = e.target.closest && e.target.closest('.dcard[data-deal]'); if(!c) return; dragId = c.dataset.deal; c.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch(err){} });
document.addEventListener('dragend', (e) => { document.querySelectorAll('.dragging,.over').forEach(el => el.classList.remove('dragging','over')); dragId = ''; down = false; });
document.addEventListener('dragover', (e) => { const z = e.target.closest && e.target.closest('[data-drop]'); if(!z || !dragId) return; e.preventDefault(); document.querySelectorAll('.over').forEach(el => { if(el !== z) el.classList.remove('over'); }); z.classList.add('over'); });
document.addEventListener('drop', async (e) => { const z = e.target.closest && e.target.closest('[data-drop]'); if(!z) return; e.preventDefault(); let id = dragId; try { id = e.dataTransfer.getData('text/plain') || id; } catch(err){} z.classList.remove('over'); dragId = ''; down = false; if(id) await setStage(id, z.dataset.drop); });
document.addEventListener('submit', (e) => { if(e.target.id === 'routeform'){ e.preventDefault(); generateRoute(); } });
function addTown(){ const el = $('rt-town'); if(!el || !ui.redit) return; const v = el.value.trim(); if(v && !ui.redit.towns.some(z => townKey(z) === townKey(v))) ui.redit.towns.push(v); render(true); const n = $('rt-town'); if(n) n.focus(); }
const sidAcct = (sid) => { if(sid.startsWith('new:')) return sid.slice(4); if(sid.startsWith('stop:')) return sid.split(':')[2]; return (S.actions.find(z => z.id === sid) || {}).account || ''; };
let sDrag = '';
document.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('[data-sdrag]'); if(!c || RO || ui.page !== 'route') return; sDrag = c.dataset.sdrag; c.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', 'stop:'+sDrag); e.dataTransfer.effectAllowed = 'move'; } catch(err){} });
document.addEventListener('dragover', (e) => { if(!sDrag) return; const z = e.target.closest && e.target.closest('[data-sdrop]'); if(!z) return; e.preventDefault(); document.querySelectorAll('.over').forEach(el => { if(el !== z) el.classList.remove('over'); }); z.classList.add('over'); });
document.addEventListener('drop', async (e) => { if(!sDrag) return; const z = e.target.closest && e.target.closest('[data-sdrop]'); const id = sDrag; sDrag = ''; down = false; document.querySelectorAll('.over,.dragging').forEach(el => el.classList.remove('over','dragging')); if(!z) return; e.preventDefault(); e.stopPropagation();
  const r = routeById(ui.rid); if(!r) return; const run = buildRun(r, ui.rdate); if(!run.live) return; const target = z.dataset.sdrop;
  if(target === 'pending'){ await runPatch(r, run.D, d => { const bu = new Set(d.bumped || []), ad = new Set(d.added || []); ad.delete(id); bu.add(id); d.bumped = [...bu]; d.added = [...ad]; d.order = (d.order || []).filter(x => x !== id); return d; }); render(true); return; }
  const ids = run.plan.map(c => c.a.id), was = ids.includes(id); const list = ids.filter(x => x !== id); let at = target === 'end' ? list.length : list.indexOf(target); if(at < 0) at = list.length; list.splice(at, 0, id);
  await runPatch(r, run.D, d => { d.order = list; if(!was){ const ad = new Set(d.added || []), bu = new Set(d.bumped || []); ad.add(id); bu.delete(id); d.added = [...ad]; d.bumped = [...bu]; } return d; }); render(true); });
document.addEventListener('dragend', () => { sDrag = ''; });
document.addEventListener('keydown', (e) => {
  if((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-a]') && e.target === document.activeElement){ e.preventDefault(); e.target.click(); return; }
  if(e.key === 'Enter' && e.target.id === 'rt-town'){ e.preventDefault(); addTown(); return; }
  if((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card[data-open],.mrow[data-open]') && e.target === document.activeElement){ e.preventDefault(); go('profile', e.target.dataset.open); }
  if(e.key === 'Escape' && (ui.sheet || ui.fsheet || ui.pop || ui.modal || ui.deal || ui.help || ui.redit || ui.opsRep)){ if(ui.modal) ui.modal = null; else if(ui.deal && ui.opsRep) ui.deal = null; else { ui.sheet = false; ui.fsheet = false; ui.pop = null; ui.deal = null; ui.help = false; ui.redit = null; ui.opsRep = null; } render(true); }
  if((e.key === 'Enter' || e.key === ' ') && e.target.matches('.dcard[data-deal]')){ e.preventDefault(); ui.deal = { id:e.target.dataset.deal }; render(true); }
});
document.addEventListener('click', async (e) => {
  const t = e.target;
  if(ui.pop && !t.closest('.pop,[data-pop]')){ ui.pop = null; render(true); if(!t.closest('[data-open],[data-a],[data-go],[data-sort],[data-day],[data-metric]')) return; }
  const inf = t.closest('.info[title]');
  if(inf){ e.preventDefault(); toast(inf.getAttribute('title')); return; }
  const hb = t.closest('[data-heat]');
  if(hb){ e.preventDefault(); e.stopPropagation(); const hx = S.actions.find(z => z.id === hb.dataset.heat); if(hx){ const h = heatOf(hx); toast(h.label+' '+h.s+' · '+h.why); } return; }
  const cv = t.closest('[data-copyval]');
  if(cv){ e.preventDefault(); copyVal(cv.dataset.copyval, cv.dataset.copylabel); return; }
  const so = t.closest('[data-sort]');
  if(so){ const k = so.dataset.sort, s = ui.A.sort; ui.A.sort = s.key === k ? { key:k, dir:-s.dir } : { key:k, dir:1 }; saveA(); render(true); return; }
  const po = t.closest('[data-pop]');
  if(po){ ui.pop = ui.pop === po.dataset.pop ? null : po.dataset.pop; render(true); return; }
  const fa = t.closest('[data-fall],[data-fnone]');
  if(fa){ const k = fa.dataset.fall || fa.dataset.fnone, key = k === 'type' ? 'types' : 'status'; ui.A[key] = fa.dataset.fall ? null : []; ui.A.limit = 150; render(true); return; }
  const ut = t.closest('[data-untag]');
  if(ut){ const k = ut.dataset.untag; if(k === 'types') ui.A.types = null; else if(k === 'status') ui.A.status = ['open']; else if(k === 'q') ui.A.q = ''; ui.A.limit = 150; render(true); return; }
  const dg = t.closest('[data-deal]');
  if(dg && !t.closest('.dsheet')){ ui.deal = { id:dg.dataset.deal }; render(true); return; }
  const dt_ = t.closest('[data-dtab]');
  if(dt_){ ui.D.tab = dt_.dataset.dtab; ui.D.stage = ''; render(true); return; }
  const sg_ = t.closest('[data-stagego]');
  if(sg_){ ui.D = { q:'', service:'all', source:'all', attn:false, stage:sg_.dataset.stagego, tab:'open' }; go('deals', null, true); return; }
  const dgo = t.closest('[data-dgo]');
  if(dgo){ const k = dgo.dataset.dgo; ui.D = { q:'', service:'all', source:'all', attn:false, stage:'', tab:(k === 'won' || k === 'won90') ? 'won' : 'open' }; go('deals', null, true); return; }
  const gl = t.closest('[data-goal]');
  if(gl){ ui.acctF = { q:'', type:'all', rel:'all', show:'all', seg:'all', goal:gl.dataset.goal }; ui.sel.clear(); go('accounts', null, true); return; }
  const rp = t.closest('[data-rp]');
  if(rp){ ui.R.preset = rp.dataset.rp; if(rp.dataset.rp === 'custom'){ const cur = rangeOf(Object.assign({}, ui.R, { preset:'mtd' })); if(!ui.R.from){ ui.R.from = cur[0]; ui.R.to = cur[1]; } } saveR(); render(true); return; }
  const ibx = t.closest('[data-ibx]');
  if(ibx){ ui.inboxTab = ibx.dataset.ibx; render(true); return; }
  const dtl = t.closest('[data-dtl]');
  if(dtl){ ui.R.detail = dtl.dataset.dtl; render(true); return; }
  const fd = t.closest('[data-a="fold-acct"],[data-a="fold-rt"]');
  if(fd){ if(fd.dataset.a === 'fold-acct') ui.foldAcct = !ui.foldAcct; else ui.foldRt = !ui.foldRt; render(true); return; }
  const dy = t.closest('[data-day]');
  if(dy){ ui.A.day = dy.dataset.day; ui.A.limit = 150; render(true); return; }
  const mt = t.closest('[data-metric]');
  if(mt){ applyMetric(mt.dataset.metric); return; }
  const cp = t.closest('[data-copy]');
  if(cp){ const el = $(cp.dataset.copy); if(!el) return; const text = el.textContent;
    const sel = () => { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Text selected. Copy it from the menu.'); };
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => toast('Copied'), sel); else sel();
    return; }
  const rsb = t.closest('[data-res]');
  if(rsb){ const sid = rsb.dataset.sid, f = acState(sid); f.result = f.result === rsb.dataset.res ? '' : rsb.dataset.res;
    const x = S.actions.find(z => z.id === sid), ac = accOf(sidAcct(sid)) || {}, who = ac.contact ? ' for '+ac.contact : '';
    const auto = f.result === 'voicemail' ? 'Left a voicemail'+who+'.' : f.result === 'noanswer' ? 'Called'+(ac.contact ? ' '+ac.contact : '')+', no answer.' : '';
    if(auto && (!String(f.note).trim() || f.note === f._auto)){ f.note = auto; f._auto = auto; } else if(!auto && f._auto && f.note === f._auto){ f.note = ''; f._auto = ''; }
    if(x && f.result) suggestNext(f, x, f.result);
    render(true); return; }
  const ntb = t.closest('[data-ntype]');
  if(ntb){ const sid = ntb.dataset.sid, f = acState(sid); f.ntype = ntb.dataset.ntype; f._nt = true; if(f.ntype === 'visit' && !f._dt){ const nr = nextOnRoute(accOf(sidAcct(sid)) || {}); if(nr) f.ndue = nr.d; } render(true); return; }
  const gac = t.closest('[data-go-acct]');
  if(gac){ e.preventDefault(); go('profile', gac.dataset.goAcct); return; }
  const g = t.closest('[data-go]');
  if(g){ e.preventDefault(); go(g.dataset.go); return; }
  const b = t.closest('[data-a]');
  if(b){
    const a = b.dataset.a, id = b.dataset.id;
    if(a === 'ac-toggle'){ if(t.closest('input,select,textarea,a,label,button:not([data-a="ac-toggle"])')) return; ui.ac = ui.ac.open === id ? { open:'', mode:'' } : { open:id, mode:'' }; render(true); return; }
    if(a === 'ac-do' || a === 'stop-do'){ ui.ac = { open:id, mode:'do' }; render(true); return; }
    if(a === 'ac-edit'){ ui.ac = { open:id, mode:'edit' }; render(true); return; }
    if(a === 'ac-edit-done'){ ui.ac = { open:id, mode:'' }; render(true); return; }
    if(a === 'ac-cancel'){ delete ui.acf[id]; ui.ac = { open:id, mode:'' }; render(true); return; }
    if(a === 'ac-save' || a === 'nn-save'){ await acComplete(id, 'next'); return; }
    if(a === 'ac-later'){ await acComplete(id, 'later'); return; }
    if(a === 'ac-loop'){ await acComplete(id, 'loop'); return; }
    if(a === 'new-save'){ await saveNewAction(id); return; }
    if(a === 'new-cancel'){ delete ui.next[id]; delete ui.acf['new:'+id]; render(true); return; }
    if(a === 'stop-mv'){ const r = routeById(ui.rid); if(!r) return; const run = buildRun(r, ui.rdate); if(!run.live) return; const ids = run.plan.map(c => c.a.id), i = ids.indexOf(b.dataset.id), j = i + Number(b.dataset.dir); if(i < 0 || j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; await runPatch(r, run.D, d => { d.order = ids; return d; }); render(true); return; }
    if(a === 'use-run-x'){ await w(() => upd('actions', b.dataset.id, { due:b.dataset.d }), 'Moved to the route run · '+dayMD(b.dataset.d)); render(true); return; }
    if(a === 'use-run'){ const f = acState(b.dataset.sid); f.ndue = b.dataset.d; f._dt = true; render(true); return; }
    if(a === 'stop-save'){ await stopComplete(b.dataset.r, b.dataset.d, id); return; }
    if(a === 'stop-bump' || a === 'stop-add'){ const r = routeById(b.dataset.r); if(!r) return; const add = a === 'stop-add'; const ok = await runPatch(r, b.dataset.d, d => { const bu = new Set(d.bumped || []), ad = new Set(d.added || []); if(add){ bu.delete(id); ad.add(id); } else { ad.delete(id); bu.add(id); } d.bumped = [...bu]; d.added = [...ad]; d.order = (d.order || []).filter(z => z !== id); return d; }); if(ok){ ui.ac = { open:'', mode:'' }; toast(add ? 'Added to this run' : 'Moved to Pending. It comes up on the next run.'); } render(true); return; }
    if(a === 'run-skip' || a === 'run-unskip'){ const r = routeById(b.dataset.r); if(!r) return; const sk = a === 'run-skip', D = b.dataset.d; const ok = await runPatch(r, D, d => { d.skipped = sk; return d; }); if(ok) toast(sk ? 'Run skipped. Its stops come up on the next run.' : 'Run is back on', sk ? async () => { await runPatch(r, D, d => { d.skipped = false; return d; }); render(true); } : null); render(true); return; }
    if(a === 'run-opt'){ const r = routeById(b.dataset.r); if(!r) return; const run = buildRun(r, b.dataset.d); const ord = optimize(run.plan, run.start.place).map(c => c.a.id); if(await runPatch(r, run.D, d => { d.order = ord; return d; })) toast('Stops ordered by distance'); render(true); return; }
    if(a === 'run-go'){ if(b.dataset.d){ ui.rdate = b.dataset.d; ui.ac = { open:'', mode:'' }; render(true); } return; }
    if(a === 'open-route'){ ui.rdate = b.dataset.d || ''; go('route', id); return; }
    if(a === 'rb-toggle'){ if(ui.rbOpen.has(id)) ui.rbOpen.delete(id); else ui.rbOpen.add(id); render(true); return; }
    if(a === 'unrouted'){ ui.unOpen = !ui.unOpen; render(true); return; }
    if(a === 'rt-new'){ ui.redit = routeForm(null); render(true); return; }
    if(a === 'rt-edit'){ ui.redit = routeForm(routeById(id)); render(true); return; }
    if(a === 'rt-close'){ ui.redit = null; render(true); return; }
    if(a === 'rt-save'){ await saveRoute(); return; }
    if(a === 'rt-del'){ const r = routeById(id); if(!r) return; confirmDelete('Delete '+r.name+'?', 'The route and its run plans are removed. Accounts and their logs stay; they just won’t be on this route. It can’t be undone.', () => deleteRoute(id)); return; }
    if(a === 'rt-set'){ if(ui.redit){ ui.redit[b.dataset.k] = b.dataset.v; render(true); } return; }
    if(a === 'rt-dow'){ const f = ui.redit; if(!f) return; const want = +b.dataset.v; let d = f.nextRun || today(); for(let i = 0; i < 7 && pd(d).getDay() !== want; i++) d = addDays(d, 1); f.nextRun = d; render(true); return; }
    if(a === 'rt-town-add'){ addTown(); return; }
    if(a === 'rt-town-x'){ if(ui.redit){ ui.redit.towns = ui.redit.towns.filter(z => z !== b.dataset.v); render(true); } return; }
    if(a === 'sug-save'){ await saveSuggestion(); return; }
    if(a === 'backup'){ await exportBackup(); return; }
    if(a === 'sheet'){ ui.sheet = true; render(true); return; }
    if(a === 'sheet-close'){ ui.sheet = false; render(true); return; }
    if(a === 'back'){ go(ui.prev || 'actions', null, true); return; }
    if(a === 'pop-close'){ ui.pop = null; render(true); return; }
    if(a === 'fsheet'){ ui.fsheet = true; render(true); return; }
    if(a === 'fsheet-close'){ ui.fsheet = false; render(true); return; }
    if(a === 'freset'){ clearFilters(); ui.A.sort = { key:'date', dir:1 }; saveA(); render(true); return; }
    if(a === 'fclear'){ clearFilters(); render(true); return; }
    if(a === 'goal-clear'){ ui.acctF.goal = ''; ui.acctF.show = 'active'; render(true); return; }
    if(a === 'act-toggle'){ const exp = b.getAttribute('aria-expanded') === 'true'; if(exp){ ui.actOpen.delete(id); ui.actShut.add(id); } else { ui.actShut.delete(id); ui.actOpen.add(id); } render(true); return; }
    if(a === 'add-action'){ ui.next[id] = { type:'call', description:'', due:today(), after:'' }; delete ui.acf['new:'+id]; render(true); return; }
    if(a === 'deal-new'){ const ac = id ? accOf(id) : null; ui.dealForm = { account:id || '', accountName:'', title:'', value:'', margin:'', dealType:ac ? (relOf(ac) === 'Customer' ? 'existing' : 'new') : '', stage:'lead', probability:'', expectedClose:'', service:'', stProject:'', notes:'' }; ui.deal = { new:true }; render(true); return; }
    if(a === 'deal-close'){ ui.deal = null; ui.dealForm = null; render(true); return; }
    if(a === 'ops-open'){ ui.opsRep = { owner:'all', edit:false, ownersText:null }; ui.deal = null; render(true); return; }
    if(a === 'ops-close'){ ui.opsRep = null; render(true); return; }
    if(a === 'ops-copy'){ copyVal(opsText(ui.opsRep && ui.opsRep.owner), 'Operations report'); return; }
    if(a === 'ops-pdf'){ const o = ui.opsRep && ui.opsRep.owner; await savePdf(() => buildOpsPdf(o), opsFileName(o)); return; }
    if(a === 'ops-owners-edit'){ ui.opsRep.edit = true; ui.opsRep.ownersText = opsOwners().join('\n'); render(true); return; }
    if(a === 'ops-owners-cancel'){ ui.opsRep.edit = false; ui.opsRep.ownersText = null; render(true); return; }
    if(a === 'ops-owners-save'){ await saveOpsOwners(); return; }
    if(a === 'deal-create'){
      const f = ui.dealForm; if(!f) return;
      if(!f.account && f.accountName){ const hit = S.accounts.find(x => x.name.toLowerCase() === f.accountName.trim().toLowerCase()) || S.accounts.find(x => norm(x.name) === norm(f.accountName)); if(hit) f.account = hit.id; }
      if(!f.account){ toast('Pick an account from the list.'); return; }
      if(!String(f.title||'').trim()){ toast('Give the deal a name.'); return; }
      if(isNaN(parseMoney(f.value))){ toast('Enter a dollar amount, like 12500.'); return; }
      if(Number.isNaN(parseMargin(f.margin))){ toast('Margin is a percent from 0 to 100.'); return; }
      const nid = await createDeal(f); if(nid){ toast('Deal created'); ui.deal = { id:nid }; ui.dealForm = null; render(true); } return;
    }
    if(a === 'deal-won'){ const d = dealOf(ui.deal && ui.deal.id); if(!d) return; if(!(dval(d) > 0)){ toast('Enter the value first, then mark it won.'); return; } if(await closeDeal(d.id, 'won')) render(true); return; }
    if(a === 'deal-lost'){ ui.deal.losing = true; ui.deal.lostReason = ''; render(true); return; }
    if(a === 'deal-lost-cancel'){ ui.deal.losing = false; render(true); return; }
    if(a === 'deal-lost-ok'){ const d = dealOf(ui.deal.id); if(d && await closeDeal(d.id, 'lost', ui.deal.lostReason)){ ui.deal.losing = false; render(true); } return; }
    if(a === 'deal-reopen'){ const d = dealOf(ui.deal.id); if(!d) return; await w(() => upd('deals', d.id, { status:'open', wonDate:'', lostDate:'', closedDate:'', lostReason:'', probability:d.probAuto === false ? d.probability : STAGE_PROB[d.stage], history:(d.history||[]).concat([{ status:'open', date:today() }]) }), 'Deal reopened'); render(true); return; }
    if(a === 'deal-del'){ const d = dealOf(ui.deal.id); if(!d) return; confirmDelete('Delete this deal?', (d.title||'Deal')+' ('+money(dval(d))+') for '+accName(d)+' is removed permanently, including from the funnel and won totals. Its actions and logs stay. It can’t be undone.', async () => { const linked = S.actions.filter(x => x.deal === d.id); const ok = await w(async () => { for(const x of linked) await upd('actions', x.id, { deal:'' }); await del('deals', d.id); }); if(ok){ ui.deal = null; toast('Deal deleted'); render(true); } }); return; }
    if(a === 'deal-add-action'){ const d = dealOf(ui.deal.id); if(!d) return; delete ui.acf['new:'+d.account]; ui.next[d.account] = { type:'call', description:'', due:today(), after:'', deal:d.id }; ui.deal = null; go('profile', d.account); return; }
    if(a === 'deal-attn'){ ui.D.attn = !ui.D.attn; render(true); return; }
    if(a === 'deal-stage-clear'){ ui.D.stage = ''; render(true); return; }
    if(a === 'dp-skip'){ delete ui.dealPrompt[id]; render(true); return; }
    if(a === 'dp-save'){ await saveDealPrompt(id); return; }
    if(a === 'skip-next'){ delete ui.next[id]; render(true); return; }
    if(a === 'more-rows'){ ui.A.limit += 150; render(true); return; }
    if(a === 'modal-cancel'){ ui.modal = null; ui.modalFn = null; render(true); return; }
    if(a === 'modal-ok'){ const fn = ui.modalFn; ui.modal = null; ui.modalFn = null; render(true); if(fn) await fn(); return; }
    if(a === 'del-acct'){ askDeleteAccounts([id]); return; }
    if(a === 'del-act'){ askDeleteAction(id); return; }
    if(a === 'del-draft'){ askDeleteDraft(id); return; }
    if(a === 'del-bulk'){ askDeleteAccounts([...ui.sel]); return; }
    if(a === 'sel-clear'){ ui.sel.clear(); render(true); return; }
    if(a === 'sel-all'){ const on = ui.acctRows.length && ui.acctRows.every(z => ui.sel.has(z)); ui.acctRows.forEach(z => on ? ui.sel.delete(z) : ui.sel.add(z)); render(true); return; }
    if(a === 'newlog-any-go'){ ui.newLog = { account:'', accountName:'', type:'call', date:today(), result:'', note:'', inbound:false }; render(true); window.scrollTo(0, 0); return; }
    if(a === 'st-back'){ ui.stv = false; try { history.replaceState(null, '', '#actions'); } catch(e){} render(true); window.scrollTo(0, 0); return; }
    if(a === 'asel-all'){ const on = ui.aRows.length && ui.aRows.every(z => ui.asel.has(z)); ui.aRows.forEach(z => on ? ui.asel.delete(z) : ui.asel.add(z)); render(true); return; }
    if(a === 'asel-clear'){ ui.asel.clear(); render(true); return; }
    if(a === 'asel-pdf'){ if(ui.asel.size){ const ids = [...ui.asel]; await savePdf(() => buildActionsPdf(ids), 'Actions '+today()+'.pdf'); } return; }
    if(a === 'pdf-dash'){ await savePdf(buildDashPdf, dashFileName()); return; }
    if(a === 'help'){ ui.help = true; ui.deal = null; ui.sheet = false; render(true); return; }
    if(a === 'help-close'){ ui.help = false; render(true); return; }
    if(a === 'log'){ b.disabled = true; await doLog(id, false); return; }
    if(a === 'complete' || a === 'complete-now'){
      if(ui.armed !== 'complete:'+id){ ui.armed = 'complete:'+id; render(true); setTimeout(() => { if(ui.armed === 'complete:'+id){ ui.armed = ''; render(); } }, 4000); return; }
      if(a === 'complete'){ const f = ui.form[id]; if(!f || !f.result){ ui.armed = ''; if(f) f._tried = true; render(true); toast('Pick the result first so the history shows how it ended.'); return; } await doLog(id, true); }
      else await completeAccount(id);
      return;
    }
    if(a === 'save-next'){ await saveNext(id, b.dataset.draft === '1'); return; }
    if(a === 'reopen'){ await reopen(id); return; }
    if(a === 'refresh'){ await research('refresh', { account:id, accountName:(accOf(id)||{}).name||'' }); return; }
    if(a === 'draft'){
      let x = S.actions.find(z => z.id === id); if(!x) return;
      const ta = document.querySelector('textarea[data-xf="description"][data-id="'+id+'"]');
      const desc = ta ? ta.value.trim() : String(x.description||'').trim();
      if(!desc){ toast('Write the email prompt first.'); return; }
      if(desc !== x.description){ const ok = await w(() => upd('actions', id, { description:desc })); if(!ok) return; x = S.actions.find(z => z.id === id); }
      draftEmail(x); return;
    }
    if(a === 'newlog'){ ui.newLog = { account:id, type:'call', date:today(), result:'', note:'', inbound:false }; render(true); return; }
    if(a === 'newlog-any'){ ui.newLog = { account:'', accountName:'', type:'call', date:today(), result:'', note:'', inbound:false }; render(true); return; }
    if(a === 'log-edit'){ const x = S.actions.find(z => z.id === id); if(!x) return; ui.newLog = { edit:id, account:x.account, _acct:x.account, type:x.type, date:x.doneDate || today(), result:x.result || '', note:x.resultNote || '', inbound:!!x.inbound, contact:x.contact || '', deal:x.deal || '' }; render(true); return; }
    if(a === 'newlog-cancel'){ ui.newLog = null; render(true); return; }
    if(a === 'newlog-save'){ await saveNewLog(); return; }
    if(a === 'logged' || a === 'unlogged'){ await markLogged(b.dataset.ids.split(','), a === 'logged'); return; }
    if(a === 'newacct'){ ui.newAcct = ui.newAcct ? null : { name:'', accountType:'customer', relationship:'Prospect', contact:'', phone:'', email:'', address:'', segments:[], due:today() }; render(true); return; }
    if(a === 'newacct-cancel'){ ui.newAcct = null; render(true); return; }
    if(a === 'newacct-save'){ await createAccount(); return; }
    if(a === 'sent'){ if(ui.armed !== 'sent:'+id){ ui.armed = 'sent:'+id; render(true); setTimeout(() => { if(ui.armed === 'sent:'+id){ ui.armed=''; render(); } }, 4000); return; } await markSent(id); return; }
    if(a === 'acct-reviewed'){ await w(() => upd('accounts', id, { needsReview:false, reviewNotes:'' }), 'Marked reviewed'); return; }
    if(a === 'log-reviewed'){ await w(() => upd('actions', id, { needsReview:false, reviewNotes:'' }), 'Marked reviewed'); return; }
    if(a === 'item-reviewed'){ await w(() => upd('review', id, { status:'done', doneAt:today() }), 'Marked reviewed'); return; }
    if(a === 'editgoals'){ ui.editGoals = !ui.editGoals; ui.goalDraft = null; render(true); return; }
    if(a === 'savegoals'){ await saveGoals(); return; }
  }
  const o = t.closest('[data-open]');
  if(o && !t.closest('a,button:not([data-open]),input,select,textarea,summary')){ go('profile', o.dataset.open); return; }
  if(o && t.closest('button[data-open]')){ go('profile', o.dataset.open); }
});
