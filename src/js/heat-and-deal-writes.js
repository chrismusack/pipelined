// ---------- HEAT: how likely working this action today leads to won revenue (0–100) ----------
const HEAT_BANDS = [[60,'red','Red hot'],[45,'hot','Hot'],[30,'warm','Warm'],[15,'warming','Warming'],[0,'cold','Cold']];
const HEAT_CONV = new Set(['discussion','meeting','meetingheld','estimatesent','dropin','won']);
const PROSPECT_CAP = 44; // prospects with no deal top out at Warm
const HEAT_STAGE = { lead:[6, 'early stage: lead'], qualified:[10, 'early stage: qualified'], scoping:[12, 'site visit stage'] };
const expOf = (d) => dval(d) * dealProb(d) / 100;
function heatCtx(){
  if(IX.hctx) return IX.hctx;
  const t = today(), vals = S.deals.filter(d => d.status === 'open').map(expOf).sort((a, b) => a - b);
  const due = S.actions.filter(x => x.type !== 'autodraft' && x.due && x.due <= t && (x.status === 'open' ? !(accOf(x.account)||{}).closed : x.doneDate === t));
  const open = due.filter(x => x.status === 'open').length;
  const dw = pd(t).getDay(), fri = addDays(t, dw === 6 ? 6 : dw === 0 ? 5 : 5 - dw);
  return IX.hctx = { t, vals, n:vals.length, mx:vals.length ? vals[vals.length - 1] : 0, f:due.length ? (due.length - open) / due.length : 1, fri };
}
function heatCalc(x){
  const c = heatCtx(), t = c.t, a = accOf(x.account) || {}, P = [], open = x.status === 'open';
  const ods = openDealsOf(x.account);
  let d = x.deal ? ods.find(z => z.id === x.deal) : null;
  if(!d && ods.length) d = ods.slice().sort((p, q) => expOf(q) - expOf(p))[0];
  if(d){
    const e = expOf(d);
    let p;
    if(c.n < 5) p = c.mx ? 40 * e / c.mx : 0;
    else { let lo = 0, eq = 0; for(const v of c.vals){ if(v < e) lo++; else if(v === e) eq++; } p = 40 * (lo + eq / 2) / c.n; }
    P.push([Math.round(p), money(dval(d))+' at '+dealProb(d)+'%']);
    // Version 10.3: once a deal is with Operations, quote age adds nothing; the deal stays quiet until its status passes 7 days.
    const q = withOps(d) ? null : quoteAge(d);
    if(q) P.push([q.age <= 7 ? 2 : q.age <= 30 ? 5 : 3, 'quote '+q.age+' day'+(q.age === 1 ? '' : 's')+' old']);
    const SB = HEAT_STAGE[d.stage]; if(SB) P.push([SB[0], SB[1]]);
    if(withOps(d)){ const o = opsClock(d); P.push(o.late ? [10, o.flag.toLowerCase()+' ('+o.n+' days)'] : [-8, 'Operations has it ('+OPS_STATUS[d.stage].toLowerCase()+')']); }
    const m = marginOf(d);
    if(m != null && m < MARGIN_MIN) P.push([-10, 'margin '+m+'%']); else P.push([5, 'counts toward goal']);
  } else if(relOf(a) === 'Customer') P.push([5, 'existing customer']);
  const L = IX.logs.get(x.account) || [];
  if(open && x.due && x.due >= t && x.due <= addDays(t, 1) && L.some(l => l.result === 'meeting' && l.meetingDate === x.due)) P.push([25, 'meeting '+(x.due === t ? 'today' : 'tomorrow')]);
  if(L.some(l => l.id !== x.id && l.doneDate && daysSince(l.doneDate) <= 5 && (HEAT_CONV.has(l.result) || l.inbound))) P.push([10, 'talked in the last 5 days']);
  const c90 = L.filter(l => l.doneDate && daysSince(l.doneDate) <= 90).length;
  if(c90) P.push([c90 < 4 ? c90 : c90 < 6 ? 4 : 5, c90+' log'+(c90 === 1 ? '' : 's')+' in 90 days']);
  if(open && x.due && x.due < t){ const o = daysSince(x.due); P.push([Math.min(5, o), o+' day'+(o === 1 ? '' : 's')+' overdue']); }
  if(open && x.due && x.due > t && x.due <= c.fri && c.f > 0){
    const dd = Math.round((pd(x.due) - pd(t)) / 864e5), b = Math.round(15 * c.f * (dd === 1 ? 1 : dd === 2 ? .66 : .33));
    if(b) P.push([b, 'today is clearing']);
  }
  let sc = Math.max(0, Math.min(100, P.reduce((n, p) => n + p[0], 0)));
  const capped = !d && relOf(a) !== 'Customer' && sc > PROSPECT_CAP;
  if(capped) sc = PROSPECT_CAP;
  const bd = HEAT_BANDS.find(b => sc >= b[0]);
  const why = P.filter(p => p[0] > 0).sort((p, q) => q[0] - p[0]).slice(0, 3).map(p => p[1]).concat(P.filter(p => p[0] < 0).map(p => p[1])).join(' · ') || 'nothing pushing it yet';
  return { s:sc, band:bd[1], label:bd[2], why:why+(capped ? ' · no deal yet, so it stays Warm' : '') };
}
function heatOf(x){ if(x.needsNext) return { s:0, band:'cold', label:'Next step', why:'waiting for a next step' }; let h = IX.heat && IX.heat.get(x.id); if(!h){ h = heatCalc(x); if(IX.heat) IX.heat.set(x.id, h); } return h; }
function isHot(x){ if(x.status !== 'open' || (accOf(x.account)||{}).closed) return false; const h = heatOf(x).s; return h >= 60 || (h >= 45 && !!x.due && x.due <= heatCtx().fri); }
function flameHtml(x, btn){
  const h = heatOf(x), inner = ic('flame')+'<b>'+h.s+'</b>', cls = 'flame h-'+h.band;
  return btn ? '<button type="button" class="'+cls+'" data-heat="'+esc(x.id)+'" aria-label="Heat '+h.s+', '+h.label+'. Tap for why" title="'+esc(h.label+' '+h.s+': '+h.why)+'">'+inner+'</button>'
             : '<span class="'+cls+'" title="'+esc(h.label+' '+h.s+': '+h.why)+'">'+inner+'</span>';
}
function heatGauge(){
  const t = today(), due = S.actions.filter(x => x.type !== 'autodraft' && x.due && x.due <= t);
  let left = 0, done = 0;
  for(const x of due){
    if(x.status === 'open' && !(accOf(x.account)||{}).closed) left += heatOf(x).s;
    else if(x.status === 'done' && x.doneDate === t) done += (x.heat != null && x.heat !== '' ? Number(x.heat) : heatOf(x).s);
  }
  const pct = left + done ? Math.round(done / (left + done) * 100) : 100;
  return '<div class="hgauge"><span class="hg-l">'+ic('flame')+'Heat cleared</span><div class="hg-bar" role="img" aria-label="Heat cleared today '+pct+'%"><i style="clip-path:inset(0 '+(100 - pct)+'% 0 0)"></i></div><b>'+pct+'%</b>'
    + '<span class="info" tabindex="0" role="button" aria-label="About heat cleared" title="The heat of what you logged today out of all the heat that was due today or overdue. Work the hottest first and this climbs fastest.">i</span></div>';
}
function staleInfo(d){ const q = quoteAge(d); return q && q.age > STALE_DAYS ? q : null; }
const dealsOf = (aid) => IX.deals.get(aid) || [];
const openDealsOf = (aid) => dealsOf(aid).filter(d => d.status === 'open');
const dealOf = (id) => S.deals.find(d => d.id === id);
const dealProb = (d) => d.status === 'won' ? 100 : d.status === 'lost' ? 0 : (d.probability != null && d.probability !== '' ? Number(d.probability) : (STAGE_PROB[d.stage] || 0));
const dval = (d) => Number(d.value) || 0;
const dsum = (arr) => arr.reduce((n, d) => n + dval(d), 0);
const wsum = (arr) => arr.reduce((n, d) => n + dval(d) * dealProb(d) / 100, 0);
const daysSince = (d) => d ? Math.round((pd(today()) - pd(d)) / 864e5) : null;
function lastTouch(aid){ const l = IX.logs.get(aid); return l && l.length ? l[0].doneDate : ''; }
function dealHealth(d){
  if(d.status !== 'open') return { warn:false, label:'' };
  const acts = IX.openAll.get(d.account) || [], st = staleInfo(d);
  if(withOps(d)){ const o = opsClock(d); return o.late ? { warn:true, ops:true, label:o.flag+' · '+o.n+' days' } : { warn:false, ops:true, label:OPS_STATUS[d.stage]+' · '+o.n+' day'+(o.n === 1 ? '' : 's')+(d.opsOwner ? ' · '+d.opsOwner : '') }; }
  if(st) return { warn:true, label:'Quote '+st.age+' days'+(acts.length ? '' : ' · no next action') };
  if(!acts.length) return { warn:true, label:'No next action' };
  const nx = acts.slice().sort((p,q) => (p.due||'9').localeCompare(q.due||'9'))[0];
  return { warn:false, label:(TYPES[nx.type]||'Action')+' '+(nx.due ? dayMD(nx.due) : '') };
}
function stageChip(d){
  if(d.status === 'won') return '<span class="chip ok">Won'+(d.wonDate ? ' '+dayMD(d.wonDate) : '')+'</span>';
  if(d.status === 'lost') return '<span class="chip late">Lost'+(d.lostDate ? ' '+dayMD(d.lostDate) : '')+'</span>';
  return '<span class="chip stg s-'+esc(d.stage)+'">'+esc(STAGE_LABEL[d.stage] || 'Lead')+'</span>';
}
function dealCard(d){
  const h = dealHealth(d), nxa = d.status === 'open' ? nextFor(d) : null;
  return '<article class="dcard'+(h.warn ? ' warn' : '')+(h.ops ? ' ops s-'+esc(d.stage) : '')+'" draggable="true" data-deal="'+esc(d.id)+'" tabindex="0" aria-label="'+esc((d.title||'Deal')+', '+accName(d))+'">'
    + '<div class="t">'+esc(d.title || 'Deal')+'</div><div class="a">'+esc(accName(d))+'</div>'
    + '<div class="r"><b>'+money(dval(d))+'</b>'+(marginOf(d) != null ? '<span class="mg'+(marginOf(d) < MARGIN_MIN ? ' bad' : '')+'">'+marginOf(d)+'% mgn</span>' : '')+'<span>'+dealProb(d)+'%</span></div>'
    + '<div class="m">'+(nxa ? flameHtml(nxa, false) : '')+(d.expectedClose ? '<span class="chip">Close '+dayMD(d.expectedClose)+'</span>' : '')+'<span class="nx'+(h.warn ? ' bad' : '')+'">'+esc(h.label)+'</span></div></article>';
}
function pDeals(){
  const D = ui.D, q = D.q.trim().toLowerCase(), rg = rangeOf(ui.R), g = { start:rg[0], deadline:rg[1] };
  const inP = (d) => !!d && d >= g.start && d <= g.deadline;
  const match = (d) => (D.service === 'all' || d.service === D.service) && (!D.source || D.source === 'all' || (d.leadSource || 'Not set') === D.source) && (!q || (accName(d)+' '+(d.title||'')).toLowerCase().includes(q));
  const open = S.deals.filter(d => d.status === 'open');
  const won = S.deals.filter(d => d.status === 'won'), lost = S.deals.filter(d => d.status === 'lost');
  const attn = open.filter(d => dealHealth(d).warn);
  let html = '<div class="head"><div><h1>Deals</h1><p class="sub">'+open.length+' open · '+money(dsum(open))+' · weighted '+money(wsum(open))+'</p></div><div class="row"><button class="btn ghost" type="button" data-a="ops-open">Operations report · '+open.filter(withOps).length+'</button><button class="btn" type="button" data-a="deal-new">'+ic('plus')+'New deal</button></div></div>';
  html += '<div class="subtabs" role="tablist">'+[['open','Pipeline',open.length],['won','Won',won.length],['lost','Lost',lost.length]].map(([k,l,n]) => '<button type="button" role="tab" data-dtab="'+k+'" aria-selected="'+(D.tab===k)+'">'+l+' <span class="muted">'+n+'</span></button>').join('')+'</div>';
  html += '<div class="atool"><label class="fld grow"><span class="sr">Search deals</span><input class="inp" type="search" id="deal-q" value="'+esc(D.q)+'" placeholder="Account or deal name" autocomplete="off"></label>'
    + '<label class="fld"><span class="sr">Service</span><select class="inp" data-bind="D.service" data-rerender="1">'+[['all','All services']].concat(SERVICES.map(s => [s, s])).map(([v,l]) => '<option value="'+esc(v)+'"'+(D.service===v?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span class="sr">Lead source</span><select class="inp" data-bind="D.source" data-rerender="1">'+[['all','All lead sources']].concat(LEAD_SOURCES.concat(['Not set']).map(s => [s, s])).map(([v,l]) => '<option value="'+esc(v)+'"'+((D.source||'all')===v?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'
    + (D.tab === 'open' ? '<button type="button" class="btn '+(D.attn ? '' : 'ghost')+'" data-a="deal-attn" aria-pressed="'+D.attn+'">'+(attn.length ? '<span class="dotw"></span>' : '')+'Needs attention · '+attn.length+'</button>' : '')+'</div>';
  if(D.stage && D.tab === 'open') html += '<div class="ftags"><button type="button" class="ftag" data-a="deal-stage-clear">Stage: '+esc(STAGE_LABEL[D.stage])+'<span class="x" aria-hidden="true">×</span></button></div>';
  if(D.tab !== 'open'){
    const rows = (D.tab === 'won' ? won : lost).filter(match).sort((a,b) => String(b.closedDate||'').localeCompare(String(a.closedDate||'')));
    if(!rows.length) return html + '<div class="empty"><b>No '+D.tab+' deals yet.</b></div>';
    const per = rows.filter(d => inP(d.closedDate));
    html += '<p class="muted" style="font-size:13.5px">'+money(dsum(rows))+' total · '+money(dsum(per))+' in the dashboard range ('+dayMD(g.start)+' – '+dayMD(g.deadline)+')</p>';
    return html + '<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Account</th><th>Deal</th><th>Type</th><th>Value</th><th>Margin</th>'+(D.tab==='lost'?'<th>Reason</th>':'')+'</tr></thead><tbody>'
      + rows.map(d => { const m = marginOf(d); return '<tr data-deal="'+esc(d.id)+'" class="'+(inP(d.closedDate)?'':'done')+'"><td class="dt">'+dayMD(d.closedDate)+'</td><td><span class="nm">'+esc(accName(d))+'</span></td><td>'+esc(d.title||'Deal')+'</td><td>'+esc(DTYPE_LABEL[dtypeOf(d)])+'</td><td class="mono">'+money(dval(d))+'</td><td class="mono'+(m != null && m < MARGIN_MIN ? ' bad' : '')+'">'+(m == null ? '—' : m+'%')+'</td>'+(D.tab==='lost'?'<td>'+esc(d.lostReason||'')+'</td>':'')+'</tr>'; }).join('')+'</tbody></table></div>';
  }
  let list = open.filter(match);
  if(D.attn) list = list.filter(d => dealHealth(d).warn);
  const stages = D.stage ? STAGES.filter(s => s[0] === D.stage) : STAGES;
  const sortD = (a, b) => (a.expectedClose||'9999').localeCompare(b.expectedClose||'9999') || dval(b) - dval(a);
  // Two phases: the rep's stages, then the Operations stages under one label (desktop: a band over the columns; phone: a heading before them).
  const grpOf = (k) => OPS_STAGES.includes(k) ? 'ops' : 'rep';
  const opsN = list.filter(withOps), grpHead = (g) => g === 'ops'
    ? '<div class="bgrp g-ops"><b>Operations</b><span>'+opsN.length+' · '+moneyK(dsum(opsN))+'</span>'+iIcon('Operations is working these deals. You track them and send the Operations report.')+'</div>'
    : '<div class="bgrp g-rep"><b>Your stages</b></div>';
  html += '<div class="board'+(D.stage ? ' one' : '')+'">'+stages.map(([k, l], i) => {
    const cards = list.filter(d => d.stage === k).sort(sortD), g = grpOf(k);
    return (!D.stage && (i === 0 || grpOf(stages[i - 1][0]) !== g) ? grpHead(g) : '')
      + '<section class="col c-'+g+' s-'+k+'" aria-label="'+esc(l)+'"><header><b>'+esc(l)+'</b><span>'+cards.length+' · '+moneyK(dsum(cards))+'</span></header><div class="col-b" data-drop="'+k+'">'
      + (cards.length ? cards.map(dealCard).join('') : '<div class="col-empty">Drop a deal here</div>')+'</div></section>';
  }).join('')+'</div>';
  if(!open.length) html += '<div class="empty"><b>No open deals yet.</b> Add one with New deal, or log “Estimate sent” on an account and add it to the pipeline from there.</div>';
  return html;
}
function handoffFields(d, bind, v){
  const owners = opsOwners(), cur = d.opsOwner || '', list = cur && !owners.includes(cur) ? owners.concat([cur]) : owners;
  return '<div class="fld w2 hoff"><span class="lbl">Operations'+(withOps(d) ? ' · '+OPS_STATUS[d.stage]+' · '+opsClock(d).n+' days' : '')+'</span></div>'
    + '<label class="fld'+(d.stage === 'handoff' && !cur ? ' miss' : '')+'"><span>Operations owner</span><select class="inp" '+bind('opsOwner')+'><option value="">— Pick —</option>'+list.map(o => '<option'+(cur===o?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Handed on</span><input class="inp" type="date" '+bind('handoffDate')+' value="'+v('handoffDate')+'"></label>'
    + '<label class="fld w2'+(d.stage === 'handoff' && !d.handoffNote ? ' miss' : '')+'"><span>Handoff note '+iIcon('What you learned in discovery, who the contact is and what happens next. It goes on the Operations report.')+'</span><textarea class="inp" rows="3" style="min-height:70px" '+bind('handoffNote')+' placeholder="Scope, site, contact, timing, anything Operations needs to quote it">'+v('handoffNote')+'</textarea></label>';
}
function dealFieldsHtml(d, isNew){
  const v = (k) => esc(d[k] == null ? '' : d[k]);
  const bind = (k) => isNew ? 'data-bind="dealForm.'+k+'"' : 'data-df="'+k+'" data-id="'+esc(d.id)+'"';
  const probAuto = d.probAuto !== false;
  return '<div class="dfields">'
    + (isNew && !d.account ? '<label class="fld w2 req"><span>Account <b>*</b></span><input class="inp" list="acct-dl2" data-bind="dealForm.accountName" value="'+v('accountName')+'" placeholder="Start typing" autocomplete="off"></label><datalist id="acct-dl2">'+S.accounts.map(a => '<option value="'+esc(a.name)+'">').join('')+'</datalist>' : '')
    + '<label class="fld w2 req"><span>Deal name <b>*</b></span><input class="inp" '+bind('title')+' value="'+v('title')+'" placeholder="e.g. Levee pipe cleaning" autocomplete="off"></label>'
    + '<label class="fld"><span>Value ($)</span><input class="inp mono" inputmode="decimal" '+bind('value')+' value="'+(dval(d) ? dval(d).toFixed(2) : '')+'" placeholder="0.00" autocomplete="off"></label>'
    + '<label class="fld'+(marginOf(d) != null && marginOf(d) < MARGIN_MIN ? ' miss' : '')+'"><span>Margin (%)</span><input class="inp mono" inputmode="decimal" '+bind('margin')+' value="'+(marginOf(d) == null ? '' : esc(d.margin))+'" placeholder="e.g. 42" autocomplete="off"></label>'
    + '<label class="fld"><span>Stage</span><select class="inp" '+bind('stage')+(isNew ? ' data-rerender="1"' : '')+'>'+STAGES.map(([k,l]) => '<option value="'+k+'"'+(d.stage===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Probability (%)</span><input class="inp mono" inputmode="numeric" '+bind('probability')+' value="'+(isNew ? '' : (probAuto ? '' : esc(d.probability)))+'" placeholder="'+(STAGE_PROB[d.stage||'lead'])+' (stage default)" autocomplete="off"></label>'
    + '<label class="fld"><span>Deal type</span><select class="inp" '+bind('dealType')+'>'+DTYPES.map(([k,l]) => '<option value="'+k+'"'+(dtypeOf(d)===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Expected close</span><input class="inp" type="date" '+bind('expectedClose')+' value="'+v('expectedClose')+'"></label>'
    + '<label class="fld"><span>Service</span><select class="inp" '+bind('service')+'><option value="">—</option>'+SERVICES.map(s => '<option'+(d.service===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>ST project #</span><input class="inp mono" '+bind('stProject')+' value="'+v('stProject')+'" autocomplete="off"></label>'
    + '<label class="fld"><span>Lead source</span><select class="inp" '+bind('leadSource')+'><option value="">—</option>'+LEAD_SOURCES.map(s => '<option'+(d.leadSource===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
    + (withOps(d) || d.opsOwner || d.handoffNote ? handoffFields(d, bind, v) : '')
    + '<label class="fld w2"><span>Notes</span><textarea class="inp" rows="2" style="min-height:52px" '+bind('notes')+'>'+v('notes')+'</textarea></label>'
    + '</div>';
}
function dealSheetHtml(){
  const st = ui.deal;
  let body = '';
  if(st.new){
    const d = ui.dealForm, a = d.account ? accOf(d.account) : null;
    body = '<div class="ph"><h2>New deal'+(a ? ' · '+esc(a.name) : '')+'</h2><button class="btn quiet sm" type="button" data-a="deal-close" aria-label="Close">✕</button></div>'
      + dealFieldsHtml(d, true)
      + '<div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="deal-close">Cancel</button><button class="btn" type="button" data-a="deal-create">Create deal</button></div>';
  } else {
    const d = dealOf(st.id);
    if(!d) return '';
    const acts = (IX.openAll.get(d.account) || []).filter(x => x.deal === d.id);
    const logs = (IX.logs.get(d.account) || []).filter(x => x.deal === d.id).slice(0, 6);
    body = '<div class="ph"><div><h2>'+esc(d.title || 'Deal')+'</h2><button type="button" class="linkb" data-open="'+esc(d.account)+'" style="padding:0">'+esc(accName(d))+' ›</button></div><button class="btn quiet sm" type="button" data-a="deal-close" aria-label="Close">✕</button></div>'
      + '<div class="row">'+stageChip(d)+'<span class="chip brand">'+money(dval(d))+'</span>'+marginChip(d)+'<span class="chip">'+esc(DTYPE_LABEL[dtypeOf(d)])+'</span><span class="chip">'+dealProb(d)+'% · weighted '+money(dval(d)*dealProb(d)/100)+'</span></div>'
      + dealFieldsHtml(d, false)
      + (d.status === 'open'
          ? (st.losing
              ? '<div class="blk"><label class="fld"><span>Why was it lost?</span><input class="inp" data-bind="deal.lostReason" value="'+esc(st.lostReason||'')+'" placeholder="Price, competitor, no budget, went quiet…"></label><div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="deal-lost-cancel">Back</button><button class="btn dangerfill" type="button" data-a="deal-lost-ok">Mark lost</button></div></div>'
              : '<div class="row dact"><button class="btn won" type="button" data-a="deal-won">'+ic('check')+'Mark won</button><button class="btn ghost dangertext" type="button" data-a="deal-lost">Mark lost</button></div>')
          : '<div class="row dact"><span class="muted">'+(d.status === 'won' ? 'Won' : 'Lost')+' on '+nice(d.closedDate)+(d.lostReason ? ' · '+esc(d.lostReason) : '')+'</span><button class="btn ghost" type="button" data-a="deal-reopen">Reopen</button></div>')
      + '<div class="dsec"><div class="lbl">Actions on this deal</div>'
      + (acts.length ? acts.map(x => '<div class="dact-row"><div class="row">'+typeChip(x.type)+statusCell(x)+'</div><span style="font-size:14px">'+esc(x.description||'')+'</span></div>').join('') : '<p class="muted" style="font-size:13.5px">No open action is linked to this deal.</p>')
      + '<button class="btn ghost sm" type="button" data-a="deal-add-action">'+ic('plus')+'Add action for this deal</button>'
      + (logs.length ? '<div class="lbl" style="margin-top:6px">Recent logs</div>'+logs.map(x => '<div class="muted" style="font-size:13px">'+md(x.doneDate)+' · '+esc(RESULTS[x.result]||'')+': '+esc(String(x.resultNote||'').slice(0,110))+'</div>').join('') : '')
      + '</div>'
      + ((d.history||[]).length ? '<details class="dsec"><summary class="lbl">Stage history</summary>'+(d.history||[]).map(h => '<div class="muted" style="font-size:13px">'+md(h.date)+' · '+esc(h.status ? (h.status === 'won' ? 'Won' : h.status === 'lost' ? 'Lost' : 'Reopened') : (STAGE_LABEL[h.stage]||h.stage))+'</div>').join('')+'</details>' : '')
      + '<div class="row" style="justify-content:flex-end"><button class="btn quiet sm dangertext" type="button" data-a="deal-del">'+ic('trash')+'Delete deal</button></div>';
  }
  return '<div class="scrim" data-a="deal-close"></div><aside class="dsheet" role="dialog" aria-label="Deal">'+body+'</aside>';
}
function dealsPanel(a){
  const ds = dealsOf(a.id), open = ds.filter(d => d.status === 'open'), closed = ds.filter(d => d.status !== 'open').sort((p,q) => String(q.closedDate||'').localeCompare(String(p.closedDate||'')));
  const row = (d) => '<button type="button" class="drow" data-deal="'+esc(d.id)+'"><span class="t">'+esc(d.title||'Deal')+'</span>'+stageChip(d)+(staleInfo(d) ? '<span class="chip late">Quote '+staleInfo(d).age+' days</span>' : '')+'<b class="mono">'+money(dval(d))+'</b>'+(d.status === 'open' ? '<span class="muted">'+dealProb(d)+'%'+(d.expectedClose ? ' · close '+dayMD(d.expectedClose) : '')+'</span>' : '')+'</button>';
  const ests = a.estimates || [];
  return '<section class="panel deals-card" aria-label="Deals"><div class="ph"><h2>'+ic('estimate')+'Deals</h2><div class="row">'+(open.length ? '<span class="chip dl">'+money(dsum(open))+' open</span>' : '')+'<button class="btn ghost sm" type="button" data-a="deal-new" data-id="'+esc(a.id)+'">'+ic('plus')+'New deal</button></div></div>'
    + (open.length ? '<div class="dlist">'+open.map(row).join('')+'</div>' : '<p class="muted" style="font-size:13.5px">No open deals.</p>')
    + (closed.length ? '<details><summary class="row"><span class="chev">'+ic('chev')+'</span><span class="lbl">Won / lost · '+closed.length+'</span></summary><div class="dlist" style="margin-top:8px">'+closed.map(row).join('')+'</div></details>' : '')
    + (ests.length ? '<details class="est"><summary class="row"><span class="chev">'+ic('chev')+'</span><span class="lbl">ServiceTitan estimates (reference) · '+money(ests.reduce((s,e)=>s+(e.amount||0),0))+'</span></summary><div style="display:grid;gap:8px;margin-top:8px">'
      + ests.map(e => '<div><div class="row" style="justify-content:space-between"><span>'+esc([e.svc, e.count>1 ? e.count+' estimates' : '', e.estDate ? 'from '+nice(e.estDate) : ''].filter(Boolean).join(' · '))+'</span><b class="mono">'+money(e.amount)+'</b></div>'
        + (e.lead ? '<p class="muted" style="font-size:13px">Coordinate with: '+esc(e.lead)+(e.leadChecked?' · cleared':'')+'</p>' : '')
        + (e.notes ? '<p style="font-size:13.5px;white-space:pre-wrap">'+esc(e.notes)+'</p>' : '')+'</div>').join('')+'</div></details>' : '')
    + '</section>';
}
function handoffPromptCard(a, p, b){
  return '<section class="panel dprompt"><div class="ph"><h2>'+ic('estimate')+'Handed to Operations. Track it as a deal?</h2></div><div class="dfields">'
    + '<label class="fld w2 req"><span>Deal name <b>*</b></span><input class="inp" '+b('title')+' value="'+esc(p.title||'')+'" placeholder="What’s the job?"></label>'
    + '<label class="fld"><span>Rough value ($)</span><input class="inp mono" inputmode="decimal" '+b('value')+' value="'+esc(p.value||'')+'" placeholder="Leave blank if unknown"></label>'
    + '<label class="fld"><span>Service</span><select class="inp" '+b('service')+'><option value="">—</option>'+SERVICES.map(s => '<option'+(p.service===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
    + '<label class="fld req"><span>Operations owner <b>*</b></span><select class="inp" '+b('owner')+'><option value="">— Pick —</option>'+opsOwners().map(o => '<option'+(p.owner===o?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Lead source</span><select class="inp" '+b('source')+'><option value="">—</option>'+LEAD_SOURCES.map(s => '<option'+(p.source===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'
    + '<label class="fld w2"><span>Handoff note</span><textarea class="inp" rows="3" '+b('note')+' placeholder="Scope, site, contact, timing">'+esc(p.note||'')+'</textarea></label>'
    + '</div><div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="dp-skip" data-id="'+esc(a.id)+'">Skip</button><button class="btn" type="button" data-a="dp-save" data-id="'+esc(a.id)+'">Add as Handed to Operations</button></div></section>';
}
function dealPromptCard(a){
  const p = ui.dealPrompt[a.id]; if(!p) return '';
  const b = (k) => 'data-bind="dealPrompt.'+esc(a.id)+'.'+k+'"';
  const d = p.dealId ? dealOf(p.dealId) : null;
  if(p.kind === 'handoff') return handoffPromptCard(a, p, b);
  const head = p.kind === 'estimate' ? 'Estimate sent. Add it to the pipeline?' : p.kind === 'won' ? 'Won! Record the deal so it counts.' : 'What did '+esc(d ? d.title || 'this deal' : 'this deal')+' close for?';
  return '<section class="panel dprompt"><div class="ph"><h2>'+ic('estimate')+head+'</h2></div><div class="dfields">'
    + (p.kind !== 'wonvalue' ? '<label class="fld w2 req"><span>Deal name <b>*</b></span><input class="inp" '+b('title')+' value="'+esc(p.title||'')+'" placeholder="What’s the job?"></label>' : '')
    + '<label class="fld req"><span>'+(p.kind === 'estimate' ? 'Estimate value ($)' : 'Won value ($)')+' <b>*</b></span><input class="inp mono" inputmode="decimal" '+b('value')+' value="'+esc(p.value||'')+'" placeholder="0.00"></label>'
    + '<label class="fld"><span>Margin (%)</span><input class="inp mono" inputmode="decimal" '+b('margin')+' value="'+esc(p.margin||'')+'" placeholder="e.g. 42"></label>'
    + (p.kind === 'estimate' ? '<label class="fld"><span>Expected close</span><input class="inp" type="date" '+b('close')+' value="'+esc(p.close||'')+'"></label><label class="fld"><span>Service</span><select class="inp" '+b('service')+'><option value="">—</option>'+SERVICES.map(s => '<option'+(p.service===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>' : '')
    + '</div><div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="dp-skip" data-id="'+esc(a.id)+'">Skip</button><button class="btn'+(p.kind === 'estimate' ? '' : ' won')+'" type="button" data-a="dp-save" data-id="'+esc(a.id)+'">'+(p.kind === 'estimate' ? 'Add to pipeline' : 'Save as won')+'</button></div></section>';
}
function dealSelect(aid, cur, bindAttr){
  const ods = openDealsOf(aid), curD = cur ? dealOf(cur) : null;
  if(!ods.length && !curD) return '';
  const opts = ods.slice(); if(curD && !ods.includes(curD)) opts.push(curD);
  return '<label class="fld"><span>Deal</span><select class="inp" '+bindAttr+'><option value="">— Not linked —</option>'+opts.map(d => '<option value="'+esc(d.id)+'"'+(cur===d.id?' selected':'')+'>'+esc((d.title||'Deal')+' · '+money(dval(d)))+'</option>').join('')+'</select></label>';
}
function funnelHtml(){
  const open = S.deals.filter(d => d.status === 'open');
  const g = goals(), inP = (d) => !!d && d >= g.start && d <= g.deadline;
  const won = S.deals.filter(d => d.status === 'won' && inP(d.wonDate));
  const rows = STAGES.map(([k, l]) => { const arr = open.filter(d => d.stage === k); return { k, l, n:arr.length, v:dsum(arr), w:wsum(arr) }; });
  const max = Math.max(1, ...rows.map(r => r.v));
  const bar = (r, i, cls) => { const pctW = Math.max(16, Math.round(Math.sqrt(r.v / max) * 100 * (1 - i * 0.06))); return '<button type="button" class="fn-row" '+(r.k ? 'data-stagego="'+r.k+'"' : 'data-dgo="won"')+'><span class="fn-l">'+esc(r.l)+'</span><span class="fn-track"><span class="fn-bar'+(cls?' '+cls:'')+(r.n ? '' : ' empty')+'" style="width:'+Math.min(100, pctW)+'%"><b>'+(r.n ? moneyK(r.v) : '—')+'</b></span></span><span class="fn-m">'+r.n+' deal'+(r.n===1?'':'s')+(r.k ? ' · wtd '+moneyK(r.w) : '')+'</span></button>'; };
  return '<section class="panel"><div class="ph"><h2>Pipeline funnel</h2><span class="muted" style="font-size:13px">Open deals by stage · tap a stage to see them</span></div><div class="funnel">'
    + rows.map((r, i) => bar(r, i)).join('')
    + bar({ k:'', l:'Won this period', n:won.length, v:dsum(won) }, rows.length, 'won')+'</div></section>';
}
function dealTiles(){
  const g = goals(), inP = (d) => !!d && d >= g.start && d <= g.deadline, t90 = addDays(today(), -90);
  const open = S.deals.filter(d => d.status === 'open');
  const won = S.deals.filter(d => d.status === 'won' && inP(d.wonDate));
  const w90 = S.deals.filter(d => d.status === 'won' && (d.wonDate||'') >= t90), l90 = S.deals.filter(d => d.status === 'lost' && (d.lostDate||'') >= t90);
  const tW = Number(g.targets.wonValue) || 0, wv = dsum(won);
  const rate = (w90.length + l90.length) ? Math.round(w90.length / (w90.length + l90.length) * 100) + '%' : '—';
  const avg = w90.length ? moneyK(dsum(w90) / w90.length) : '—';
  const t = (k, l, big, sub, cls, barPct) => '<button type="button" class="dtile'+(cls?' '+cls:'')+'" data-dgo="'+k+'"><span class="lbl">'+l+'</span><b>'+big+'</b>'+(barPct != null ? '<div class="bar"><i style="width:'+barPct+'%"></i></div>' : '')+'<span class="s">'+sub+'</span></button>';
  return '<div class="deals d5" aria-label="Deals">'
    + t('won','Won this period', moneyK(wv)+(tW ? '<small> / '+moneyK(tW)+'</small>' : ''), won.length+' deal'+(won.length===1?'':'s')+(tW ? '' : ' · set a $ goal in Edit goals'), 'won'+(tW && wv >= tW ? ' hit' : ''), tW ? Math.min(100, Math.round(wv / tW * 100)) : null)
    + t('open','Open pipeline', moneyK(dsum(open)), open.length+' open deal'+(open.length===1?'':'s'))
    + t('open','Weighted pipeline', moneyK(wsum(open)), 'value × probability')
    + t('won90','Win rate · 90 days', rate, w90.length+' won · '+l90.length+' lost')
    + t('won90','Avg won deal · 90 days', avg, w90.length ? 'from '+w90.length+' deal'+(w90.length===1?'':'s') : 'no wins yet')
    + '</div>';
}
// ---- deal writes ----
function parseMoney(v){ const raw = String(v == null ? '' : v).replace(/[$,\s]/g, ''); if(!raw) return 0; const n = parseFloat(raw); return n >= 0 ? Math.round(n * 100) / 100 : NaN; }
async function createDeal(f, extra){
  const a = accOf(f.account); if(!a) return null;
  const stage = STAGE_IX[f.stage] != null ? f.stage : 'lead', day = today();
  const p = String(f.probability||'').trim(), prob = p === '' ? STAGE_PROB[stage] : Math.max(0, Math.min(100, parseInt(p, 10) || 0));
  const id = newId('deal');
  const mg = parseMargin(f.margin), dtype = DTYPE_LABEL[f.dealType] ? f.dealType : (relOf(a) === 'Customer' ? 'existing' : 'new');
  const doc = Object.assign({ account:a.id, accountName:a.name, title:String(f.title||'').trim() || 'Deal', value:parseMoney(f.value) || 0, margin:Number.isNaN(mg) ? '' : mg, dealType:dtype, stage, probability:prob, probAuto:p === '', expectedClose:f.expectedClose || '', service:f.service || '', stProject:String(f.stProject||'').trim(), notes:String(f.notes||'').trim(), leadSource:f.leadSource || '', opsOwner:f.opsOwner || '', handoffNote:String(f.handoffNote||'').trim(), handoffDate:stage === 'handoff' ? (f.handoffDate || day) : '', status:'open', wonDate:'', lostDate:'', closedDate:'', lostReason:'', createdAt:new Date().toISOString(), stageDate:day, history:[{ stage, date:day }], source:'app' }, extra || {});
  const ok = await w(() => put('deals', id, doc));
  return ok ? id : null;
}
async function setStage(id, stage, note){
  const d = dealOf(id); if(!d || d.stage === stage && d.status === 'open') return;
  const day = today();
  const data = { stage, stageDate:day, history:(d.history||[]).concat([{ stage, date:day }]) };
  if(d.probAuto !== false) data.probability = STAGE_PROB[stage];
  if(d.status !== 'open'){ Object.assign(data, { status:'open', wonDate:'', lostDate:'', closedDate:'' }); }
  if(stage === 'handoff'){ data.handoffDate = day; if(note && !d.handoffNote) data.handoffNote = String(note).trim(); }
  const ok = await w(() => upd('deals', id, data), stage === 'handoff' ? 'Handed to Operations · add the owner and handoff note' : 'Moved to '+STAGE_LABEL[stage]);
  if(ok && stage === 'handoff' && (!d.opsOwner || !(d.handoffNote || data.handoffNote))) ui.deal = { id };
  if(ok) render(true);
}
async function closeDeal(id, status, reason, value){
  const d = dealOf(id); if(!d) return false;
  const day = today();
  const data = { status, closedDate:day, wonDate:status === 'won' ? day : '', lostDate:status === 'lost' ? day : '', lostReason:status === 'lost' ? String(reason||'').trim() : '', probability:status === 'won' ? 100 : 0, history:(d.history||[]).concat([{ status, date:day }]) };
  if(value != null) data.value = value;
  return await w(() => upd('deals', id, data), status === 'won' ? 'Deal won · '+money(value != null ? value : dval(d)) : 'Deal marked lost');
}
// After a log: move the linked (or only) open deal along, or offer to start / record one.
async function applyDealResult(aid, xid, r, note){
  const x = xid ? S.actions.find(z => z.id === xid) : null;
  const ods = openDealsOf(aid);
  const target = (x && x.deal && ods.find(d => d.id === x.deal)) || (ods.length === 1 ? ods[0] : null);
  if(target && xid && (!x || !x.deal) && ['won','lost','estimatesent','meeting','meetingheld','handedoff'].includes(r)) await w(() => upd('actions', xid, { deal:target.id }));
  if(r === 'won'){
    if(target && dval(target) > 0){ await closeDeal(target.id, 'won'); return; }
    if(target){ ui.dealPrompt[aid] = { kind:'wonvalue', dealId:target.id, value:'' }; return; }
    if(!ods.length) ui.dealPrompt[aid] = { kind:'won', title:'', value:'', xid:xid || '' };
    return;
  }
  if(r === 'lost'){ if(target) await closeDeal(target.id, 'lost', String(note||'').slice(0, 120)); return; }
  if(r === 'estimatesent'){
    if(target){ if(STAGE_IX[target.stage] < STAGE_IX.estimate) await setStage(target.id, 'estimate'); return; }
    if(!ods.length) ui.dealPrompt[aid] = { kind:'estimate', title:'', value:'', close:'', service:'', xid:xid || '' };
    return;
  }
  if(r === 'handedoff'){
    if(target){ if(STAGE_IX[target.stage] < STAGE_IX.handoff) await setStage(target.id, 'handoff', note); else ui.deal = { id:target.id }; return; }
    if(!ods.length) ui.dealPrompt[aid] = { kind:'handoff', title:'', value:'', service:'', owner:'', note:String(note||'').trim(), xid:xid || '' };
    return;
  }
  if((r === 'meeting' || r === 'meetingheld') && target && STAGE_IX[target.stage] < STAGE_IX.scoping) await setStage(target.id, 'scoping');
}
async function saveDealPrompt(aid){
  const p = ui.dealPrompt[aid]; if(!p) return;
  if(p.kind === 'handoff'){
    const v = parseMoney(p.value);
    if(!String(p.title||'').trim()){ toast('Give the deal a name.'); return; }
    if(Number.isNaN(v)){ toast('Enter a dollar amount, or leave it blank.'); return; }
    if(!p.owner){ toast('Pick the Operations owner.'); return; }
    const id = await createDeal({ account:aid, title:p.title, value:v || 0, stage:'handoff', service:p.service, opsOwner:p.owner, handoffNote:p.note, leadSource:p.source }, {});
    if(!id) return;
    if(p.xid) await w(() => upd('actions', p.xid, { deal:id }));
    if(ui.next[aid]) ui.next[aid].deal = id;
    delete ui.dealPrompt[aid]; toast('Added as Handed to Operations'); render(true); return;
  }
  const val = parseMoney(p.value), mg = parseMargin(p.margin);
  if(!(val > 0)){ toast('Enter the dollar value first.'); return; }
  if(Number.isNaN(mg)){ toast('Margin is a percent from 0 to 100.'); return; }
  if(p.kind === 'wonvalue'){ const ok = await closeDeal(p.dealId, 'won', '', val); if(ok){ if(mg !== '') await w(() => upd('deals', p.dealId, { margin:mg })); delete ui.dealPrompt[aid]; render(true); } return; }
  if(!String(p.title||'').trim()){ toast('Give the deal a name.'); return; }
  const day = today();
  const extra = p.kind === 'won' ? { status:'won', stage:'negotiating', probability:100, wonDate:day, closedDate:day, history:[{ status:'won', date:day }] } : { stage:'estimate' };
  const id = await createDeal({ account:aid, title:p.title, value:val, margin:mg, stage:'estimate', expectedClose:p.close, service:p.service }, extra);
  if(!id) return;
  if(p.xid) await w(() => upd('actions', p.xid, { deal:id }));
  if(ui.next[aid]) ui.next[aid].deal = id;
  delete ui.dealPrompt[aid];
  toast(p.kind === 'won' ? 'Won deal recorded · '+money(val) : 'Added to the pipeline · '+money(val)); render(true);
}
