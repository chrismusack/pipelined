// ---------- actions (writes) ----------
async function doLog(xid, complete){
  const x = S.actions.find(z => z.id === xid); if(!x || x.status !== 'open') return;
  const aid = x.account, a = accOf(aid); if(!a) return;
  const f = formFor(xid);
  const miss = !x.type || !x.description || !x.due || !f.result || !f.resultNote.trim() || (f.result === 'meeting' && !f.meet);
  if(miss){ f._tried = true; render(true); toast('Fill in the starred fields first.'); return; }
  const day = today();
  const ok = await w(async () => {
    await upd('actions', x.id, { heat:heatOf(x).s, status:'done', result:f.result, resultNote:f.resultNote.trim(), doneDate:day, meetingDate:f.result==='meeting' ? f.meet : (f.result==='meetingheld' ? day : ''), inST:false, inSTDate:'', loggedAt:new Date().toISOString(), contact:a.contact||'' });
    const au = {};
    if(f.result === 'won') au.relationship = 'Customer';
    if(complete){ au.closed = true; au.closedResult = f.result; au.closedDate = day; }
    if(Object.keys(au).length) await upd('accounts', aid, au);
  });
  if(!ok) return;
  const r = f.result, sg = NEXT[r] || {};
  delete ui.form[xid];
  await applyDealResult(aid, xid, r, f.resultNote);
  if(complete){ ui.armed = ''; delete ui.next[aid]; toast('Logged and completed'); render(true); return; }
  const keepDeal = x.deal && dealOf(x.deal) && dealOf(x.deal).status === 'open' ? x.deal : '';
  const estFu = x.type === 'estimate' && (r === 'voicemail' || r === 'noanswer' || r === 'discussion');
  ui.next[aid] = { type: sg.type || (x.type === 'autodraft' || x.type === 'estimate' ? 'call' : x.type), description: estFu ? 'Follow up on estimate' : (sg.desc || 'Follow up'), due: r === 'meeting' ? f.meet : (sg.days ? addBiz(day, sg.days) : ''), after:r, deal:keepDeal };
  toast('Logged · what’s next?'); render(true); window.scrollTo(0, 0);
}
async function saveNext(aid, andDraft){
  const a = accOf(aid), nx = ui.next[aid]; if(!a || !nx) return;
  const ai = nx.type === 'autodraft';
  if((!ai && !nx.due) || !nx.description.trim() || !nx.type){ nx._tried = true; render(true); toast(ai ? 'Write the email prompt first.' : 'The next action needs a type, description and due date.'); return; }
  const id = newId('act');
  const doc = { account:aid, accountName:a.name, type:nx.type, description:nx.description.trim(), due:ai ? '' : nx.due, status:'open', contact:a.contact||'', deal:nx.deal || '', source:'app', createdAt:new Date().toISOString() };
  const ok = await w(async () => { await put('actions', id, doc); if(a.closed) await upd('accounts', aid, { closed:false, closedResult:'', closedDate:'' }); }, ai ? (andDraft ? '' : 'Saved. Tap Draft email when you’re ready.') : 'Next action saved for '+dayMD(nx.due));
  if(!ok) return;
  delete ui.next[aid]; render(true);
  if(ai && andDraft) draftEmail(Object.assign({ id }, doc));
}
function confirmDelete(title, body, fn){ ui.modal = { title, body, label:'Delete permanently' }; ui.modalFn = fn; render(true); }
async function deleteAccounts(ids){
  const set = new Set(ids);
  const acts = S.actions.filter(x => set.has(x.account)), drs = S.drafts.filter(d => set.has(d.account)), rqs = S.requests.filter(r => r.account && set.has(r.account)), dls = S.deals.filter(d => set.has(d.account));
  const ok = await w(async () => {
    for(const d of dls) await del('deals', d.id);
    for(const x of acts) await del('actions', x.id);
    for(const d of drs) await del('drafts', d.id);
    for(const r of rqs) await del('requests', r.id);
    for(const id of ids) await del('accounts', id);
  });
  if(!ok){ render(true); return; }
  ids.forEach(id => { ui.sel.delete(id); delete ui.next[id]; delete ui.form[id]; });
  toast(ids.length > 1 ? ids.length+' accounts deleted' : 'Account deleted');
  if(ui.page === 'profile' && set.has(ui.acct)) go('accounts'); else render(true);
}
function askDeleteAccounts(ids){
  const set = new Set(ids);
  const nAct = S.actions.filter(x => set.has(x.account)).length, nDr = S.drafts.filter(d => set.has(d.account)).length + S.deals.filter(d => set.has(d.account)).length;
  const name = ids.length === 1 ? ((accOf(ids[0])||{}).name || 'this account') : ids.length+' accounts';
  confirmDelete('Delete '+name+'?', 'This permanently removes '+(ids.length === 1 ? 'the account' : 'these accounts')+', '+nAct+' action'+(nAct===1?'':'s')+' and log'+(nAct===1?'':'s')+(nDr ? ', and '+nDr+' deal'+(nDr===1?'':'s')+' and draft'+(nDr===1?'':'s') : '')+'. It can’t be undone.', () => deleteAccounts(ids));
}
async function deleteAction(id){
  const x = S.actions.find(z => z.id === id); if(!x) return;
  const drs = S.drafts.filter(d => d.actionId === id);
  const ok = await w(async () => { for(const d of drs) await del('drafts', d.id); await del('actions', id); });
  if(!ok){ render(true); return; }
  delete ui.form[x.id];
  toast(x.status === 'done' ? 'Log deleted' : 'Action deleted'); render(true);
}
// 10.3.1: delete an email draft the rep decides not to send. Its AI email action goes too when still open, so nothing waits in the Inbox; nothing is logged.
function askDeleteDraft(did){
  const d = S.drafts.find(z => z.id === did); if(!d) return;
  const x = d.actionId ? S.actions.find(z => z.id === d.actionId && z.status === 'open') : null;
  const who = (accOf(d.account) || {}).name || d.accountName || 'this account';
  confirmDelete('Delete this email draft?', 'The draft to '+who+(d.subject ? ' (“'+d.subject+'”)' : '')+(x ? ' and its AI email action are' : ' is')+' removed permanently. Nothing is logged. It can’t be undone.', () => deleteDraft(did));
}
async function deleteDraft(did){
  const d = S.drafts.find(z => z.id === did); if(!d) return;
  const x = d.actionId ? S.actions.find(z => z.id === d.actionId && z.status === 'open') : null;
  const ok = await w(async () => { await del('drafts', did); if(x) await del('actions', x.id); });
  if(!ok){ render(true); return; }
  if(x) delete ui.form[x.id];
  toast('Draft deleted'); render(true);
}
function askDeleteAction(id){
  const x = S.actions.find(z => z.id === id); if(!x) return;
  const what = x.status === 'done' ? 'this log' : 'this action';
  confirmDelete('Delete '+what+'?', (x.status === 'done' ? (RESULTS[x.result]||'Log')+' on '+dayMD(x.doneDate)+' for ' : (TYPES[x.type]||'Action')+' for ')+accName(x)+' is removed permanently'+(x.status === 'done' ? ', including from reports and goal counts' : '')+'. It can’t be undone.', () => deleteAction(id));
}
async function completeAccount(aid){
  const day = today();
  const nx = ui.next[aid];
  const ok = await w(() => upd('accounts', aid, { closed:true, closedResult:(nx && nx.after) || '', closedDate:day }), 'Account completed');
  if(ok){ delete ui.next[aid]; ui.armed = ''; render(true); }
}
async function reopen(aid){
  const ok = await w(() => upd('accounts', aid, { closed:false, closedResult:'', closedDate:'' }));
  if(ok){ ui.next[aid] = { type:'call', description:'', due:today(), after:'' }; render(true); }
}
async function saveEditLog(n){
  const x = S.actions.find(z => z.id === n.edit); if(!x){ ui.newLog = null; render(true); return; }
  if(!n.type || !n.date || !n.result || !String(n.note||'').trim()){ toast('Fill in type, date, result and what happened.'); return; }
  const mt = (r) => r === 'meeting' || r === 'meetingheld';
  const p = { type:n.type, doneDate:n.date, result:n.result, resultNote:String(n.note).trim(), inbound:!!n.inbound, contact:String(n.contact||'').trim(), deal:n.deal || '' };
  if(x.description === 'Logged manually') p.due = n.date;
  if(mt(n.result) && !x.meetingDate) p.meetingDate = n.date;
  if(!mt(n.result) && x.meetingDate) p.meetingDate = '';
  // Editing only fixes the record; it never moves or closes a deal.
  const ok = await w(() => upd('actions', x.id, p), x.inST ? 'Saved. This log is already in ServiceTitan; update it there too.' : 'Log updated');
  if(ok){ ui.newLog = null; render(true); }
}
async function saveNewLog(){
  const n = ui.newLog; if(!n) return;
  if(n.edit) return saveEditLog(n);
  const aid = logAcct(n);
  if(!aid){ toast('Pick an account from the list.'); return; }
  if(!n.type || !n.date || !n.result || !String(n.note||'').trim()){ toast('Fill in type, date, result and what happened.'); return; }
  const a = accOf(aid);
  const doc = { account:aid, accountName:a.name, type:n.type, description:'Logged manually', due:n.date, status:'done', result:n.result, resultNote:n.note.trim(), doneDate:n.date, meetingDate:n.result==='meeting'||n.result==='meetingheld' ? n.date : '', inbound:!!n.inbound, contact:String(n.contact == null ? a.contact || '' : n.contact).trim(), deal:n.deal || '', inST:false, inSTDate:'', source:'app: manual log', createdAt:new Date().toISOString() };
  const lid = newId('log');
  const ok = await w(async () => { await put('actions', lid, doc); if(n.result === 'won') await upd('accounts', aid, { relationship:'Customer' }); }, 'Log saved');
  if(!ok) return;
  ui.newLog = null;
  await applyDealResult(aid, lid, n.result, n.note);
  const nd = n.deal && dealOf(n.deal) && dealOf(n.deal).status === 'open' ? n.deal : '';
  void nd;
  render(true);
}
async function markLogged(ids, val){
  const day = today();
  const ok = await w(async () => { for(const id of ids) await upd('actions', id, { inST:val, inSTDate:val ? day : '' }); });
  if(ok) toast(val ? 'Marked as entered in ServiceTitan' : 'Moved back to the ServiceTitan list', val ? () => markLogged(ids, false) : null);
}
async function createAccount(){
  const n = ui.newAcct; if(!n) return;
  if(!n.name.trim()){ toast('Give the account a name.'); return; }
  if(!n.due){ toast('Pick a due date for the first action.'); return; }
  const dup = S.accounts.find(a => norm(a.name) === norm(n.name));
  if(dup){ toast('Already in the record as '+dup.name+'.'); return; }
  let id = slug(n.name); while(accOf(id)) id += '-2';
  const acc = { name:n.name.trim(), accountType:n.accountType, relationship:n.relationship, contact:n.contact.trim(), phone:n.phone.trim(), email:n.email.trim(), address:n.address.trim(), otherContacts:'', entityType:'', segments:(n.segments || []).slice(), hours:'', dealValue:0, dealDate:'', region:'', estimates:[], kb:{}, closed:false, closedResult:'', closedDate:'', needsReview:false, reviewNotes:'', createdAt:today(), source:'app' };
  const ok = await w(async () => {
    await put('accounts', id, acc);
    await put('actions', newId('act'), { account:id, accountName:acc.name, type:'call', description:'First call', due:n.due, status:'open', contact:acc.contact, source:'app', createdAt:new Date().toISOString() });
  }, 'Account created');
  if(ok){ ui.newAcct = null; go('profile', id); }
}
async function draftEmail(x){
  if(ui.drafting.has(x.id)) return;
  const sample = await window.claude.use('sample');
  if(!sample){ toast('Drafting isn’t available in this view. Open the CRM from your Claude sidebar.'); return; }
  if(!String(x.description||'').trim()){ toast('Write the email prompt first.'); return; }
  const a = accOf(x.account) || {};
  ui.drafting.add(x.id); render();
  const logs = (IX.logs.get(x.account) || []).slice(0, 8).map(l => md(l.doneDate)+' '+(TYPES[l.type]||'')+' · '+(RESULTS[l.result]||'')+': '+String(l.resultNote||'').slice(0,400)).join('\n');
  const kb = a.kb || {};
  const me = repName() || 'the sales rep', meT = S.settings.repTitle ? ', '+S.settings.repTitle : '';
  const prompt = 'Write a short business email from '+me+meT+' at Hydromax Services (Evansville, IN area: liquid waste hauling and treatment, grease traps, septic, municipal sewer cleaning and CCTV, trenchless and underground repair, and a regional wastewater receiving station).\n'
    + 'Plain text, friendly and direct, under 160 words. Do not invent prices, dates or facts; use [brackets] for anything the sender must fill in. Sign off exactly: '+(repName() || '[Your name]')+'\\nHydromax Services\n\n'
    + 'Recipient: '+(a.contact || 'the contact')+' at '+(a.name || x.accountName)+((segsOf(a).join(', ') || a.entityType) ? ' ('+(segsOf(a).join(', ') || a.entityType)+')' : '')+'\n'
    + 'The sender’s instructions for this email: '+x.description+'\n'
    + (logs ? 'Recent history, newest first:\n'+logs+'\n' : '')
    + (kb.summary ? 'Background: '+kb.summary+'\n' : '')
    + (openDealsOf(x.account).length ? 'Open deals: '+openDealsOf(x.account).map(d => (d.title||'Deal')+' ('+(STAGE_LABEL[d.stage]||'')+', '+money(dval(d))+')').join('; ')+'\n' : '')
    + ((a.estimates||[]).length ? 'Open estimates: '+a.estimates.map(e => e.svc+' '+money(e.amount)+(e.count>1?' ('+e.count+' estimates)':'')).join('; ')+'\n' : '')
    + '\nReturn only JSON: {"subject": "...", "body": "..."}';
  try {
    const out = await sample.json(prompt, { modelTier:'default' });
    if(!out || !out.body) throw { code:'invalid_json' };
    await put('drafts', 'd-'+x.id, { account:x.account, accountName:a.name||'', actionId:x.id, to:a.contact||'', toEmail:a.email||'', subject:String(out.subject||''), body:String(out.body), summary:x.description, status:'open', createdAt:today(), sentAt:'', source:'app' });
    toast('Draft ready for '+(a.name||'this account'));
  } catch(e){
    toast(e && e.code === 'not_granted' ? 'Drafting needs your OK. Tap Draft email again and allow it.' : e && e.code === 'rate_limited' ? 'Claude is busy. Try Draft email again in a minute.' : 'Couldn’t draft that email. Try Draft email again.');
  }
  ui.drafting.delete(x.id); render();
}
async function markSent(did){
  const d = S.drafts.find(z => z.id === did); if(!d) return;
  const day = today();
  const x = d.actionId ? S.actions.find(z => z.id === d.actionId) : null;
  const note = 'Sent email: '+(d.subject||'')+(d.summary ? '. '+d.summary : '');
  const ok = await w(async () => {
    await upd('drafts', did, { status:'sent', sentAt:day });
    if(x && x.status === 'open') await upd('actions', x.id, { status:'done', result:'emailed', resultNote:note, doneDate:day, inST:false, inSTDate:'', contact:d.to||'' });
    else await put('actions', newId('log'), { account:d.account, accountName:d.accountName||'', type:'email', description:'Email', due:day, status:'done', result:'emailed', resultNote:note, doneDate:day, inST:false, inSTDate:'', contact:d.to||'', source:'app: draft sent', createdAt:new Date().toISOString() });
  });
  if(!ok) return;
  ui.armed = '';
  const a = accOf(d.account);
  if(a && !a.closed){
    ui.next[d.account] = { type:'call', description:'Follow up on email', due:addBiz(day, 3), after:'emailed' };
    toast('Logged as sent · set the next action'); go('profile', d.account);
  } else { toast('Logged as sent'); render(true); }
}
async function research(kind, extra){
  const id = newId('req');
  const doc = Object.assign({ kind, status:'pending', createdAt:new Date().toISOString(), note:'' }, extra);
  const ok = await w(() => put('requests', id, doc));
  if(!ok) return;
  const task = S.settings.researchTaskId;
  let err = '';
  try {
    const mcp = await window.claude.use('mcp');
    if(!mcp) err = 'not available in this view';
    else if(!task) err = 'research task not set up';
    else await mcp.callTool('Claude Code Remote', 'fire_trigger', { trigger_id:task, text:'Process request '+id+' (kind: '+kind+').' }, { cache:false });
  } catch(e){ err = (e && e.code) || 'error'; }
  if(err){ await upd('requests', id, { fireError:err }).catch(() => {}); toast('Saved the request, but couldn’t start Claude automatically.'); }
  else toast(kind === 'route' ? 'Claude is finding leads. They’ll appear here in a few minutes.' : 'Claude is researching this account.');
}
function zipsFor(day){
  return liveOpen().filter(x => x.type === 'visit' && x.due === day).map(x => (accOf(x.account)||{}).address||'').map(s => (s.match(/\b(\d{5})(?:-\d{4})?\b(?!.*\b\d{5}\b)/)||[])[1]).filter(Boolean);
}
async function generateRoute(){
  const day = ui.route.date || today();
  const zip = (ui.route.zip||'').trim();
  if(zip && !/^\d{5}$/.test(zip)){ toast('Enter a 5-digit ZIP code, or leave it blank.'); return; }
  const have = liveOpen().filter(x => x.type === 'visit' && x.due === day).length;
  const vpd = Number(S.settings.visitsPerDay) || 8;
  const raw = String(ui.route.count||'').trim();
  let count = raw ? parseInt(raw, 10) : vpd - have;
  if(raw && !(count >= 1 && count <= 10)){ toast('# of leads has to be between 1 and 10.'); return; }
  if(!raw && count <= 0){ toast(dayMD(day)+' already has '+have+' visits. Enter # of leads to add more.'); return; }
  count = Math.min(10, count);
  const anchors = liveOpen().filter(x => x.type === 'visit' && x.due === day).map(x => { const a = accOf(x.account)||{}; return { account:x.account, name:a.name||'', address:a.address||'' }; });
  await research('route', { date:day, zip:zip || (zipsFor(day)[0] || ''), count, anchors, homeZip:S.settings.homeZip || '' });
}
