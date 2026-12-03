// ---------- DRAFTS ----------
function pendingDrafts(){ return liveOpen().filter(x => x.type === 'autodraft' && !S.drafts.some(d => d.actionId === x.id)); }
function pDrafts(){
  const open = S.drafts.filter(d => d.status !== 'sent').sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const sent = S.drafts.filter(d => d.status === 'sent').sort((a,b) => String(b.sentAt).localeCompare(String(a.sentAt)));
  const pend = pendingDrafts().sort((a,b) => (a.due||'').localeCompare(b.due||''));
  let html = '';
  if(pend.length) html += '<section class="panel"><h2>Waiting to be drafted</h2>'
    + pend.map(x => '<div class="row" style="justify-content:space-between;padding:8px 0;border-top:1px solid var(--line)"><span><b>'+esc(accName(x))+'</b> · '+esc(x.description)+'</span><span class="row">'+draftBtn(x)+'</span></div>').join('')+'</section>';
  if(!open.length && !pend.length) html += '<div class="empty"><b>No drafts waiting.</b> Set a next action to “Auto-draft email” and Claude writes it for you.</div>';
  html += open.map((d, i) => {
    const a = accOf(d.account) || {};
    return '<section class="panel draft"><div class="ph"><div><h2>'+esc(a.name || d.accountName || d.account)+'</h2><p class="meta">To '+esc([d.to, d.toEmail || a.email].filter(Boolean).join(' · ') || a.contact || '—')+(d.createdAt ? ' · drafted '+nice(String(d.createdAt).slice(0,10)) : '')+'</p></div>'
      + '<button class="btn ghost sm" type="button" data-open="'+esc(d.account)+'">Profile '+ic('chev')+'</button></div>'
      + '<div class="fld"><span>Subject</span><div class="row"><pre class="copybox" id="ds-'+i+'" style="flex:1;padding:8px 10px">'+esc(d.subject||'')+'</pre><button class="btn ghost sm" type="button" data-copy="ds-'+i+'">'+ic('copy')+'Copy subject</button></div></div>'
      + '<pre class="copybox" id="db-'+i+'">'+esc(d.body||'')+'</pre>'
      + '<div class="row draft-acts"><button class="btn quiet dangertext" type="button" data-a="del-draft" data-id="'+esc(d.id)+'">'+ic('trash')+'Delete draft</button><span class="grow"></span><button class="btn ghost" type="button" data-copy="db-'+i+'">'+ic('copy')+'Copy email</button>'
      + (d.toEmail || a.email ? '<button class="btn ghost" type="button" data-copyval="'+esc(d.toEmail || a.email)+'" data-copylabel="Email address">'+ic('email')+'Copy address</button>' : '')
      + '<button class="btn '+(ui.armed==='sent:'+d.id?'armed':'')+'" type="button" data-a="sent" data-id="'+esc(d.id)+'">'+(ui.armed==='sent:'+d.id ? 'Tap again: I sent it' : ic('check')+'Mark sent')+'</button></div></section>';
  }).join('');
  if(sent.length) html += '<details class="panel"><summary class="row"><span class="chev">'+ic('chev')+'</span><h2>Sent</h2><span class="chip">'+sent.length+'</span></summary><div style="margin-top:10px;display:grid;gap:6px">'
    + sent.slice(0,40).map(d => '<div class="row" style="justify-content:space-between"><span><b>'+esc((accOf(d.account)||{}).name || d.accountName || '')+'</b> · '+esc(d.subject||'')+'</span><span class="mono muted">'+md(d.sentAt)+'</span></div>').join('')+'</div></details>';
  return html;
}
