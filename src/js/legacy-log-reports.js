// ---------- LOG REPORTS ----------
function weekStart(){ const d = pd(today()); d.setDate(d.getDate() - ((d.getDay()+6) % 7)); return iso(d); }
function tagFor(a, logs){
  const at = atypeOf(a);
  if(at === 'vendor') return 'Vendor'; if(at === 'expert') return 'Industry expert';
  if(logs.some(isEstFollow)) return LANE_TAG.cold;
  return relOf(a) === 'Customer' ? LANE_TAG.existing : LANE_TAG.new;
}
function logLine(x, withAcct){
  const note = String(x.resultNote||'').split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => /[.!?)]$/.test(l) ? l : l+'.').join(' ');
  return (withAcct ? accName(x)+' – ' : '')+(TYPES[x.type]||x.type)+(x.contact ? ' ('+x.contact+')' : '')+' · '+(RESULTS[x.result]||x.result)+(x.inbound?' (inbound)':'')+(note ? ': '+note : '')+(x.nextNote ? ' Next: '+x.nextNote+'.' : '');
}
function pInbox(){
  const c = counts(), nSend = c.drafts, nRev = c.review, nSt = c.st;
  let tab = ui.inboxTab || (nSend ? 'send' : nRev ? 'review' : 'st');
  const tabs = [['send','Emails to send',nSend,'Emails'],['review','Items to review',nRev,'Review'],['st','ServiceTitan notes',nSt,'ST notes']];
  let html = '<div class="head"><div><h1>Inbox</h1></div><span class="info" tabindex="0" role="button" aria-label="About the Inbox" title="Emails to send: copy into Outlook, send, then Mark sent. Items to review: things Claude flagged from chat or email. ServiceTitan notes: copy into the project history, then tap Logged.">i</span></div>'
    + '<div class="subtabs" role="tablist" aria-label="Inbox">'+tabs.map(([k,l,n,sl]) => '<button type="button" role="tab" data-ibx="'+k+'" aria-selected="'+(tab===k)+'" aria-label="'+l+'"><span class="ll">'+l+'</span><span class="sl">'+sl+'</span> <span class="tcnt">'+n+'</span></button>').join('')+'</div>';
  html += tab === 'send' ? pDrafts() : tab === 'review' ? pReview() : logsByAccount();
  return html;
}
function stHead(a, id){ return a.stName && norm(a.stName) !== norm(a.name) ? a.stName+' ('+a.name+')' : (a.name || id); }
function stPage(){
  const n = new Set(stQueue().map(x => x.account)).size;
  return '<div class="head"><div><button class="btn ghost sm" type="button" data-a="st-back">'+ic('back')+'Actions</button><h1 style="margin-top:8px">For ServiceTitan</h1><p class="sub">'+n+' account'+(n === 1 ? '' : 's')+' with logs to paste into ServiceTitan project history. Copy a block, paste it, then tap Logged.</p></div></div>' + logsByAccount();
}
function stBlock(a){
  const logs = stQueue().filter(x => x.account === a.id).sort((p, q) => (p.doneDate||'').localeCompare(q.doneDate||''));
  if(!logs.length) return '';
  const bid = 'stp-'+String(a.id).replace(/[^a-z0-9-]/gi, '');
  return '<section class="panel"><div class="ph"><div><h2>For ServiceTitan</h2><span class="muted" style="font-size:13px">'+esc(stHead(a, a.id))+' · '+logs.length+' log'+(logs.length === 1 ? '' : 's')+' not in ServiceTitan yet</span></div><div class="row"><button class="btn ghost sm" type="button" data-copy="'+bid+'">'+ic('copy')+'Copy</button><button class="btn sm" type="button" data-a="logged" data-ids="'+esc(logs.map(x => x.id).join(','))+'">'+ic('check')+'Logged</button></div></div>'
    + '<pre class="copybox" id="'+bid+'">'+esc(logs.map(x => md(x.doneDate)+' – '+logLine(x, false)).join('\n'))+'</pre></section>';
}
function stQueue(){ return allLogs().filter(x => !x.inST && !QUIET[x.result] && atypeOf(accOf(x.account)) === 'customer'); }
function logsByAccount(){
  const L = ui.la, q = L.q.trim().toLowerCase();
  let logs = L.showLogged ? allLogs().filter(x => x.inST && atypeOf(accOf(x.account)) === 'customer') : stQueue();
  if(L.from) logs = logs.filter(x => x.doneDate >= L.from);
  if(L.to) logs = logs.filter(x => x.doneDate <= L.to);
  if(q) logs = logs.filter(x => accName(x).toLowerCase().includes(q));
  const by = new Map(); logs.forEach(x => { if(!by.has(x.account)) by.set(x.account, []); by.get(x.account).push(x); });
  const groups = [...by.entries()].sort((a,b) => accName(a[1][0]).localeCompare(accName(b[1][0])));
  let html = '<section class="panel"><div class="filters">'
    + '<label class="fld"><span>Account</span><input class="inp" type="search" id="la-q" value="'+esc(L.q)+'" placeholder="Account lookup"></label>'
    + '<label class="fld"><span>From</span><input class="inp" type="date" data-bind="la.from" data-rerender="1" value="'+esc(L.from)+'"></label>'
    + '<label class="fld"><span>To</span><input class="inp" type="date" data-bind="la.to" data-rerender="1" value="'+esc(L.to)+'"></label>'
    + sel('Show','la.showLogged', L.showLogged ? '1' : '', [['','Not yet in ServiceTitan'],['1','Already marked Logged']])
    + '</div></section>';
  if(!groups.length) return html + '<div class="empty"><b>'+(L.showLogged ? 'Nothing marked Logged in this range.' : 'Everything is in ServiceTitan.')+'</b>'+(L.showLogged?'':' New logs land here until you mark them Logged.')+'</div>';
  html += groups.map(([id, arr], i) => {
    arr.sort((a,b) => (a.doneDate||'').localeCompare(b.doneDate||''));
    const a = accOf(id) || {};
    const head = a.name ? stHead(a, id) : accName(arr[0]);
    const body = arr.map(x => md(x.doneDate)+' – '+logLine(x, false)).join('\n');
    return '<div class="blk"><div class="bh"><div><h3>'+esc(head)+'</h3><span class="muted" style="font-size:13px">'+arr.length+' log'+(arr.length>1?'s':'')+'</span></div><div class="row">'
      + '<button class="btn ghost sm" type="button" data-copy="st-'+i+'">'+ic('copy')+'Copy</button>'
      + (L.showLogged ? '<button class="btn ghost sm" type="button" data-a="unlogged" data-ids="'+esc(arr.map(x=>x.id).join(','))+'">Mark not logged</button>' : '<button class="btn sm" type="button" data-a="logged" data-ids="'+esc(arr.map(x=>x.id).join(','))+'">'+ic('check')+'Logged</button>')
      + '</div></div><pre class="copybox" id="st-'+i+'">'+esc(body)+'</pre></div>';
  }).join('');
  return html;
}
