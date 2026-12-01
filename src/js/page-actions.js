// ---------- ACTIONS ----------
const isAI = (x) => !!x && x.type === 'autodraft';
const draftFor = (x) => S.drafts.find(d => d.actionId === x.id && d.status !== 'sent');
function dateOf(x){ return x.status === 'done' ? (x.doneDate || '') : (x.due || (isAI(x) ? today() : '')); }
function actionRows(){ return S.actions.filter(x => (x.status === 'open' && !(accOf(x.account)||{}).closed) || x.status === 'done'); }
function statusKey(x){ return x.status === 'open' ? 'open' : (x.result || 'discussion'); }
const STATUS_OPTS = [['open','Open (not logged)']].concat(Object.entries(RESULTS));
function inDay(x, day, t){
  if(day === 'all') return true;
  if(day === 'hot') return isHot(x);
  const d = dateOf(x), open = x.status === 'open';
  if(day === 'today') return open ? (!!d && d <= t) : d === t;
  if(day === 'overdue') return open && !!x.due && x.due < t;
  if(day === 'later') return d > addDays(t, 6);
  return d === day;
}
function passes(x, A, q){
  return (A.types === null || A.types.includes(x.type))
    && (A.status === null || A.status.includes(statusKey(x)))
    && (!q || accName(x).toLowerCase().includes(q));
}
const SORTS = {
  heat: x => x.status === 'open' ? 1000 - heatOf(x).s : 2000,
  date: x => dateOf(x) || '9999-99-99',
  account: x => accName(x).toLowerCase(),
  type: x => TYPES[x.type] || '',
  action: x => String(x.status === 'done' ? x.resultNote : x.description || '').toLowerCase(),
  contact: x => String((accOf(x.account)||{}).contact || '').toLowerCase(),
  status: x => x.status === 'open' ? '0'+(x.due||'') : '1'+(RESULTS[x.result]||'')
};
function sortRows(rows){
  const s = ui.A.sort, f = SORTS[s.key] || SORTS.date;
  return rows.sort((a, b) => { const va = f(a), vb = f(b); return ((va < vb ? -1 : va > vb ? 1 : 0) * s.dir) || (dateOf(a)||'').localeCompare(dateOf(b)||'') || accName(a).localeCompare(accName(b)); });
}
const statusDefault = (A) => !!(A.status && A.status.length === 1 && A.status[0] === 'open');
function filterTags(){
  const A = ui.A, tags = [];
  if(A.types !== null) tags.push(['types', 'Type: '+(A.types.length ? A.types.map(k => TYPES[k]).join(', ') : 'none picked')]);
  if(!statusDefault(A)) tags.push(['status', 'Status: '+(A.status === null ? 'everything' : A.status.length ? A.status.map(k => k === 'open' ? 'Open' : RESULTS[k]).join(', ') : 'none picked')]);
  if(A.q.trim()) tags.push(['q', 'Search: “'+A.q.trim()+'”']);
  return tags;
}
function filtersOn(){ return filterTags().length; }
function dayText(day){ return day === 'hot' ? 'hot this week' : day === 'today' ? 'due today or overdue' : day === 'overdue' ? 'overdue' : day === 'later' ? 'due after next week' : day === 'all' ? 'on any day' : 'due '+dayMD(day); }
function applyMetric(k){
  const A = ui.A;
  if(k === 'st'){ ui.la = { from:'', to:'', q:'', showLogged:false }; ui.inboxTab = 'st'; go('inbox'); return; }
  A.status = ['open']; A.types = null; A.q = ''; A.limit = 150; ui.pop = null;
  if(k === 'overdue') A.day = 'overdue';
  else if(k === 'today') A.day = 'today';
  else if(k === 'hot') A.day = 'hot';
  else if(k === 'calls'){ A.day = 'today'; A.types = ['call','estimate']; }
  else if(k === 'visits'){ A.day = 'today'; A.types = ['visit']; }
  else if(k === 'ai'){ A.day = 'all'; A.types = ['autodraft']; }
  else if(k === 'nn' || k === 'route'){ A.day = 'today'; }
  if(ui.page !== 'actions') go('actions', null, true); else render(true);
}
function todayStats(){
  const t = today(), lo = liveOpen();
  return {
    overdue: lo.filter(x => x.due && x.due < t).length,
    dueToday: lo.filter(x => x.due === t).length,
    done: allLogs().filter(x => x.doneDate === t && !x.inbound).length,
    calls: lo.filter(x => (x.type === 'call' || x.type === 'estimate') && x.due && x.due <= t).length,
    visits: lo.filter(x => x.type === 'visit' && x.due === t).length,
    visitsDue: lo.filter(x => x.type === 'visit' && x.due && x.due <= t).length,
    ai: lo.filter(isAI).length,
    aiReady: lo.filter(x => isAI(x) && draftFor(x)).length,
    st: new Set(stQueue().map(x => x.account)).size
  };
}
function statusCell(x){
  if(x.status === 'done') return '<span class="chip'+(x.result==='won'?' ok':x.result==='lost'?' late':'')+'">'+esc(RESULTS[x.result]||'Logged')+'</span>';
  if(isAI(x)) return draftFor(x) ? '<span class="chip ai">Draft ready</span>' : '<span class="chip ai-soft">Needs draft</span>';
  return dueChip(x.due);
}
function phoneBtn(ph){ return ph ? '<button type="button" class="btn ghost sm copyph" data-copyval="'+esc(ph)+'" data-copylabel="Phone number" title="Copy phone number">'+ic('copy')+'<span class="mono">'+esc(ph)+'</span></button>' : '<span class="muted">—</span>'; }
function popHtml(k){
  const opts = k === 'type' ? Object.entries(TYPES) : STATUS_OPTS;
  const cur = k === 'type' ? ui.A.types : ui.A.status;
  return '<div class="pop" role="dialog" aria-label="Filter"><div class="pop-h"><button type="button" class="linkb" data-fall="'+k+'">Select all</button><button type="button" class="linkb" data-fnone="'+k+'">Clear</button></div>'
    + opts.map(([v,l]) => '<label class="pop-o"><input type="checkbox" data-ft="'+k+'" value="'+esc(v)+'"'+(cur === null || cur.includes(v) ? ' checked' : '')+'><span>'+esc(l)+'</span></label>').join('')
    + '<div class="pop-f"><button type="button" class="btn sm" data-a="pop-close">Done</button></div></div>';
}
function thBtn(key, label, filterKey){
  const s = ui.A.sort, on = s.key === key;
  let f = '';
  if(filterKey){
    const active = filterKey === 'type' ? ui.A.types !== null : !(ui.A.status && ui.A.status.length === 1 && ui.A.status[0] === 'open');
    f = '<button type="button" class="fbtn'+(active?' on':'')+'" data-pop="'+filterKey+'" aria-label="Filter '+label+'" aria-expanded="'+(ui.pop===filterKey)+'">'+ic('filter')+'</button>'+(ui.pop === filterKey ? popHtml(filterKey) : '');
  }
  return '<th'+(on?' aria-sort="'+(s.dir>0?'ascending':'descending')+'"':'')+'><div class="thw"><button type="button" class="thb" data-sort="'+key+'">'+label+'<span class="ar'+(on?' on':'')+'">'+(on ? (s.dir > 0 ? '▲' : '▼') : '▲▼')+'</span></button>'+f+'</div></th>';
}
function dayChips(base){
  const t = today(), A = ui.A;
  const n = (day) => base.filter(x => x.status === 'open' && inDay(x, day, t)).length;
  const items = [['hot','Hottest'],['overdue','Overdue'],['today','Today']];
  for(let i = 1; i <= 6; i++){ const d = addDays(t, i); items.push([d, (i === 1 ? 'Tomorrow' : DOW[pd(d).getDay()]+' '+pd(d).getDate())]); }
  items.push(['later','Later'], ['all','All']);
  const dsel = '<label class="days-sel"><span class="sr">Day</span><select class="inp" data-daysel="1" aria-label="Day">'+items.map(([k,l]) => { const c = k === 'all' ? '' : n(k); return '<option value="'+esc(k)+'"'+(A.day===k?' selected':'')+'>'+esc(l)+(c === '' ? '' : ' · '+c)+'</option>'; }).join('')+'</select></label>';
  return dsel+'<div class="days dchips" role="group" aria-label="Day">'+items.map(([k,l]) => { const c = k === 'all' ? '' : n(k); return '<button type="button" data-day="'+k+'" aria-pressed="'+(A.day===k)+'" class="'+(k==='overdue'&&c?'late':k==='hot'?'hotd':'')+'"><span>'+(k==='hot'?ic('flame'):'')+l+'</span>'+(c === '' ? '' : '<b>'+c+'</b>')+'</button>'; }).join('')+'</div>';
}
function statusBar(){
  const s = todayStats(), t = today(), vpd = Number(S.settings.visitsPerDay) || 8;
  const total = s.done + s.dueToday + s.overdue;
  const pct = total ? Math.round(s.done / total * 100) : 100;
  const seg = (n, cls, label) => n ? '<i class="'+cls+'" style="flex:'+n+'" title="'+label+': '+n+'"></i>' : '';
  const m = (key, icon, n, label, cls) => '<button type="button" class="met'+(cls?' '+cls:'')+'" data-metric="'+key+'">'+ic(icon)+'<b>'+n+'</b><span>'+label+'</span></button>';
  return '<section class="sbar" aria-label="Today at a glance">'
    + '<div class="sb-l"><div class="sb-date"><span>'+DOWL[pd(t).getDay()]+'</span><b>'+MON[pd(t).getMonth()]+' '+pd(t).getDate()+'</b></div>'
    + '<div class="sb-ring" style="--p:'+pct+'"><b>'+pct+'%</b><span>done</span></div></div>'
    + '<div class="sb-r"><div class="sb-line"><b>'+s.done+' done today</b><span class="dot-sep">·</span><span>'+s.dueToday+' still due today</span>'+(s.overdue ? '<span class="dot-sep">·</span><span class="bad">'+s.overdue+' overdue</span>' : '')+'</div>'
    + '<div class="seg3" role="img" aria-label="'+s.done+' done, '+s.dueToday+' due, '+s.overdue+' overdue">'+(total ? seg(s.done,'g','Done today')+seg(s.dueToday,'b','Still due today')+seg(s.overdue,'r','Overdue') : '<i class="g" style="flex:1"></i>')+'</div>'
    + heatGauge()
    + '<div class="mets">'
    + (needsNextRows().length ? m('nn','edit',needsNextRows().length,'Next step?','nnm') : '')
    + (() => { const rs = runsOn(t).filter(r => !r.skipped); const dn = rs.reduce((n, r) => n + r.done.length, 0), tot = rs.reduce((n, r) => n + r.done.length + r.plan.length, 0); return tot ? m('route','route',dn+' / '+tot,'Route stops') : ''; })()
    + m('hot','flame',liveOpen().filter(isHot).length,'Hottest','hotm')
    + m('overdue','today',s.overdue,'Overdue', s.overdue ? 'hot' : '')
    + m('calls','call',s.calls,'Calls to make')
    + m('visits','visit',s.visitsDue,'Visits · '+s.visits+'/'+vpd+' today')
    + m('ai','autodraft',s.ai,s.aiReady ? 'AI drafts · '+s.aiReady+' ready' : 'AI drafts','aim')
    + m('st','logs',s.st,'For ServiceTitan')
    + '</div></div></section>';
}
function routePanel(){
  const t = today(), day = ui.route.date || t, vpd = Number(S.settings.visitsPerDay) || 8;
  const have = liveOpen().filter(x => x.type === 'visit' && x.due === day).length;
  const gap = Math.max(0, vpd - have);
  const req = S.requests.filter(r => r.kind === 'route').sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
  return '<details class="panel routep" id="routep"'+(ui.routeOpen?' open':'')+'><summary class="row"><span class="chev">'+ic('chev')+'</span>'+ic('route')+'<h2>Generate route</h2><span class="muted" style="font-size:13.5px">'+have+' / '+vpd+' visits '+(day===t?'today':dayMD(day))+'</span><span class="info" tabindex="0" role="img" aria-label="About Generate route" title="Claude finds target leads near that day’s visits or the ZIP, adds each as an account and books a visit. Leave # of leads blank to fill the day to '+vpd+' visits.">i</span></summary>'
    + '<div style="display:grid;gap:10px;margin-top:12px"><form id="routeform" class="routef" novalidate>'
    + '<label class="fld"><span># of leads</span><input class="inp mono" id="r-count" type="number" min="1" max="10" placeholder="'+(gap || '')+'" value="'+esc(ui.route.count||'')+'"></label>'
    + '<label class="fld"><span>ZIP code</span><input class="inp mono" id="r-zip" inputmode="numeric" maxlength="5" placeholder="Auto" value="'+esc(ui.route.zip)+'"></label>'
    + '<label class="fld"><span>Day</span><input class="inp" type="date" id="r-date" value="'+esc(day)+'"></label>'
    + '<button class="btn" type="submit">'+ic('route')+'Generate route</button></form>'
    + (req ? reqLine(req, 'route') : '')+'</div></details>';
}
function pActions(){
  if(ui.stv) return stPage();
  const A = ui.A, t = today(), q = A.q.trim().toLowerCase();
  const base = actionRows().filter(x => !x.needsNext && passes(x, A, q));
  const hot = A.day === 'hot', fri = heatCtx().fri;
  const D = /^\d{4}-/.test(A.day) ? A.day : (A.day === 'today' || A.day === 'overdue' || A.day === 'hot') ? t : '';
  const runs = D ? runsOn(D).filter(run => !run.skipped && (run.plan.length || run.done.length)) : [];
  const visIds = new Set(); runs.forEach(run => run.plan.forEach(c => { if(c.vis) visIds.add(c.vis.id); }));
  let rows = hot ? base.filter(x => inDay(x, 'hot', t)).sort((p, q) => heatOf(q).s - heatOf(p).s || (p.due||'9').localeCompare(q.due||'9')) : sortRows(base.filter(x => inDay(x, A.day, t)));
  rows = rows.filter(x => !visIds.has(x.id));
  const nn = needsNextRows().filter(x => !q || accName(x).toLowerCase().includes(q));
  const show = rows.slice(0, A.limit);
  const filt = filtersOn();
  let html = '<div class="head"><div><h1>Actions</h1></div><button class="btn ghost" type="button" data-a="newlog-any-go">'+ic('plus')+'Create log</button></div>';
  if(ui.newLog && !ui.newLog.account) html += '<section class="panel"><div class="ph"><h2>Create a log</h2></div>'+newLogForm(true)+'</section>';
  html += statusBar() + dayChips(base);
  html += '<div class="atool"><label class="fld grow"><span class="sr">Account lookup</span><input class="inp" type="search" id="act-q" value="'+esc(A.q)+'" placeholder="Account lookup" autocomplete="off"></label>'
    + '<button type="button" class="btn ghost mob" data-a="fsheet">'+ic('filter')+'Filter &amp; sort'+(filt ? ' · '+filt : '')+'</button>'
    + '<span class="muted cnt">'+rows.length+' shown</span></div>';
  const tags = filterTags();
  if(tags.length) html += '<div class="ftags" aria-label="Active filters">'+tags.map(([k,l]) => '<button type="button" class="ftag" data-untag="'+k+'" title="Remove this filter">'+esc(l)+'<span class="x" aria-hidden="true">×</span></button>').join('')+'<button type="button" class="linkb" data-a="fclear">Clear all</button></div>';
  html += runs.map(routeBlock).join('');
  const emptyMsg = tags.length
    ? '<b>Nothing matches.</b> No actions '+dayText(A.day)+' with '+esc(tags.map(t => t[1]).join(' · '))+'. <button type="button" class="linkb" data-a="fclear">Clear filters</button>'
    : hot ? '<b>Nothing hot this week.</b> Work Today, or check Later for what’s coming.' : (A.day === 'today' ? '<b>You’re clear for today.</b> Nothing due today or overdue. Pick another day above.' : '<b>Nothing '+dayText(A.day)+'.</b> Pick another day above.');
  ui.aRows = show.map(x => x.id);
  const live = new Set(S.actions.map(x => x.id)); for(const id of [...ui.asel]) if(!live.has(id)) ui.asel.delete(id);
  const allOn = show.length && show.every(x => ui.asel.has(x.id));
  const ack = (x) => '<input type="checkbox" data-asel="'+esc(x.id)+'" aria-label="Select '+esc(accName(x))+'"'+(ui.asel.has(x.id) ? ' checked' : '')+'>';
  if(ui.asel.size) html += '<div class="bulk" role="region" aria-label="Selected actions"><b>'+ui.asel.size+' selected</b><span class="row"><button class="btn quiet sm" type="button" data-a="asel-clear">Clear</button><button class="btn sm" type="button" data-a="asel-pdf"'+(ui.pdfBusy ? ' disabled' : '')+'>'+(ui.pdfBusy ? '<span class="spin"></span>Building…' : ic('logs')+'Save PDF')+'</button></span></div>';
  const sb = (k, l, f) => thBtn(k, l, f).replace(/^<th[^>]*>/, '').replace(/<\/th>$/, '');
  html += '<section class="alist" aria-label="Actions"><div class="ac-head"><span class="ac-ck"><input type="checkbox" data-a="asel-all" aria-label="Select all shown"'+(allOn ? ' checked' : '')+'></span><span class="ac-h">'+sb('heat','Heat')+'</span><span class="ac-n">'+sb('account','Account')+'</span><span class="ac-t">'+sb('type','Type','type')+'</span><span class="ac-w">'+sb('action','What')+'</span><span class="ac-d">'+sb('date','Due','status')+'</span><span class="ac-v">Deal</span><span class="ac-c"></span></div>'
    + nn.map(x => aCard(x, { check:'' })).join('')
    + (rows.length ? show.map(x => aCard(x, { check:ack(x), hint:(hot && x.due && x.due > fri ? 'not due yet' : '') })).join('') : (nn.length ? '' : '<div class="empty">'+emptyMsg+'</div>'))
    + '</section>'
    + (rows.length > A.limit ? '<div class="row" style="justify-content:center"><button class="btn ghost" type="button" data-a="more-rows">Show more ('+(rows.length - A.limit)+' left)</button></div>' : '');
  return html;
}
function fsheetHtml(){
  const A = ui.A;
  const chips = (k, opts, cur) => '<div class="chipset">'+opts.map(([v,l]) => '<label class="cbox"><input type="checkbox" data-ft="'+k+'" value="'+esc(v)+'"'+(cur === null || cur.includes(v) ? ' checked' : '')+'><span>'+esc(l)+'</span></label>').join('')+'</div>';
  return '<div class="scrim" data-a="fsheet-close"></div><div class="sheet fsheet" role="dialog" aria-label="Filter and sort">'
    + '<div class="ph"><h2>Filter &amp; sort</h2><button class="btn quiet sm" type="button" data-a="freset">Reset</button></div>'
    + '<label class="fld"><span>Sort by</span><select class="inp" id="msort">'+[['heat:1','Heat, hottest first'],['date:1','Date, soonest first'],['date:-1','Date, latest first'],['account:1','Account A–Z'],['type:1','Type'],['status:1','Status']].map(([v,l]) => '<option value="'+v+'"'+(A.sort.key+':'+A.sort.dir === v ? ' selected' : '')+'>'+l+'</option>').join('')+'</select></label>'
    + '<div class="ph"><span class="lbl">Type</span><span><button type="button" class="linkb" data-fall="type">All</button> · <button type="button" class="linkb" data-fnone="type">None</button></span></div>'+chips('type', Object.entries(TYPES), A.types)
    + '<div class="ph"><span class="lbl">Status</span><span><button type="button" class="linkb" data-fall="status">All</button> · <button type="button" class="linkb" data-fnone="status">None</button></span></div>'+chips('status', STATUS_OPTS, A.status)
    + '<button class="btn" type="button" data-a="fsheet-close">Show results</button></div>';
}
function modalHtml(){
  const m = ui.modal;
  return '<div class="scrim" data-a="modal-cancel"></div><div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">'+esc(m.title)+'</h2><p>'+esc(m.body)+'</p>'
    + '<div class="row" style="justify-content:flex-end"><button class="btn ghost" type="button" data-a="modal-cancel">Cancel</button><button class="btn dangerfill" type="button" data-a="modal-ok">'+ic('trash')+esc(m.label||'Delete permanently')+'</button></div></div>';
}
function reqLine(r, kind){
  const when = r.createdAt ? new Date(r.createdAt).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}) : '';
  if(r.status === 'pending' || r.status === 'running') return '<div class="req-line"><span class="spin"></span>'+(kind==='route' ? 'Finding '+(r.count||'')+' leads'+(r.zip?' near '+esc(r.zip):'')+' for '+dayMD(r.date) : 'Researching this account')+'. Started '+esc(when)+'; usually 3–5 minutes.'+(r.fireError ? ' <b>Couldn’t start it automatically ('+esc(r.fireError)+'). Say “run requests” in a CRM chat.</b>' : '')+'</div>';
  if(r.status === 'failed') return '<div class="req-line" style="color:var(--bad)">Last run failed: '+esc(r.note||'no detail')+'</div>';
  return '<div class="req-line">'+ic('check')+esc(r.note || 'Done')+(r.finishedAt ? ' · '+esc(new Date(r.finishedAt).toLocaleString([], {month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'})) : '')+'</div>';
}
