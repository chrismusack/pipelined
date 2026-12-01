// ---------- REVIEW ----------
function reviewItems(){
  const out = [];
  S.accounts.forEach(a => { if(a.needsReview) out.push({ kind:'account', id:a.id, account:a.id, title:a.name, note:a.reviewNotes || 'New account from chat: confirm details.', date:a.createdAt||'' }); });
  allLogs().forEach(x => { if(x.needsReview) out.push({ kind:'log', id:x.id, account:x.account, title:accName(x), note:x.reviewNotes || 'Something was missing in this log.', date:x.doneDate, log:x }); });
  S.review.forEach(r => { if(r.status !== 'done') out.push({ kind:'item', id:r.id, title:r.title || 'Item', note:r.summary || '', guess:r.guess, from:r.from, date:r.received||'' }); });
  return out.sort((a,b) => String(b.date).localeCompare(String(a.date)));
}
function pReview(){
  const items = reviewItems();
  let html = '';
  if(!items.length) return html + '<div class="empty"><b>Nothing to review.</b> When you ramble a log into a CRM chat, anything Claude can’t pin down lands here.</div>';
  return html + '<div class="cards">'+items.map(it => '<article class="card" '+(it.account?'data-open="'+esc(it.account)+'"':'')+' tabindex="0"><div class="top"><span class="chip '+(it.kind==='item'?'brand':'late')+'">'+(it.kind==='account'?'New account':it.kind==='log'?'Log':'Email')+'</span><span class="mono muted" style="font-size:12.5px">'+md(it.date)+'</span></div>'
    + '<div class="nm">'+esc(it.title)+'</div>'
    + (it.log ? '<div class="desc">'+esc(RESULTS[it.log.result]||'')+': '+esc(String(it.log.resultNote||'').slice(0,140))+'</div>' : '')
    + '<div class="desc" style="-webkit-line-clamp:5">'+esc(it.note)+'</div>'
    + (it.guess ? '<div class="who">Best guess: '+esc(it.guess)+'</div>' : '')+(it.from ? '<div class="who">From: '+esc(it.from)+'</div>' : '')
    + '<div class="acts">'+(it.account ? '<button class="btn ghost sm" type="button" data-open="'+esc(it.account)+'">Open account</button>' : '')
    + '<button class="btn sm" type="button" data-a="'+(it.kind==='account'?'acct-reviewed':it.kind==='log'?'log-reviewed':'item-reviewed')+'" data-id="'+esc(it.id)+'" data-stop="1">'+ic('check')+'Mark reviewed</button></div></article>').join('')+'</div>';
}
