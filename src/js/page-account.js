// ---------- PROFILE ----------
function pProfile(){
  const a = accOf(ui.acct);
  if(!a) return '<div class="empty"><b>That account isn’t in the record.</b> <button class="btn sm ghost" type="button" data-go="accounts">Back to accounts</button></div>';
  const opens = (IX.openAll.get(a.id)||[]).slice().sort((p,q) => (q.needsNext?1:0) - (p.needsNext?1:0) || (p.due||'9999').localeCompare(q.due||'9999') || String(p.createdAt||'').localeCompare(String(q.createdAt||'')));
  const logs = IX.logs.get(a.id) || [];
  const at = atypeOf(a);
  let html = '<div class="p-head"><button class="btn ghost sm" type="button" data-a="back">'+ic('back')+'Back</button><h1>'+esc(a.name)+'</h1>'
    + (at==='customer' ? (isPros(a) ? prosTag(a) : '<span class="chip brand">'+relLabel(a)+'</span>') : '<span class="chip brand">'+esc(ACCT_TYPES[at])+'</span>')
    + (() => { const nr = nextOnRoute(a); return nr ? '<button type="button" class="chip brand" data-a="open-route" data-id="'+esc(nr.r.id)+'" data-d="'+esc(nr.d)+'">Next on route · '+esc(nr.r.name)+' · '+dayMD(nr.d)+'</button>' : ''; })()
    + (a.closed ? '<span class="chip ok">'+ic('check')+'Completed</span>' : '')+(a.needsReview ? '<span class="chip late">Needs review</span>' : '')
    + '<button class="btn quiet sm dangertext" type="button" data-a="del-acct" data-id="'+esc(a.id)+'">'+ic('trash')+'Delete account</button></div>';
  if(a.needsReview && a.reviewNotes) html += '<div class="banner"><span>'+esc(a.reviewNotes)+'</span><button class="btn sm ghost" type="button" data-a="acct-reviewed" data-id="'+esc(a.id)+'">Mark reviewed</button></div>';
  // Row 1: fields
  const F = (k, label, cls, link, type) => '<div class="fld '+(cls||'')+'"><span><label for="af-'+k+'">'+label+'</label>'+(link||'')+'</span><input class="inp" id="af-'+k+'" data-af="'+k+'" data-id="'+esc(a.id)+'" value="'+esc(a[k]||'')+'"'+(type?' type="'+type+'"':'')+' autocomplete="off"></div>';
  const wide = window.innerWidth > 700;
  html += '<details class="panel fdet"'+(wide || ui.fieldsOpen ? ' open' : '')+' id="fdet"><summary class="ph"><span class="row"><span class="chev">'+ic('chev')+'</span><h2>Account details</h2></span><span class="muted" style="font-size:13.5px">'+esc([a.contact, a.phone].filter(Boolean).join(' · ') || 'Add contact info')+'</span></summary><div class="fields" style="margin-top:12px">'
    + F('name','Account name','w2')
    + F('contact','Contact')
    + F('phone','Phone','', a.phone ? '<button type="button" class="lk" data-copyval="'+esc(a.phone)+'" data-copylabel="Phone number">'+ic('copy')+'Copy</button>' : '', 'tel')
    + F('email','Email','w2', a.email ? '<button type="button" class="lk" data-copyval="'+esc(a.email)+'" data-copylabel="Email address">'+ic('copy')+'Copy</button>' : '', 'email')
    + F('address','Address','w2', a.address ? '<a class="lk" target="_blank" rel="noopener" href="'+esc(mapsUrl(a.address))+'">'+ic('pin')+'Maps</a>' : '')
    + '<label class="fld"><span>Relationship</span><select class="inp" data-af="relationship" data-id="'+esc(a.id)+'">'+REL_OPTS.map(([v,l]) => '<option value="'+v+'"'+(relOf(a)===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Category</span><select class="inp" data-af="accountType" data-id="'+esc(a.id)+'">'+Object.keys(ACCT_TYPES).map(k => '<option value="'+k+'"'+(at===k?' selected':'')+'>'+ACCT_TYPES[k]+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Status</span><select class="inp" data-af="acctStatus" data-id="'+esc(a.id)+'"><option value="">—</option>'+STATUSES.map(v => '<option'+(a.acctStatus===v?' selected':'')+'>'+v+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Route</span><select class="inp" data-af="route" data-id="'+esc(a.id)+'"><option value="">Auto · '+esc((routeMatch(a)||{}).name || 'no town match')+'</option>'+S.routes.map(r => '<option value="'+esc(r.id)+'"'+(a.route===r.id?' selected':'')+'>'+esc(r.name)+'</option>').join('')+'<option value="none"'+(a.route==='none'?' selected':'')+'>Not on a route</option></select></label>'
    + '<label class="fld"><span>Visit '+iIcon('How often this account comes due on its route. Defaults: Protect every run, Reactivate and Watch every 2nd run, Cold every 3rd run, prospects every run.')+'</span><select class="inp" data-af="routeFreq" data-id="'+esc(a.id)+'"><option value="">Default · '+FREQ_LABEL[defFreq(a)]+'</option>'+[1,2,3].map(n => '<option value="'+n+'"'+(String(a.routeFreq)===String(n)?' selected':'')+'>'+FREQ_LABEL[n]+'</option>').join('')+'</select></label>'
    + '<div class="fld w2"><span>Account type</span>'+segPicker('seg:'+a.id, segsOf(a), a.id)+'</div>'
    + F('hours','Hours of operation','w2')
    + '<label class="fld w2"><span>Other contacts</span><textarea class="inp" rows="2" style="min-height:44px" data-af="otherContacts" data-id="'+esc(a.id)+'" placeholder="Name · title · phone">'+esc(a.otherContacts||'')+'</textarea></label>'
    + '</div></details>';
  // Deals, then the Actions stack, then the Knowledge Base
  if(!RO) html += dealPromptCard(a);
  html += dealsPanel(a);
  html += actionsSection(a, opens);
  html += kbPanel(a);
  // Row 4: history
  html += '<section class="panel"><details'+(lsGet('crm2-hist','1')==='1'?' open':'')+' id="histd"><summary class="ph" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="row"><span class="chev">'+ic('chev')+'</span><h2>History</h2><span class="chip">'+logs.length+'</span></span></summary>'
    + '<div style="margin-top:12px;display:grid;gap:12px">'
    + '<div class="row"><button class="btn ghost sm" type="button" data-a="newlog" data-id="'+esc(a.id)+'">'+ic('plus')+'Create log</button></div>'
    + (ui.newLog && ui.newLog.account === a.id && !ui.newLog.edit ? newLogForm(false) : '')
    + (logs.length ? '<div class="tl">'+logs.map(logItem).join('')+'</div>' : '<p class="muted">No logs yet. Log the next action above or use Create log.</p>')
    + '</div></details></section>';
  return html;
}
function logItem(x){
  if(ui.newLog && ui.newLog.edit === x.id) return '<div class="it it-edit">'+newLogForm(false)+'</div>';
  return '<div class="it"><div class="d">'+md(x.doneDate)+'<br>'+(x.doneDate ? DOW[pd(x.doneDate).getDay()] : '')+'</div><div>'
    + '<div class="h">'+typeChip(x.type)+'<span class="chip'+(x.result==='won'?' ok':x.result==='lost'?' late':'')+'">'+esc(RESULTS[x.result]||x.result||'')+'</span>'
    + (x.inbound ? '<span class="chip">Inbound</span>' : '')
    + (x.inST ? '<span class="chip ok">'+ic('check')+'In ServiceTitan</span>' : '')
    + (x.needsReview ? '<span class="chip late">Needs review</span>' : '')
    + dealTag(x)
    + '<button class="btn quiet sm" type="button" data-a="log-edit" data-id="'+esc(x.id)+'" aria-label="Edit this log" title="Edit this log">'+ic('edit')+'</button>'
    + '<button class="btn quiet sm dangertext" type="button" data-a="del-act" data-id="'+esc(x.id)+'" aria-label="Delete this log" title="Delete this log">'+ic('trash')+'</button></div>'
    + (x.description && !/^(Call|Visit|Email|Estimate follow-up)( –|$)/.test(x.description) ? '<div class="nx">Planned: '+esc(x.description)+'</div>' : '')
    + '<div class="t">'+esc(x.resultNote||'')+'</div>'
    + (x.nextNote ? '<div class="nx">Next: '+esc(x.nextNote)+'</div>' : '')
    + (x.needsReview && x.reviewNotes ? '<div class="nx" style="color:var(--bad)">To review: '+esc(x.reviewNotes)+' <button class="btn quiet sm" type="button" data-a="log-reviewed" data-id="'+esc(x.id)+'">Mark reviewed</button></div>' : '')
    + '</div></div>';
}
// Result-entry state is kept per action, so several open actions on one account never share a form.
function formFor(xid){
  if(!ui.form[xid]) ui.form[xid] = { result:'', resultNote:'', meet:'', _auto:'' };
  return ui.form[xid];
}
function closedCard(a){
  return '<div class="closed-card"><span>'+ic('check')+' Completed'+(a.closedResult ? ' · '+esc(RESULTS[a.closedResult]||a.closedResult) : '')+(a.closedDate ? ' on '+nice(a.closedDate) : '')+'. It’s off your action lists.</span>'
    + '<button class="btn ghost" type="button" data-a="reopen" data-id="'+esc(a.id)+'">Reopen with a new action</button></div>';
}
function actionCard(a, x, i, n){
  if(isAI(x)) return nextCardAI(a, x);
  const f = formFor(x.id);
  const need = [];
  if(!x.type) need.push('action type'); if(!x.description) need.push('description'); if(!x.due) need.push('due date');
  if(!f.result) need.push('result'); if(!f.resultNote.trim()) need.push('result description');
  if(f.result === 'meeting' && !f.meet) need.push('meeting date');
  const armed = ui.armed === 'complete:'+x.id;
  return '<section class="next'+(x.deal && dealOf(x.deal) ? ' dl' : '')+'" aria-label="Open action"><div class="nh"><div><span class="lbl" style="color:rgba(255,255,255,.8)">'+(n > 1 ? 'Open action '+(i+1)+' of '+n : 'Next action')+'</span><h2>'+esc(TYPES[x.type]||'Action')+(x.description ? ' · '+esc(x.description.length > 60 ? x.description.slice(0,60)+'…' : x.description) : '')+'</h2></div><div class="row">'+flameHtml(x, true)+dealTag(x)+dueChip(x.due)+'<button class="nhx" type="button" data-a="act-toggle" data-id="'+esc(x.id)+'" aria-label="Collapse" aria-expanded="true">'+ic('chev')+'</button></div></div>'
    + '<div class="nb"><div class="sec-h">'+ic('today')+'Planned action</div><div class="grid3">'
    + '<label class="fld req"><span>Action type <b>*</b></span><select class="inp" data-xf="type" data-id="'+esc(x.id)+'">'+typeOpts(x.type)+'</select></label>'
    + '<label class="fld req"><span>Due date <b>*</b></span><input class="inp" type="date" data-xf="due" data-id="'+esc(x.id)+'" value="'+esc(x.due||'')+'"></label>'
    + '<div class="fld"><span>Reach them (tap to copy)</span><div class="row">'+(a.phone ? phoneBtn(a.phone) : '')+(a.email ? '<button type="button" class="btn ghost sm" data-copyval="'+esc(a.email)+'" data-copylabel="Email address">'+ic('email')+'Copy email</button>' : '')+(!a.phone && !a.email ? '<span class="muted" style="font-size:13px">Add a phone or email in Account details</span>' : '')+'</div></div>'
    + '</div>'
    + '<label class="fld req"><span>Action description <b>*</b></span><textarea class="inp" rows="2" style="min-height:56px" data-xf="description" data-id="'+esc(x.id)+'">'+esc(x.description||'')+'</textarea></label>'
    + dealSelect(a.id, x.deal || '', 'data-xf="deal" data-id="'+esc(x.id)+'"')
    + '<div class="res"><div class="sec-h">'+ic('check')+'Result</div><div class="grid3">'
    + '<label class="fld req'+(f._tried && !f.result?' miss':'')+'"><span>Result <b>*</b></span><select class="inp" data-bind="form.'+esc(x.id)+'.result" data-autofill="'+esc(x.id)+'"><option value="">Pick the result…</option>'+Object.keys(RESULTS).map(k => '<option value="'+k+'"'+(f.result===k?' selected':'')+'>'+RESULTS[k]+'</option>').join('')+'</select></label>'
    + (f.result === 'meeting' ? '<label class="fld req'+(f._tried && !f.meet?' miss':'')+'"><span>Meeting date <b>*</b></span><input class="inp" type="date" data-bind="form.'+esc(x.id)+'.meet" value="'+esc(f.meet)+'"></label>' : '')
    + '</div>'
    + '<label class="fld req'+(f._tried && !f.resultNote.trim()?' miss':'')+'"><span>Result description <b>*</b> <span class="muted" style="font-weight:500">(becomes the log)</span></span><textarea class="inp" data-bind="form.'+esc(x.id)+'.resultNote" placeholder="What happened, what they said, what you promised">'+esc(f.resultNote)+'</textarea></label>'
    + '</div>'
    + '<div class="foot"><span class="miss needline">'+(need.length ? 'Still needed: '+need.join(', ') : 'Ready to log.')+'</span><div class="row">'
    + '<button class="btn quiet sm dangertext" type="button" data-a="del-act" data-id="'+esc(x.id)+'">'+ic('trash')+'Delete action</button>'
    + '<button class="btn '+(armed?'armed':'danger')+'" type="button" data-a="complete" data-id="'+esc(x.id)+'">'+(armed ? 'Tap again to complete' : 'Complete')+'</button>'
    + '<button class="btn" type="button" data-a="log" data-id="'+esc(x.id)+'">'+ic('check')+'Log</button></div></div>'
    + '</div></section>';
}
function draftBtn(x){
  const d = draftFor(x);
  if(d) return '<button class="btn quiet sm dangertext" type="button" data-a="del-draft" data-id="'+esc(d.id)+'">'+ic('trash')+'Delete draft</button><button class="btn ghost sm" type="button" data-go="drafts">'+ic('autodraft')+'Draft ready</button>';
  if(ui.drafting.has(x.id)) return '<span class="req-line"><span class="spin"></span>Drafting…</span>';
  return '<button class="btn ai sm" type="button" data-a="draft" data-id="'+esc(x.id)+'">'+ic('autodraft')+'Draft email</button>';
}
function nextCardAI(a, x){
  const d = draftFor(x), busy = ui.drafting.has(x.id);
  return '<section class="next ai" aria-label="AI email draft"><div class="nh"><div><span class="lbl" style="color:rgba(255,255,255,.85)">Next action · done by AI</span><h2>'+ic('autodraft')+'Auto-draft email</h2></div><div class="row"><span class="chip">'+(d ? 'Draft ready' : busy ? 'Drafting…' : 'Needs draft')+'</span><button class="nhx" type="button" data-a="act-toggle" data-id="'+esc(x.id)+'" aria-label="Collapse" aria-expanded="true">'+ic('chev')+'</button></div></div>'
    + '<div class="nb"><div class="grid3">'
    + '<label class="fld req"><span>Action type <b>*</b></span><select class="inp" data-xf="type" data-id="'+esc(x.id)+'">'+typeOpts(x.type)+'</select></label>'
    + '<div class="fld" style="grid-column:span 2"><span>Sends to</span><div class="row">'+(a.email ? '<button type="button" class="btn ghost sm" data-copyval="'+esc(a.email)+'" data-copylabel="Email address">'+ic('email')+esc(a.email)+'</button>' : '<span class="muted" style="font-size:13px">No email on file. Add it in Account details so the draft is addressed.</span>')+'</div></div>'
    + '</div>'
    + '<label class="fld req"><span>Email prompt <b>*</b></span><textarea class="inp" rows="3" data-xf="description" data-id="'+esc(x.id)+'" placeholder="What should this email say? For example: follow up on the 9/24 storm estimate and ask who handles preventive maintenance.">'+esc(x.description||'')+'</textarea></label>'
    + '<div class="foot"><span class="miss">Claude writes it from your prompt, the account history and the Knowledge Base. It lands in Drafts; marking it sent there logs it.</span><div class="row">'
    + '<button class="btn quiet sm dangertext" type="button" data-a="del-act" data-id="'+esc(x.id)+'">'+ic('trash')+'Delete action</button>'
    + (d ? '<button class="btn quiet dangertext" type="button" data-a="del-draft" data-id="'+esc(d.id)+'">'+ic('trash')+'Delete draft</button><button class="btn ghost" type="button" data-go="drafts">Open draft</button><button class="btn ai" type="button" data-a="draft" data-id="'+esc(x.id)+'"'+(busy?' disabled':'')+'>'+ic('autodraft')+'Redraft</button>'
         : '<button class="btn ai" type="button" data-a="draft" data-id="'+esc(x.id)+'"'+(busy?' disabled':'')+'>'+(busy ? '<span class="spin"></span>Drafting…' : ic('autodraft')+'Draft email')+'</button>')
    + '</div></div></div></section>';
}
function nextPrompt(a, nx, nOpen){
  if(!nx){ nx = ui.next[a.id] = { type:'call', description:'', due:'', after:'', auto:true }; }
  nOpen = nOpen || 0;
  const won = nx.after === 'won' || nx.after === 'lost';
  const armed = ui.armed === 'complete:'+a.id;
  const ai = nx.type === 'autodraft';
  return '<section class="next'+(ai?' ai':'')+'" aria-label="New next action"><div class="nh"><div><span class="lbl" style="color:rgba(255,255,255,.8)">'+(nx.after ? 'Logged · '+esc(RESULTS[nx.after]||'') : nOpen ? 'New action' : 'No open action')+'</span><h2>'+(nx.after || !nOpen ? 'What’s the next action?' : 'Add an action')+'</h2></div><span class="chip">'+(ai ? 'Done by AI' : 'Due date required')+'</span></div>'
    + '<div class="nb">'
    + (won ? '<div class="banner info"><span>'+(nx.after==='won' ? 'Won. Complete the account, or set a check-in.' : 'Marked lost. Complete the account, or set a check-back date.')+'</span></div>' : '')
    + '<div class="grid3">'
    + '<label class="fld req"><span>Action type <b>*</b></span><select class="inp" data-bind="next.'+esc(a.id)+'.type">'+typeOpts(nx.type)+'</select></label>'
    + (ai ? '' : '<label class="fld req'+(nx._tried && !nx.due?' miss':'')+'"><span>Due date <b>*</b></span><input class="inp" type="date" data-bind="next.'+esc(a.id)+'.due" value="'+esc(nx.due)+'"></label>')
    + '</div>'
    + '<label class="fld req'+(nx._tried && !nx.description.trim()?' miss':'')+'"><span>'+(ai ? 'Email prompt' : 'Action description')+' <b>*</b></span><textarea class="inp" rows="'+(ai?3:2)+'" style="min-height:56px" data-bind="next.'+esc(a.id)+'.description"'+(ai ? ' placeholder="What should this email say?"' : '')+'>'+esc(nx.description)+'</textarea></label>'
    + dealSelect(a.id, nx.deal || '', 'data-bind="next.'+esc(a.id)+'.deal"')
    + '<div class="foot"><span class="miss">'+(ai ? 'Claude writes it from your prompt, the account history and the Knowledge Base.' : nOpen ? nOpen+' other action'+(nOpen>1?'s':'')+' still open on this account.' : '')+'</span><div class="row">'
    + (nOpen ? '<button class="btn quiet" type="button" data-a="skip-next" data-id="'+esc(a.id)+'">'+(nx.after ? 'No new action' : 'Cancel')+'</button>' : '')
    + (ai ? '<button class="btn quiet" type="button" data-a="save-next" data-id="'+esc(a.id)+'">Save for later</button><button class="btn ai" type="button" data-a="save-next" data-draft="1" data-id="'+esc(a.id)+'">'+ic('autodraft')+'Draft email</button>'
          : (nOpen ? '' : '<button class="btn '+(armed?'armed':'danger')+'" type="button" data-a="complete-now" data-id="'+esc(a.id)+'">'+(armed?'Tap again to complete':'Complete account')+'</button>')
          + '<button class="btn" type="button" data-a="save-next" data-id="'+esc(a.id)+'">Save next action</button>')+'</div></div>'
    + '</div></section>';
}
function actionsSection(a, opens){
  let body = '';
  if(a.closed) body = closedCard(a);
  else {
    const nx = ui.next[a.id];
    if(!RO && nx) body += newActionCard(a, nx);
    body += opens.map(x => aCard(x, { acct:false })).join('');
    if(!opens.length && !nx) body += '<p class="muted sm">No open actions. This account sits quietly until you add one'+(nextOnRoute(a) ? ' or it comes up on its route' : '')+'.</p>';
  }
  const add = !a.closed && !RO ? '<button class="btn ghost sm" type="button" data-a="add-action" data-id="'+esc(a.id)+'"'+(ui.next[a.id] ? ' disabled' : '')+'>'+ic('plus')+'Add action</button>' : '';
  return '<section class="panel acts-sec" aria-label="Actions"><div class="ph"><span class="row"><h2>Actions</h2>'+(opens.length ? '<span class="chip">'+opens.length+' open</span>' : '')+'</span>'+add+'</div><div class="stack acstack">'+body+'</div></section>';
}
function dealTag(x){ const d = x.deal ? dealOf(x.deal) : null; return d ? '<span class="dtag2">'+ic('estimate')+esc(d.title || 'Deal')+' · '+money(dval(d))+'</span>' : ''; }
function actionRow(x){
  const d = x.deal && dealOf(x.deal);
  return '<button type="button" class="arow'+(d ? ' dl' : '')+'" data-a="act-toggle" data-id="'+esc(x.id)+'" aria-expanded="false">'
    + '<span class="arow-l">'+typeChip(x.type)+'<span class="arow-d">'+esc(x.description || TYPES[x.type] || 'Action')+'</span></span>'
    + '<span class="arow-r">'+flameHtml(x, false)+dealTag(x)+(isAI(x) && !x.due ? statusCell(x) : dueChip(x.due))+'<span class="chev">'+ic('chev')+'</span></span></button>';
}
function kbPanel(a){
  const kb = a.kb || {};
  const req = S.requests.filter(r => r.kind === 'refresh' && r.account === a.id).sort((x,y) => String(y.createdAt).localeCompare(String(x.createdAt)))[0];
  const list = (arr) => Array.isArray(arr) && arr.length ? '<ul>'+arr.map(v => '<li>'+esc(v)+'</li>').join('')+'</ul>' : '';
  const busy = req && (req.status === 'pending' || req.status === 'running');
  let body = '';
  if(kb.summary) body += '<p>'+esc(kb.summary)+'</p>';
  if(kb.timing) body += '<div><span class="lbl">Timing</span><p>'+esc(kb.timing)+'</p></div>';
  if(list(kb.keyFacts)) body += '<div><span class="lbl">Key facts from your logs</span>'+list(kb.keyFacts)+'</div>';
  if(list(kb.needs)) body += '<div><span class="lbl">Likely needs</span>'+list(kb.needs)+'</div>';
  if(list(kb.talkingPoints)) body += '<div><span class="lbl">Talking points</span>'+list(kb.talkingPoints)+'</div>';
  if(list(kb.facts)) body += '<div><span class="lbl">Background</span>'+list(kb.facts)+'</div>';
  if(kb.unverified) body += '<p class="muted" style="font-size:13px">Not confirmed: '+esc(kb.unverified)+'</p>';
  if(Array.isArray(kb.sources) && kb.sources.length) body += '<div><span class="lbl">Sources</span><ul>'+kb.sources.map(s => '<li><a target="_blank" rel="noopener" href="'+esc(/^https?:\/\//i.test(String(s.url||''))?s.url:'#')+'">'+esc(s.title||s.url||'Source')+'</a></li>').join('')+'</ul></div>';
  if(kb.history) body += '<details><summary class="row"><span class="chev">'+ic('chev')+'</span><span class="lbl">Notes carried over from the old CRM</span></summary><div class="hist" style="margin-top:8px">'+esc(kb.history)+'</div></details>';
  if(!body) body = '<p class="muted">'+(canResearch() ? 'Nothing researched yet. Refresh asks Claude to research this account in public sources and pull key facts from your logs.' : 'Nothing researched yet.')+'</p>';
  return '<section class="panel"><details id="kbd"'+(lsGet('crm2-kb','0') === '1' ? ' open' : '')+'><summary class="ph" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="row"><span class="chev">'+ic('chev')+'</span><h2>Knowledge Base</h2></span>'+(kb.writtenAt ? '<span class="chip">Updated '+nice(String(kb.writtenAt).slice(0,10))+'</span>' : '')+'</summary>'
    + '<div style="margin-top:12px;display:grid;gap:12px">'+(canResearch() ? '<div class="row"><button class="btn ghost sm" type="button" data-a="refresh" data-id="'+esc(a.id)+'"'+(busy?' disabled':'')+'>'+ic('refresh')+'Refresh</button></div>' : '')
    + (req ? reqLine(req, 'refresh') : '')+'<div class="kb">'+body+'</div></div></details></section>';
}
function logAcct(n){
  if(n.account) return n.account;
  const q = String(n.accountName || '').trim(); if(!q) return '';
  const hit = S.accounts.find(a => a.name.toLowerCase() === q.toLowerCase()) || S.accounts.find(a => norm(a.name) === norm(q));
  return hit ? hit.id : '';
}
function logPrep(n){
  const aid = logAcct(n), a = aid ? accOf(aid) : null;
  if(n._acct !== aid){ n._acct = aid; if(!n.edit){ n.deal = undefined; n.contact = undefined; } }
  const ds = aid ? dealsOf(aid) : [];
  if(n.deal === undefined){ const od = ds.filter(d => d.status === 'open'); n.deal = od.length === 1 ? od[0].id : ''; }
  if(n.contact === undefined) n.contact = a ? a.contact || '' : '';
  return { aid, ds };
}
function logDealField(n, aid, ds){
  const dl = (d) => (d.title || 'Deal')+' · '+money(dval(d))+(d.status === 'won' ? ' · Won' : d.status === 'lost' ? ' · Lost' : '');
  return '<label class="fld" id="nl-deal"><span>Deal</span><select class="inp" data-bind="newLog.deal"'+(aid ? '' : ' disabled')+'><option value="">Not linked</option>'+ds.map(d => '<option value="'+esc(d.id)+'"'+(n.deal===d.id?' selected':'')+'>'+esc(dl(d))+'</option>').join('')+'</select></label>';
}
function logContactField(n){ return '<label class="fld" id="nl-contact"><span>Contact</span><input class="inp" data-bind="newLog.contact" value="'+esc(n.contact||'')+'" placeholder="Who you talked to"></label>'; }
// Picking an account on Create log refreshes only the Deal and Contact fields, so the form doesn't jump.
function logAcctChanged(){
  const n = ui.newLog; if(!n) return;
  const { aid, ds } = logPrep(n);
  const d = $('nl-deal'), c = $('nl-contact');
  if(d) d.outerHTML = logDealField(n, aid, ds);
  if(c) c.outerHTML = logContactField(n);
}
function newLogForm(withAccount){
  const n = ui.newLog, { aid, ds } = logPrep(n);
  return '<div class="blk logform" style="background:var(--surface-2)">'+(n.edit ? '<div class="sec-h">'+ic('edit')+'Edit log</div>' : '')+'<div class="grid3">'
    + (withAccount ? '<label class="fld req"><span>Account <b>*</b></span><input class="inp" list="acct-dl" data-bind="newLog.accountName" value="'+esc(n.accountName||'')+'" placeholder="Start typing"></label><datalist id="acct-dl">'+S.accounts.map(a => '<option value="'+esc(a.name)+'">').join('')+'</datalist>' : '')
    + '<label class="fld req"><span>Type <b>*</b></span><select class="inp" data-bind="newLog.type">'+typeOpts(n.type)+'</select></label>'
    + '<label class="fld req"><span>Date <b>*</b></span><input class="inp" type="date" data-bind="newLog.date" value="'+esc(n.date)+'"></label>'
    + '<label class="fld req"><span>Result <b>*</b></span><select class="inp" data-bind="newLog.result"><option value="">Pick…</option>'+Object.keys(RESULTS).map(k => '<option value="'+k+'"'+(n.result===k?' selected':'')+'>'+RESULTS[k]+'</option>').join('')+'</select></label>'
    + logContactField(n)
    + '<label class="fld"><span>Inbound?</span><select class="inp" data-bind="newLog.inbound"><option value="">I reached out</option><option value="1"'+(n.inbound?' selected':'')+'>They reached me</option></select></label>'
    + logDealField(n, aid, ds)
    + '</div><label class="fld req"><span>What happened <b>*</b></span><textarea class="inp" data-bind="newLog.note">'+esc(n.note||'')+'</textarea></label>'
    + '<div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="newlog-cancel">Cancel</button><button class="btn" type="button" data-a="newlog-save">'+(n.edit ? 'Save changes' : 'Save log')+'</button></div></div>';
}

function segPicker(popKey, cur, aid){
  const label = cur.length ? cur.join(', ') : 'Pick all that apply';
  return '<div class="msel-w"><button type="button" class="inp msel'+(cur.length ? '' : ' ph')+'" data-pop="'+esc(popKey)+'" aria-expanded="'+(ui.pop===popKey)+'" aria-label="Account type: '+esc(label)+'"><span>'+esc(label)+'</span>'+ic('chev')+'</button>'
    + (ui.pop === popKey ? '<div class="pop" role="dialog" aria-label="Account type">'+SEGMENTS.map(v => '<label class="pop-o"><input type="checkbox" data-seg="'+esc(aid)+'" value="'+esc(v)+'"'+(cur.includes(v)?' checked':'')+'><span>'+esc(v)+'</span></label>').join('')+'<div class="pop-f"><button type="button" class="btn sm" data-a="pop-close">Done</button></div></div>' : '')+'</div>';
}
