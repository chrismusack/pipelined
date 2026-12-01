// ---------- DASHBOARD (v6: date range, $ goals, report) ----------
// Monthly $ targets (Ryan's Nov 2026 sheet): $30K won / $100K quoted per rep through January, then $40K / $133K.
const GOAL_DEFAULT = (ym) => ym <= '2027-01' ? { won:30000, quoted:100000 } : { won:40000, quoted:133000 };
const DTYPES = [['new','New customer'],['existing','Existing customer'],['price','Price increase']];
const DTYPE_LABEL = Object.fromEntries(DTYPES);
const MARGIN_MIN = 40, AGING_DAYS = STALE_DAYS;
const RPRESETS = [['today','Today'],['week','This week'],['mtd','Month to date'],['month','This month'],['last','Last month'],['custom','Custom']];
const RKEY = 'crm2-range';
ui.R = (() => { let s = {}; try { s = JSON.parse(lsGet(RKEY, '{}')) || {}; } catch(e){ s = {}; } return { preset:RPRESETS.some(p => p[0] === s.preset) ? s.preset : 'mtd', from:s.from || '', to:s.to || '', trail:Math.max(1, Math.min(365, Number(s.trail) || 90)), detail:'deals', agingOpen:false }; })();
function saveR(){ lsSet(RKEY, JSON.stringify({ preset:ui.R.preset, from:ui.R.from, to:ui.R.to, trail:ui.R.trail })); }
const gdoc = () => S.goals || {};
const repName = () => String(S.settings.repName || '').trim();
const repFirst = () => repName().split(/\s+/)[0] || '';
const inR = (s, f, t) => !!s && s >= f && s <= t;
const isWork = (s) => { const g = pd(s).getDay(); return g > 0 && g < 6; };
function monday(s){ const d = pd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
function monthBounds(ym){ const p = ym.split('-').map(Number); return [ym+'-01', ym+'-'+pad(new Date(p[0], p[1], 0).getDate())]; }
function workdaysIn(f, t){ let n = 0; for(let d = f; d <= t; d = addDays(d, 1)) if(isWork(d)) n++; return n; }
const numOrNull = (v) => v === '' || v == null || isNaN(Number(v)) ? null : Number(v);
function monthTarget(ym){
  const m = (gdoc().months || {})[ym] || {}, d = GOAL_DEFAULT(ym);
  return { won:numOrNull(m.won) ?? d.won, quoted:numOrNull(m.quoted) ?? d.quoted };
}
// One working day's share: the week override spread over 5 days, else the month target spread over its working days.
function dayTarget(s, noWeek){
  if(!isWork(s)) return { won:0, quoted:0 };
  const ym = s.slice(0, 7), mt = monthTarget(ym), b = monthBounds(ym), n = workdaysIn(b[0], b[1]) || 1;
  const base = { won:mt.won / n, quoted:mt.quoted / n };
  const wk = noWeek ? null : (gdoc().weeks || {})[monday(s)];
  if(!wk) return base;
  return { won:numOrNull(wk.won) != null ? Number(wk.won) / 5 : base.won, quoted:numOrNull(wk.quoted) != null ? Number(wk.quoted) / 5 : base.quoted };
}
function rangeTarget(f, t, noWeek){ let won = 0, quoted = 0, i = 0; for(let d = f; d <= t && i < 800; d = addDays(d, 1), i++){ const x = dayTarget(d, noWeek); won += x.won; quoted += x.quoted; } return { won, quoted }; }
function rangeOf(R){
  const t = today();
  if(R.preset === 'today') return [t, t];
  if(R.preset === 'week'){ const m = monday(t); return [m, addDays(m, 4)]; }
  if(R.preset === 'month') return monthBounds(t.slice(0, 7));
  if(R.preset === 'last'){ const d = pd(t); d.setDate(1); d.setMonth(d.getMonth() - 1); return monthBounds(iso(d).slice(0, 7)); }
  if(R.preset === 'custom'){ let f = R.from || t, e = R.to || f; if(e < f){ const z = f; f = e; e = z; } return [f, e]; }
  return [t.slice(0, 7)+'-01', t];
}
const rangeLabel = (f, t) => f === t ? DOWL[pd(f).getDay()]+', '+nice(f)+', '+pd(f).getFullYear() : nice(f)+' – '+nice(t)+', '+pd(t).getFullYear();
const dtypeOf = (d) => DTYPE_LABEL[d.dealType] ? d.dealType : (relOf(accOf(d.account)) === 'Customer' ? 'existing' : 'new');
const marginOf = (d) => numOrNull(d.margin);
function wMargin(arr){ let v = 0, m = 0; for(const d of arr){ const g = marginOf(d); if(g == null || !(dval(d) > 0)) continue; v += dval(d); m += dval(d) * g; } return v ? m / v : null; }
function parseMargin(v){ const raw = String(v == null ? '' : v).replace(/[%\s]/g, ''); if(!raw) return ''; const n = parseFloat(raw); return n >= 0 && n <= 100 ? Math.round(n * 10) / 10 : NaN; }
function marginChip(d){ const m = marginOf(d); if(m == null) return ''; return '<span class="chip '+(m < MARGIN_MIN ? 'late' : 'ok')+'">'+m+'% margin'+(m < MARGIN_MIN ? ' · under '+MARGIN_MIN+'%' : '')+'</span>'; }
// Estimate events: a deal moving into Estimate sent, or an "Estimate sent" log linked to it.
function estEvents(){
  const m = new Map(), add = (id, d) => { if(!id || !d) return; if(!m.has(id)) m.set(id, new Set()); m.get(id).add(String(d).slice(0, 10)); };
  for(const d of S.deals) for(const h of (d.history || [])) if(h && h.stage === 'estimate') add(d.id, h.date);
  for(const x of S.actions) if(x.status === 'done' && x.result === 'estimatesent' && x.deal) add(x.deal, x.doneDate);
  return m;
}
function estimatesIn(f, t, ev){
  ev = ev || estEvents(); const out = [];
  for(const d of S.deals){ const s = ev.get(d.id); if(!s) continue; const ds = [...s].filter(x => inR(x, f, t)).sort(); if(ds.length) out.push({ d, date:ds[0] }); }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
const wonIn = (f, t) => S.deals.filter(d => d.status === 'won' && inR(d.wonDate, f, t));
const lostIn = (f, t) => S.deals.filter(d => d.status === 'lost' && inR(d.lostDate, f, t));
const logsIn = (f, t) => allLogs().filter(x => inR(x.doneDate, f, t) && String(x.source || '').indexOf('ServiceTitan import') !== 0);
function nextFor(d){ const acts = IX.openAll.get(d.account) || [], linked = acts.filter(x => x.deal === d.id), pool = linked.length ? linked : acts; return pool.slice().sort((p, q) => (p.due || '9').localeCompare(q.due || '9'))[0] || null; }
function agingEstimates(){
  return S.deals.map(d => { const q = staleInfo(d); return q ? { d, sent:q.sent, age:q.age } : null; }).filter(Boolean).sort((a, b) => b.age - a.age || dval(b.d) - dval(a.d));
}
function closeRate(n){
  const t = today(), f = addDays(t, -(n - 1)), q = estimatesIn(f, t), w = wonIn(f, t);
  const qv = q.reduce((s, r) => s + dval(r.d), 0), wv = dsum(w);
  return { f, t, qv, wv, qn:q.length, wn:w.length, pct:qv ? wv / qv * 100 : null };
}
// Business-development leading numbers: what the rep controls before Operations quotes anything.
const CONVO = { discussion:1, meeting:1, dropin:1 };
function bdNums(f, t, logs){
  const newAccts = S.accounts.filter(a => (a.accountType || 'customer') === 'customer' && inR(String(a.createdAt || '').slice(0, 10), f, t));
  const newDeals = S.deals.filter(d => inR(String(d.createdAt || '').slice(0, 10), f, t));
  const convos = logs.filter(x => CONVO[x.result] && !x.inbound), walked = logs.filter(x => x.result === 'meetingheld');
  const hand = S.deals.filter(d => (d.history || []).some(h => h && h.stage === 'handoff' && inR(String(h.date || '').slice(0, 10), f, t)));
  const weeks = Math.max(1, workdaysIn(f, t) / 5);
  return { newAccts, newDeals, convos, walked, hand, perWeek:hand.length / weeks };
}
function bySource(arr){ return LEAD_SOURCES.concat(['Not set']).map(s => { const a = arr.filter(d => (d.leadSource || 'Not set') === s); return { s, n:a.length, v:dsum(a) }; }).filter(r => r.n); }
function dashData(){
  const [f, t] = rangeOf(ui.R), ev = estEvents();
  const est = estimatesIn(f, t, ev), won = wonIn(f, t), lost = lostIn(f, t), logs = logsIn(f, t);
  return { f, t, wd:workdaysIn(f, t), tg:rangeTarget(f, t), est, qv:est.reduce((s, r) => s + dval(r.d), 0), won, wv:dsum(won), lost, lv:dsum(lost), logs, accts:new Set(logs.map(x => x.account)).size, aging:agingEstimates(), cr:closeRate(ui.R.trail), bd:bdNums(f, t, logs) };
}
const pctOf = (v, t) => t > 0 ? Math.round(v / t * 100) : 0;
function gTile(key, label, v, target, sub){
  const p = pctOf(v, target), hit = target > 0 && v >= target;
  return '<div class="gtile'+(hit ? ' hit' : '')+'" data-gt="'+key+'"><div class="gt-h"><span class="lbl">'+label+'</span><span class="pct">'+(target > 0 ? p+'%' : '—')+'</span></div>'
    + '<div class="gv"><b>'+money(v)+'</b><small>of '+money(Math.round(target))+' target</small></div>'
    + '<div class="bar big" role="img" aria-label="'+p+'% of target"><i style="width:'+Math.min(100, p)+'%"></i></div><span class="s">'+sub+'</span></div>';
}
function typeRows(arr){ return DTYPES.map(([k, l]) => { const a = arr.filter(d => dtypeOf(d) === k); return { k, l, n:a.length, v:dsum(a) }; }); }
function typeCard(title, arr, cls, key){
  const rows = typeRows(arr), max = Math.max(1, ...rows.map(r => r.v)), wm = wMargin(arr), under = arr.filter(d => marginOf(d) != null && marginOf(d) < MARGIN_MIN).length, noM = arr.filter(d => marginOf(d) == null).length;
  return '<section class="panel mcard"><div class="ph"><h2>'+title+'</h2><span class="mc-tot '+cls+'">'+money(dsum(arr))+'<small> · '+arr.length+' deal'+(arr.length === 1 ? '' : 's')+'</small></span></div>'
    + '<div class="hbars">'+rows.map(r => '<div class="hb"><span>'+r.l+'</span><div class="bar"><i class="'+cls+'" style="width:'+(r.v ? Math.max(3, Math.round(r.v / max * 100)) : 0)+'%"></i></div><span class="n">'+money(r.v)+' · '+r.n+'</span></div>').join('')+'</div>'
    + (key === 'won' && arr.length ? '<p class="mc-foot">'+(wm != null ? 'Avg margin <b>'+Math.round(wm)+'%</b>' : 'No margins entered')+(under ? ' · <span class="bad">'+under+' under '+MARGIN_MIN+'%</span>' : '')+(noM && wm != null ? ' · '+noM+' without margin' : '')+'</p>' : '')
    + (arr.length ? '' : '<p class="muted mc-foot">None in this range.</p>')+'</section>';
}
function bdHtml(D){
  const b = D.bd, n = (v, l, sub, hero) => '<div class="bn'+(hero ? ' bnhi' : '')+'"><b>'+v+'</b><span>'+l+'</span>'+(sub ? '<small>'+sub+'</small>' : '')+'</div>';
  return '<section class="panel"><div class="ph"><h2>Business development '+iIcon('Leading numbers you control. Handoffs to Operations per week is the early warning: fewer handoffs now means fewer quotes in a few weeks.')+'</h2></div><div class="bdnums">'
    + n(b.hand.length, 'Handoffs to Operations', (Math.round(b.perWeek * 10) / 10)+' per week', true)
    + n(b.newAccts.length, 'New accounts', b.newDeals.length+' new deal'+(b.newDeals.length === 1 ? '' : 's'))
    + n(b.convos.length, 'Discovery conversations', 'Discussions, meetings set, drop-ins')
    + n(b.walked.length, 'Site visits walked', 'Logged as meeting / site visit held')+'</div></section>';
}
function opsCard(){
  const rows = S.deals.filter(withOps), late = rows.filter(d => opsClock(d).late);
  const st = OPS_STAGES.map(k => { const r = rows.filter(d => d.stage === k); return '<div class="opsst s-'+k+'"><span class="dot"></span><span class="l">'+esc(OPS_STATUS[k])+'</span><b>'+r.length+'</b><span class="mono">'+moneyK(dsum(r))+'</span></div>'; }).join('');
  return '<section class="panel mcard opscard"><div class="ph"><h2>Operations</h2><span class="mc-tot">'+money(dsum(rows))+'<small> · '+rows.length+' deal'+(rows.length === 1 ? '' : 's')+'</small></span></div>'
    + (rows.length ? '<div class="opsstl">'+st+'</div>'+(late.length ? '<p class="mc-foot"><span class="bad">'+late.length+' need'+(late.length === 1 ? 's' : '')+' a check-in</span> (over '+OPS_DAYS+' days in status)</p>' : '') : '<p class="muted mc-foot">No open deals are with Operations right now.</p>')
    + '<div class="row"><button class="btn ghost sm" type="button" data-a="ops-open">Open Operations report</button></div></section>';
}
function sourceCard(D){
  const q = bySource(D.est.map(r => r.d)), w = bySource(D.won), all = [...new Set(q.map(r => r.s).concat(w.map(r => r.s)))];
  const max = Math.max(1, ...q.map(r => r.v), ...w.map(r => r.v)), get = (arr, s) => arr.find(r => r.s === s) || { n:0, v:0 };
  return '<section class="panel mcard"><div class="ph"><h2>By lead source</h2></div>'
    + (all.length ? '<div class="hbars">'+all.map(s => { const a = get(q, s), b = get(w, s); return '<div class="hb"><span>'+esc(s)+'</span><div class="bar"><i class="t-estimate" style="width:'+(a.v ? Math.max(3, Math.round(a.v / max * 100)) : 0)+'%"></i></div><span class="n">Quoted '+money(a.v)+' · Won '+money(b.v)+'</span></div>'; }).join('')+'</div>' : '<p class="muted mc-foot">No quotes or wins in this range.</p>')+'</section>';
}
function touchCard(D){
  const by = Object.keys(TYPES).map(k => [k, D.logs.filter(x => x.type === k).length]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...by.map(r => r[1]));
  return '<section class="panel mcard"><div class="ph"><h2>Touchpoints</h2></div><div class="tp2"><div><b>'+D.accts+'</b><span>Accounts touched</span></div><div><b>'+D.logs.length+'</b><span>Total logs</span></div></div>'
    + (by.length ? '<div class="hbars">'+by.map(([k, n]) => '<div class="hb"><span>'+esc(TYPES[k])+'</span><div class="bar"><i class="t-'+k+'" style="width:'+Math.max(3, Math.round(n / max * 100))+'%"></i></div><span class="n">'+n+'</span></div>').join('')+'</div>' : '<p class="muted mc-foot">No logs in this range.</p>')+'</section>';
}
function crCard(cr){
  return '<section class="panel mcard"><div class="ph"><h2>Close rate</h2><label class="trail"><span>Trailing</span><input class="inp mono" id="cr-days" inputmode="numeric" maxlength="3" value="'+ui.R.trail+'" aria-label="Trailing days"><span>days</span></label></div>'
    + '<div class="crbig">'+(cr.pct == null ? '—' : Math.round(cr.pct)+'%')+'</div>'
    + '<p class="mc-foot">'+money(cr.wv)+' won ÷ '+money(cr.qv)+' quoted · '+dayMD(cr.f)+' – '+dayMD(cr.t)+'</p><p class="muted mc-foot">By count: '+cr.wn+' / '+cr.qn+' <span class="info" tabindex="0" role="button" aria-label="About close rate" title="Dollars won ÷ dollars quoted over the trailing days you type. It ignores the date range above.">i</span></p></section>';
}
function agingHtml(ag){
  const tot = ag.reduce((s, r) => s + dval(r.d), 0);
  return '<details class="panel" id="agingd"'+(ui.R.agingOpen ? ' open' : '')+'><summary class="ph"><span class="row"><span class="chev">'+ic('chev')+'</span><h2>Aging estimates</h2><span class="chip'+(ag.length ? ' late' : ' ok')+'">'+ag.length+'</span></span><span class="muted" style="font-size:13px">'+money(tot)+' · open estimates older than '+AGING_DAYS+' days</span></summary>'
    + (ag.length ? '<div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>Customer</th><th>Deal</th><th>Value</th><th>Sent</th><th>Age</th><th>Next action</th><th>Action description</th></tr></thead><tbody>'
      + ag.map(r => { const nx = nextFor(r.d); return '<tr data-deal="'+esc(r.d.id)+'"><td><span class="nm">'+esc(accName(r.d))+'</span></td><td>'+esc(r.d.title || 'Deal')+'</td><td class="mono">'+money(dval(r.d))+'</td><td class="dt">'+dayMD(r.sent)+'</td><td class="mono">'+r.age+'d</td><td>'+(nx ? typeChip(nx.type)+' '+(isAI(nx) && !nx.due ? '' : dueChip(nx.due)) : '<span class="chip late">No next action</span>')+'</td><td class="desc">'+esc(nx ? nx.description || '' : '')+'</td></tr>'; }).join('')
      + '</tbody></table></div>' : '<p class="muted" style="margin-top:10px">No open estimate is older than '+AGING_DAYS+' days.</p>')+'</details>';
}
function dealEvents(D){
  const ev = D.est.map(r => ({ date:r.date, d:r.d, what:'Estimate sent' }));
  D.won.forEach(d => ev.push({ date:d.wonDate, d, what:'Won' })); D.lost.forEach(d => ev.push({ date:d.lostDate, d, what:'Lost' }));
  return ev.sort((a, b) => b.date.localeCompare(a.date) || accName(a.d).localeCompare(accName(b.d)));
}
function detailHtml(D){
  const ev = dealEvents(D), logs = D.logs.slice().sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || '') || accName(a).localeCompare(accName(b)));
  const tab = ui.R.detail === 'logs' ? 'logs' : 'deals';
  let html = '<section class="panel"><div class="ph"><h2>Detail</h2><span class="muted" style="font-size:13px">'+rangeLabel(D.f, D.t)+'</span></div><div class="subtabs" role="tablist"><button type="button" role="tab" data-dtl="deals" aria-selected="'+(tab === 'deals')+'">Deal activity <span class="muted">'+ev.length+'</span></button><button type="button" role="tab" data-dtl="logs" aria-selected="'+(tab === 'logs')+'">Logs <span class="muted">'+logs.length+'</span></button></div>';
  if(tab === 'deals') html += ev.length ? '<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Account</th><th>Deal</th><th>Event</th><th>Type</th><th>Value</th><th>Margin</th></tr></thead><tbody>'
      + ev.map(e => { const m = marginOf(e.d); return '<tr data-deal="'+esc(e.d.id)+'"><td class="dt">'+dayMD(e.date)+'</td><td><span class="nm">'+esc(accName(e.d))+'</span></td><td>'+esc(e.d.title || 'Deal')+'</td><td><span class="chip'+(e.what === 'Won' ? ' ok' : e.what === 'Lost' ? ' late' : '')+'">'+e.what+'</span></td><td>'+DTYPE_LABEL[dtypeOf(e.d)]+'</td><td class="mono">'+money(dval(e.d))+'</td><td class="mono'+(m != null && m < MARGIN_MIN ? ' bad' : '')+'">'+(m == null ? '—' : m+'%')+'</td></tr>'; }).join('')+'</tbody></table></div>'
    : '<p class="muted">No estimates sent, won or lost in this range.</p>';
  else html += logs.length ? '<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Account</th><th>Type</th><th>Result</th><th>Note</th></tr></thead><tbody>'
      + logs.slice(0, 400).map(x => '<tr data-open="'+esc(x.account)+'"><td class="dt">'+dayMD(x.doneDate)+'</td><td><span class="nm">'+esc(accName(x))+'</span></td><td>'+typeChip(x.type)+'</td><td>'+esc(RESULTS[x.result] || '')+(x.inbound ? ' <span class="chip">Inbound</span>' : '')+'</td><td class="desc">'+esc(String(x.resultNote || '').slice(0, 160))+'</td></tr>').join('')+'</tbody></table></div>'
      + (logs.length > 400 ? '<p class="muted">Showing the latest 400. The PDF includes all '+logs.length+'.</p>' : '')
    : '<p class="muted">No logs in this range.</p>';
  return html+'</section>';
}
function funnelHtml(won){
  const open = S.deals.filter(d => d.status === 'open');
  const rows = STAGES.map(([k, l]) => { const arr = open.filter(d => d.stage === k); return { k, l, n:arr.length, v:dsum(arr), w:wsum(arr) }; });
  const max = Math.max(1, ...rows.map(r => r.v));
  const bar = (r, i, cls) => { const pctW = Math.max(16, Math.round(Math.sqrt(r.v / max) * 100 * (1 - i * 0.06))); return '<button type="button" class="fn-row" '+(r.k ? 'data-stagego="'+r.k+'"' : 'data-dgo="won"')+'><span class="fn-l">'+esc(r.l)+'</span><span class="fn-track"><span class="fn-bar'+(cls ? ' '+cls : '')+(r.n ? '' : ' empty')+'" style="width:'+Math.min(100, pctW)+'%"><b>'+(r.n ? moneyK(r.v) : '—')+'</b></span></span><span class="fn-m">'+r.n+' deal'+(r.n === 1 ? '' : 's')+(r.k ? ' · wtd '+moneyK(r.w) : '')+'</span></button>'; };
  won = won || [];
  return '<section class="panel"><div class="ph"><h2>Pipeline funnel</h2><span class="muted" style="font-size:13px">'+open.length+' open · '+money(dsum(open))+' · weighted '+money(wsum(open))+'</span></div><div class="funnel">'
    + rows.map((r, i) => bar(r, i)).join('')
    + bar({ k:'', l:'Won in range', n:won.length, v:dsum(won) }, rows.length, 'won')+'</div></section>';
}
function pDashboard(){
  const D = dashData(), R = ui.R, c = counts(), h = new Date().getHours(), td = today();
  const wm = wMargin(D.won);
  let html = '<div class="head"><div><h1>Good '+(h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening')+'</h1><p class="sub">'+DOWL[pd(td).getDay()]+', '+MON[pd(td).getMonth()]+' '+pd(td).getDate()+'</p></div>'
    + '<div class="row"><button class="btn ghost" type="button" data-a="editgoals">'+(ui.editGoals ? 'Close' : 'Edit goals')+'</button><button class="btn" type="button" data-a="pdf-dash"'+(ui.pdfBusy ? ' disabled' : '')+'>'+(ui.pdfBusy ? '<span class="spin"></span>Building…' : ic('logs')+'Save PDF')+'</button></div></div>';
  if(ui.editGoals) html += goalsForm();
  html += '<section class="rbar" aria-label="Date range"><div class="days" role="group" aria-label="Range">'+RPRESETS.map(([k, l]) => '<button type="button" data-rp="'+k+'" aria-pressed="'+(R.preset === k)+'"><span>'+l+'</span></button>').join('')+'</div>'
    + '<div class="rdates"><label class="fld"><span>From</span><input class="inp" type="date" id="rg-from" value="'+D.f+'"></label><label class="fld"><span>To</span><input class="inp" type="date" id="rg-to" value="'+D.t+'"></label><p class="rlabel"><b>'+rangeLabel(D.f, D.t)+'</b><span>'+D.wd+' working day'+(D.wd === 1 ? '' : 's')+' <span class="info" tabindex="0" role="button" aria-label="About targets" title="Targets are your monthly goals spread across working days (Mon–Fri). Week overrides in Edit goals replace a week’s share.">i</span></span></p></div></section>';
  html += '<div class="gtiles">'
    + gTile('won', 'Won', D.wv, D.tg.won, D.won.length+' deal'+(D.won.length === 1 ? '' : 's')+(wm != null ? ' · avg margin '+Math.round(wm)+'%' : ''))
    + gTile('quoted', 'Quoted · estimates sent', D.qv, D.tg.quoted, D.est.length+' estimate'+(D.est.length === 1 ? '' : 's')+' sent'+(D.est.length ? ' · avg '+money(D.qv / D.est.length) : ''))
    + '</div>';
  html += bdHtml(D);
  html += '<div class="mgrid">'+opsCard()+typeCard('Won this period', D.won, 'won', 'won')+typeCard('Lost this period', D.lost, 'lost', 'lost')+crCard(D.cr)+sourceCard(D)+touchCard(D)+'</div>';
  html += agingHtml(D.aging) + funnelHtml(D.won) + detailHtml(D);
  return html;
}
function stat(page, n, label, hot, logtab, metric){ return '<button type="button" class="stat'+(hot ? ' hot' : '')+'" '+(metric ? 'data-metric="'+metric+'"' : 'data-go="'+page+'"')+'><b>'+n+'</b><span>'+label+'</span></button>'; }
// ---- goals editor ----
function weeksOf(ym){ const b = monthBounds(ym), out = []; for(let m = monday(b[0]); m <= b[1]; m = addDays(m, 7)) out.push(m); return out; }
function initGoalDraft(ym){
  const t = monthTarget(ym), weeks = {};
  weeksOf(ym).forEach(m => { const o = (gdoc().weeks || {})[m] || {}; weeks[m] = { won:numOrNull(o.won) != null ? String(o.won) : '', quoted:numOrNull(o.quoted) != null ? String(o.quoted) : '' }; });
  return { ym, won:String(t.won), quoted:String(t.quoted), weeks, name:S.settings.repName || '', title:S.settings.repTitle || '' };
}
function goalsForm(){
  const e = ui.goalDraft || (ui.goalDraft = initGoalDraft(today().slice(0, 7)));
  const opts = []; const d0 = pd(today()); d0.setDate(1); d0.setMonth(d0.getMonth() - 2);
  for(let i = 0; i < 10; i++){ const ym = iso(d0).slice(0, 7); opts.push([ym, MON[d0.getMonth()]+' '+d0.getFullYear()]); d0.setMonth(d0.getMonth() + 1); }
  const b = monthBounds(e.ym), mwd = workdaysIn(b[0], b[1]);
  const mWon = parseMoney(e.won), mQ = parseMoney(e.quoted);
  const share = (m) => { let w = 0, q = 0, n = 0; for(let i = 0; i < 5; i++){ const d = addDays(m, i); if(d.slice(0, 7) !== e.ym) continue; n++; w += (mWon || 0) / (mwd || 1); q += (mQ || 0) / (mwd || 1); } return { w, q, n }; };
  let totW = 0, totQ = 0;
  const rows = weeksOf(e.ym).map(m => { const s = share(m), o = e.weeks[m] || { won:'', quoted:'' };
    const ow = parseMoney(o.won), oq = parseMoney(o.quoted);
    totW += o.won !== '' && !isNaN(ow) ? ow * s.n / 5 : s.w; totQ += o.quoted !== '' && !isNaN(oq) ? oq * s.n / 5 : s.q;
    return '<div class="gw-row"><span><b>Week of '+nice(m)+'</b><small>'+s.n+' working day'+(s.n === 1 ? '' : 's')+' in '+MON[pd(e.ym+'-01').getMonth()]+'</small></span>'
      + '<label class="fld"><span>Won ($)</span><input class="inp mono" inputmode="decimal" data-bind="goalDraft.weeks.'+m+'.won" value="'+esc(o.won)+'" placeholder="'+money(Math.round(s.w))+'"></label>'
      + '<label class="fld"><span>Quoted ($)</span><input class="inp mono" inputmode="decimal" data-bind="goalDraft.weeks.'+m+'.quoted" value="'+esc(o.quoted)+'" placeholder="'+money(Math.round(s.q))+'"></label></div>'; }).join('');
  return '<section class="panel goalsf"><div class="ph"><h2>Goals</h2><span class="muted" style="font-size:13px">Targets per rep. Leave a week blank to use its share of the month.</span></div>'
    + '<div class="fields"><label class="fld"><span>Month</span><select class="inp" id="g-month">'+opts.map(([v, l]) => '<option value="'+v+'"'+(v === e.ym ? ' selected' : '')+'>'+l+'</option>').join('')+'</select></label>'
    + '<label class="fld"><span>Won target ($ / month)</span><input class="inp mono" inputmode="decimal" data-bind="goalDraft.won" data-rerender="1" value="'+esc(e.won)+'"></label>'
    + '<label class="fld"><span>Quoted target ($ / month)</span><input class="inp mono" inputmode="decimal" data-bind="goalDraft.quoted" data-rerender="1" value="'+esc(e.quoted)+'"></label>'
    + '<p class="muted" style="font-size:13px;align-self:end">'+mwd+' working days · '+money(Math.round((mWon || 0) / (mwd || 1)))+' won and '+money(Math.round((mQ || 0) / (mwd || 1)))+' quoted per day</p></div>'
    + '<div class="lbl">Week overrides (holidays, days off)</div><div class="gweeks">'+rows+'</div>'
    + '<p class="muted" style="font-size:13px">Month total with overrides: <b>'+money(Math.round(totW))+'</b> won · <b>'+money(Math.round(totQ))+'</b> quoted</p>'
    + '<div class="lbl">Your name on reports and email drafts</div><div class="fields"><label class="fld"><span>Name</span><input class="inp" data-bind="goalDraft.name" value="'+esc(e.name)+'" placeholder="First Last"></label><label class="fld"><span>Title</span><input class="inp" data-bind="goalDraft.title" value="'+esc(e.title)+'" placeholder="e.g. Sales Representative"></label></div>'
    + '<div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="editgoals">Cancel</button><button class="btn" type="button" data-a="savegoals">Save goals</button></div></section>';
}
async function saveGoals(){
  const e = ui.goalDraft; if(!e) return;
  const won = parseMoney(e.won), quoted = parseMoney(e.quoted);
  if(isNaN(won) || isNaN(quoted)){ toast('Enter the month targets as dollar amounts.'); return; }
  const weeks = Object.assign({}, gdoc().weeks || {});
  for(const [m, o] of Object.entries(e.weeks || {})){
    const w2 = o.won === '' ? null : parseMoney(o.won), q2 = o.quoted === '' ? null : parseMoney(o.quoted);
    if((w2 != null && isNaN(w2)) || (q2 != null && isNaN(q2))){ toast('Check the week of '+nice(m)+': enter dollar amounts or leave it blank.'); return; }
    if(w2 == null && q2 == null) delete weeks[m]; else weeks[m] = { won:w2, quoted:q2 };
  }
  const months = Object.assign({}, gdoc().months || {}); months[e.ym] = { won, quoted };
  const nm = String(e.name || '').trim(), tt = String(e.title || '').trim();
  const ok = await w(async () => {
    await put('system', 'goals', Object.assign({}, gdoc(), { months, weeks, updatedAt:new Date().toISOString() }));
    if(nm !== (S.settings.repName || '') || tt !== (S.settings.repTitle || '')) await put('system', 'settings', Object.assign({}, S.settings, { repName:nm, repTitle:tt }));
  }, 'Goals saved');
  if(ok){ ui.editGoals = false; ui.goalDraft = null; render(true); }
}