// ---------- ACCOUNTS ----------
function goalAccounts(k){
  const g = goals(), inP = (d) => !!d && d >= g.start && d <= g.deadline, m = new Map();
  if(k === 'deals' || k === 'dealsadded' || k === 'dealswon' || k === 'dealslost'){
    S.accounts.filter(a => atypeOf(a) === 'customer' && Number(a.dealValue) > 0).forEach(a => {
      const ok = k === 'deals' ? !a.closed : k === 'dealsadded' ? inP(a.dealDate) : (a.closed && a.closedResult === (k === 'dealswon' ? 'won' : 'lost') && inP(a.closedDate));
      if(ok) m.set(a.id, money(a.dealValue)+(k === 'dealsadded' ? ' set '+dayMD(a.dealDate) : k === 'deals' ? '' : ' · completed '+dayMD(a.closedDate)));
    });
    return m;
  }
  const s = goalStats(g);
  if(k === 'meetings'){ for(const x of s.meetings.values()){ const t = (x.result === 'meetingheld' ? 'Meeting held ' : 'Meeting set for ')+dayMD(x.meetingDate || x.doneDate); m.set(x.account, m.has(x.account) ? m.get(x.account)+' · '+t : t); } return m; }
  for(const [id, arr] of (s[k] || new Map())) m.set(id, arr.map(x => dayMD(x.doneDate)+' '+(RESULTS[x.result]||'')).join(' · '));
  return m;
}
function pAccounts(){
  const f = ui.acctF, q = f.q.trim().toLowerCase();
  let rows = S.accounts.slice();
  const gm = f.goal ? goalAccounts(f.goal) : null;
  if(gm) rows = rows.filter(a => gm.has(a.id));
  if(f.type !== 'all') rows = rows.filter(a => atypeOf(a) === f.type);
  if(f.seg && f.seg !== 'all') rows = rows.filter(a => segsOf(a).includes(f.seg));
  if(f.rel !== 'all') rows = rows.filter(a => relOf(a) === f.rel);
  if(f.show === 'active') rows = rows.filter(a => !a.closed); else if(f.show === 'done') rows = rows.filter(a => a.closed);
  if(q) rows = rows.filter(a => [a.name, a.contact, a.phone, a.email, a.address, a.otherContacts, a.stName].some(v => String(v||'').toLowerCase().includes(q)));
  rows.sort((x,y) => (f.goal && f.goal.indexOf('deals') === 0 ? (Number(y.dealValue)||0) - (Number(x.dealValue)||0) : 0) || String(x.name).localeCompare(String(y.name)));
  let html = '<div class="head"><div><h1>Accounts</h1><p class="sub">'+rows.length+' of '+S.accounts.length+'</p></div><button class="btn" type="button" data-a="newacct">'+ic('plus')+'New account</button></div>';
  if(ui.newAcct) html += newAcctForm();
  if(gm){ const g = goals(); const tot = f.goal.indexOf('deals') === 0 ? rows.reduce((n,a) => n + (Number(a.dealValue)||0), 0) : 0;
    html += '<div class="banner info"><span>Showing the '+rows.length+' account'+(rows.length===1?'':'s')+' counted for <b>'+esc(GOAL_LABEL[f.goal]||f.goal)+'</b>'+(f.goal === 'deals' ? '' : ' · '+dayMD(g.start)+' – '+dayMD(g.deadline))+(tot ? ' · '+money(tot) : '')+'</span><button class="btn sm ghost" type="button" data-a="goal-clear">Show all accounts</button></div>'; }
  const afN = [f.seg && f.seg !== 'all', f.type !== 'all', f.rel !== 'all', f.show !== 'active'].filter(Boolean).length;
  html += '<button type="button" class="btn ghost fold-t" data-a="fold-acct" aria-expanded="'+!!ui.foldAcct+'">'+ic('filter')+'Filters'+(afN ? ' · '+afN : '')+'</button>';
  html += '<div class="filters fold'+(ui.foldAcct ? ' show' : '')+'"><label class="fld keep" style="grid-column:span 2"><span>Search</span><input class="inp" type="search" id="acct-q" value="'+esc(f.q)+'" placeholder="Name, contact, phone, address"></label>'
    + sel('Account type','acctF.seg', f.seg || 'all', [['all','All account types']].concat(SEGMENTS.map(v => [v, v])))
    + sel('Category','acctF.type', f.type, [['all','All categories']].concat(Object.entries(ACCT_TYPES)))
    + sel('Relationship','acctF.rel', f.rel, [['all','All'],['Customer','Existing customers'],['Prospect','Prospects']])
    + sel('Show','acctF.show', f.show, [['active','Active'],['done','Completed'],['all','All']]) + '</div>';
  if(!rows.length) return html + '<div class="empty"><b>No accounts match.</b> Clear the search or change the filters.</div>';
  const nx = (a) => { const x = IX.open.get(a.id), more = (IX.openAll.get(a.id)||[]).length - 1; if(a.closed) return '<span class="chip ok">Completed'+(a.closedResult ? ' · '+esc(RESULTS[a.closedResult]||'') : '')+'</span>'; return x ? typeChip(x.type)+' '+(isAI(x) && !x.due ? statusCell(x) : dueChip(x.due))+(more > 0 ? ' <span class="chip">+'+more+' more</span>' : '') : '<span class="chip late">No next action</span>'; };
  const sub = (a) => (gm && gm.get(a.id) ? '<div class="counted">Counted: '+esc(gm.get(a.id))+'</div>' : '')+'<div class="muted" style="font-size:12.5px">'+esc(segsOf(a).join(', '))+'</div>';
  const deal = (a) => { const v = dsum(openDealsOf(a.id)); return v > 0 ? '<span class="mono">'+money(v)+'</span>' : '<span class="muted">—</span>'; };
  ui.acctRows = rows.map(a => a.id);
  for(const id of [...ui.sel]) if(!accOf(id)) ui.sel.delete(id);
  const allOn = rows.length && rows.every(a => ui.sel.has(a.id));
  if(ui.sel.size) html += '<div class="bulk" role="region" aria-label="Selected accounts"><b>'+ui.sel.size+' selected</b><span class="row"><button class="btn quiet sm" type="button" data-a="sel-clear">Clear</button><button class="btn dangerfill sm" type="button" data-a="del-bulk">'+ic('trash')+'Delete '+ui.sel.size+' account'+(ui.sel.size>1?'s':'')+'…</button></span></div>';
  const ck = (a) => '<input type="checkbox" data-sel="'+esc(a.id)+'" aria-label="Select '+esc(a.name)+'"'+(ui.sel.has(a.id)?' checked':'')+'>';
  html += '<div class="tbl-wrap resp"><table><thead><tr><th class="ck"><input type="checkbox" data-a="sel-all" aria-label="Select all shown"'+(allOn?' checked':'')+'></th><th>Account</th><th>Relationship</th><th>Next action</th><th>Deal</th><th>Contact</th><th>Phone</th></tr></thead><tbody>'
    + rows.map(a => '<tr data-open="'+esc(a.id)+'"><td class="ck">'+ck(a)+'</td><td><span class="nm">'+esc(a.name)+'</span>'+(atypeOf(a)!=='customer'?' <span class="chip">'+ACCT_TYPES[atypeOf(a)]+'</span>':'')+sub(a)+'</td><td>'+(atypeOf(a)==='customer'?relLabel(a):'—')+'</td><td><div class="row">'+nx(a)+'</div></td><td>'+deal(a)+'</td><td>'+esc(a.contact||'')+'</td><td>'+phoneBtn(a.phone)+'</td></tr>').join('')
    + '</tbody></table></div><div class="mlist">'
    + rows.map(a => '<div class="mrow" data-open="'+esc(a.id)+'"><div class="r1"><span class="row" style="gap:10px">'+ck(a)+'<span class="nm">'+esc(a.name)+'</span></span><span class="chip">'+(atypeOf(a)==='customer'?relLabel(a):ACCT_TYPES[atypeOf(a)])+'</span></div>'+sub(a)+'<div class="row">'+nx(a)+(dsum(openDealsOf(a.id)) > 0 ? ' <span class="chip brand">'+money(dsum(openDealsOf(a.id)))+'</span>' : '')+'</div><div class="r2">'+esc(a.contact||'')+'</div>'+(a.phone ? '<div>'+phoneBtn(a.phone)+'</div>' : '')+'</div>').join('')+'</div>';
  return html;
}
function sel(label, bind, val, opts){ return '<label class="fld"><span>'+label+'</span><select class="inp" data-bind="'+bind+'" data-rerender="1">'+opts.map(([v,l]) => '<option value="'+esc(v)+'"'+(String(val)===String(v)?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'; }
function newAcctForm(){
  const n = ui.newAcct;
  return '<section class="panel"><h2>New account</h2><div class="fields">'
    + '<label class="fld w2 req"><span>Account name <b>*</b></span><input class="inp" data-bind="newAcct.name" value="'+esc(n.name)+'"></label>'
    + '<label class="fld"><span>Category</span><select class="inp" data-bind="newAcct.accountType">'+Object.keys(ACCT_TYPES).map(k => '<option value="'+k+'"'+(n.accountType===k?' selected':'')+'>'+ACCT_TYPES[k]+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Relationship</span><select class="inp" data-bind="newAcct.relationship">'+REL_OPTS.map(([v,l]) => '<option value="'+v+'"'+(n.relationship===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Contact</span><input class="inp" data-bind="newAcct.contact" value="'+esc(n.contact)+'"></label>'
    + '<label class="fld"><span>Phone</span><input class="inp" type="tel" data-bind="newAcct.phone" value="'+esc(n.phone)+'"></label>'
    + '<label class="fld w2"><span>Email</span><input class="inp" type="email" data-bind="newAcct.email" value="'+esc(n.email)+'"></label>'
    + '<label class="fld w2"><span>Address</span><input class="inp" data-bind="newAcct.address" value="'+esc(n.address)+'"></label>'
    + '<div class="fld w2"><span>Account type</span>'+segPicker('seg:__new', n.segments || [], '__new')+'</div>'
    + '<label class="fld"><span>First action due <b>*</b></span><input class="inp" type="date" data-bind="newAcct.due" value="'+esc(n.due)+'"></label>'
    + '</div><div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="newacct-cancel">Cancel</button><button class="btn" type="button" data-a="newacct-save">Create account</button></div></section>';
}
