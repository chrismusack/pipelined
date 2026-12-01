function townKey(s){ return String(s||'').toLowerCase().replace(/\./g,'').replace(/\bmount\b/g,'mt').replace(/\bsaint\b/g,'st').replace(/[^a-z0-9]+/g,' ').trim(); }
const TOWN_IX = (() => { // town -> ZIP; when a town name repeats, keep the one closest to Owensboro
  const m = new Map(), d = (z) => { const v = ZIPS[z]; return (v[0] - 37.75) ** 2 + (v[1] + 87.15) ** 2; };
  for(const [z, v] of Object.entries(ZIPS)){ const k = townKey(v[2]); for(const kk of [k+'|'+v[3], k]){ const cur = m.get(kk); if(!cur || d(z) < d(cur)) m.set(kk, z); } }
  return m; })();
const STATUSES = ['Protect','Reactivate','Watch','Cold'];
const FREQ_LABEL = { 1:'Every run', 2:'Every 2nd run', 3:'Every 3rd run' };
const RUN_RES = ['dropin','discussion','meeting','meetingheld','noanswer','estimatesent','won','lost'];
const AC_RES = ['voicemail','noanswer','discussion','emailed','meeting','meetingheld','dropin','handedoff','estimatesent','won','lost'];
const RES_SHORT = { voicemail:'Voicemail', noanswer:'No answer', dropin:'Dropped in', meeting:'Meeting set', discussion:'Discussion', emailed:'Emailed', estimatesent:'Estimate sent', meetingheld:'Meeting held', handedoff:'Handed to Operations', won:'Won', lost:'Lost' };
const NTYPES = [['call','Call'],['email','Email'],['visit','Visit'],['paperwork','Paperwork'],['autodraft','AI email']];
const isAIT = (f) => f && f.ntype === 'autodraft';
const nDue = (f) => isAIT(f) ? '' : f.ndue;
const nWhen = (f) => isAIT(f) ? 'AI email ready to draft' : dayMD(f.ndue);
const iIcon = (text) => '<span class="info" tabindex="0" role="img" aria-label="'+esc(text)+'" title="'+esc(text)+'">i</span>';
const isPros = (a) => !!a && atypeOf(a) === 'customer' && relOf(a) === 'Prospect';
const prosTag = (a) => isPros(a) ? '<span class="chip pros">PROSPECT</span>' : '';

// ----- places (ZIP centers; good for ordering towns, not street routing) -----
function zipOf(s){ const m = String(s||'').match(/\b(\d{5})(?:-\d{4})?\b(?!.*\b\d{5}\b)/); return m ? m[1] : ''; }
function placeOf(a){
  if(!a) return null;
  const z = zipOf(a.address);
  if(z && ZIPS[z]){ const v = ZIPS[z]; return { town:a.town || v[2], st:v[3], lat:v[0], lng:v[1], zip:z }; }
  let town = a.town || '';
  if(!town && a.address){ const m = String(a.address).match(/([A-Za-z][A-Za-z .'-]*?)\s*,\s*(IN|KY|IL|TN|MO|OH)\b/); if(m) town = m[1].trim(); }
  if(!town){
    const n = String(a.name||'');
    const m = n.match(/^(?:city|town|village)\s+of\s+(.+?)(?:\s+(?:ky|in|il|kentucky|indiana|illinois))?(?:\s*[-–(,].*)?$/i) || n.match(/^(.+?),\s*(?:city|town|village)\s+of\b/i);
    if(m) town = m[1].trim();
  }
  if(!town) return null;
  const stt = String(a.region || (String(a.address||'').match(/\b(IN|KY|IL|TN|MO|OH)\b/)||[])[1] || '').toUpperCase();
  const zz = (stt && TOWN_IX.get(townKey(town)+'|'+stt)) || TOWN_IX.get(townKey(town));
  if(zz){ const v = ZIPS[zz]; return { town, st:v[3], lat:v[0], lng:v[1], zip:zz }; }
  return { town, st:'', lat:null, lng:null, zip:'' };
}
function miles(p, q){
  if(!p || !q || p.lat == null || q.lat == null) return 0;
  const R = 3958.8, r = (d) => d * Math.PI / 180;
  const h = Math.sin(r(q.lat - p.lat) / 2) ** 2 + Math.cos(r(p.lat)) * Math.cos(r(q.lat)) * Math.sin(r(q.lng - p.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) * 1.25; // road factor
}
function addrOf(a){ if(a.address) return a.address; const p = placeOf(a); return p ? p.town+(p.st ? ', '+p.st : '') : a.name; }

// ----- routes and runs -----
function defFreq(a){ if(isPros(a)) return 1; const s = a.acctStatus; return s === 'Protect' ? 1 : s === 'Cold' ? 3 : 2; }
function freqOf(a){ const f = Number(a.routeFreq); return f >= 1 && f <= 3 ? f : defFreq(a); }
function routeMatch(a){ const p = placeOf(a); if(!p) return null; const k = townKey(p.town); return S.routes.find(r => (r.towns||[]).some(t => townKey(t) === k)) || null; }
function routeOfAcct(a){
  if(!a || a.closed || atypeOf(a) !== 'customer' || a.route === 'none') return null;
  if(a.route){ const r = S.routes.find(z => z.id === a.route); if(r) return r; }
  return routeMatch(a);
}
const runKey = (rid, d) => rid+'_'+d;
const routeById = (id) => S.routes.find(r => r.id === id);
function runDates(r, from, to){
  const every = Math.max(1, Number(r.everyWeeks) || 4) * 7, anchor = r.nextRun;
  const out = []; if(!anchor || !from || !to || from > to) return out;
  const gap = Math.round((pd(from) - pd(anchor)) / 864e5);
  let k = Math.ceil(gap / every);
  for(let i = 0; i < 400; i++){ const d = addDays(anchor, (k + i) * every); if(d > to) break; if(d >= from) out.push(d); }
  return out;
}
function nextRunOf(r, from){ return runDates(r, from, addDays(from, 400))[0] || ''; }
function prevRunOf(r, before){ const ds = runDates(r, addDays(before, -400), addDays(before, -1)); return ds[ds.length - 1] || ''; }
function routesIndex(){
  IX.members = new Map(); IX.runs = new Map(); IX.visits = new Map(); IX.routeLogs = new Map(); IX.acRoute = new Map();
  for(const r of S.routes) IX.members.set(r.id, []);
  for(const a of S.accounts){ const r = routeOfAcct(a); if(r){ IX.members.get(r.id).push(a); IX.acRoute.set(a.id, r); } }
  for(const d of S.runs) IX.runs.set(d.id, d);
  for(const x of S.actions){
    if(x.status !== 'done') continue;
    if(x.type === 'visit' && x.doneDate){ if(!IX.visits.has(x.account)) IX.visits.set(x.account, []); IX.visits.get(x.account).push(x.doneDate); }
    if(x.routeRun){ if(!IX.routeLogs.has(x.routeRun)) IX.routeLogs.set(x.routeRun, []); IX.routeLogs.get(x.routeRun).push(x); }
  }
  for(const v of IX.visits.values()) v.sort().reverse();
}
const lastVisit = (aid) => { const v = IX.visits.get(aid); return v ? v[0] : ''; };
function dueInfo(a, r, D){
  const f = freqOf(a), L = lastVisit(a.id);
  if(!L) return { due:true, over:false };
  let base = L; const made = String(r.createdAt||'').slice(0, 10);
  if(made && L < made) base = addDays(made, -1);
  if(base >= D) return { due:false, over:false };
  const n = runDates(r, addDays(base, 1), D).length;
  return { due:n >= f, over:n > f };
}
function nextDueOf(a, r, from){ for(const d of runDates(r, from, addDays(from, 400))){ if(dueInfo(a, r, d).due) return d; } return ''; }
function startOf(r){
  const st = S.settings || {}, mode = r.startMode || 'home';
  const addr = mode === 'office' ? (st.officeAddress || '') : mode === 'other' ? (r.startAddress || '') : (st.homeAddress || st.home || '');
  const p = placeOf({ address:addr }) || (st.homeZip && ZIPS[st.homeZip] ? { town:ZIPS[st.homeZip][2], st:ZIPS[st.homeZip][3], lat:ZIPS[st.homeZip][0], lng:ZIPS[st.homeZip][1] } : null);
  return { addr:addr || (p ? p.town+', '+p.st : ''), place:p, label:mode === 'office' ? 'Office' : mode === 'other' ? 'Start' : 'Home' };
}
function optimize(stops, start){
  const pts = stops.filter(s => s.place && s.place.lat != null), rest = stops.filter(s => !(s.place && s.place.lat != null));
  const out = []; let cur = start, left = pts.slice();
  while(left.length){ let bi = 0; left.forEach((s, i) => { if(miles(cur, s.place) < miles(cur, left[bi].place)) bi = i; }); cur = left[bi].place; out.push(left.splice(bi, 1)[0]); }
  const tour = (arr) => { let m = 0, p = start; arr.forEach(s => { m += miles(p, s.place); p = s.place; }); return m + miles(p, start); };
  let better = out.length > 2;
  for(let guard = 0; better && guard < 50; guard++){ better = false;
    for(let i = 0; i < out.length - 1; i++) for(let k = i + 1; k < out.length; k++){ const c = out.slice(0, i).concat(out.slice(i, k + 1).reverse(), out.slice(k + 1)); if(tour(c) + 1e-6 < tour(out)){ out.splice(0, out.length, ...c); better = true; } } }
  return out.concat(rest);
}
function clockMin(s){ const m = String(s||'8:00 AM').match(/(\d{1,2})(?::(\d{2}))?\s*([ap])?/i); if(!m) return 480; let h = +m[1] % 12; if((m[3]||'a').toLowerCase() === 'p') h += 12; return h * 60 + (+m[2] || 0); }
function clockStr(min){ const h = Math.floor(min / 60), m = Math.round(min % 60), hh = ((h + 11) % 12) + 1; return hh+':'+String(m).padStart(2, '0')+(h % 24 < 12 ? ' AM' : ' PM'); }
function buildRun(r, D){
  const key = runKey(r.id, D), rd = IX.runs.get(key) || {}, t = today();
  const mem = IX.members.get(r.id) || [], cap = Math.max(1, Number(r.stops) || 6);
  const done = (IX.routeLogs.get(key) || []).slice(), doneIds = new Set(done.map(x => x.account));
  for(const a of mem){ if(doneIds.has(a.id)) continue; const v = (IX.logs.get(a.id) || []).find(x => x.type === 'visit' && x.doneDate === D); if(v){ doneIds.add(a.id); done.push(v); } }
  const bumped = new Set(rd.bumped || []), added = new Set(rd.added || []);
  const cand = [];
  for(const a of mem){
    if(doneIds.has(a.id)) continue;
    const di = dueInfo(a, r, D);
    const qd = openDealsOf(a.id).map(quoteAge).filter(q => q && q.age > 7).sort((p, q) => q.age - p.age)[0];
    const vis = (IX.openAll.get(a.id) || []).find(x => x.type === 'visit' && x.due === D);
    let pr = 9, why = '', cls = '';
    if(vis){ pr = 0; why = 'Visit'; cls = 'vis'; }
    else if(di.over){ pr = 1; why = 'Overdue'; cls = 'over'; }
    else if(qd){ pr = 2; why = 'Quote · '+qd.age+' days'; cls = 'quote'; }
    else if(di.due){ pr = isPros(a) ? 4 : 3; why = 'Due · '+FREQ_LABEL[freqOf(a)].toLowerCase(); cls = 'due'; }
    cand.push({ a, pr, why, cls, vis, place:placeOf(a), wait:lastVisit(a.id) || '0000' });
  }
  const live = D >= t && !rd.skipped;
  const elig = cand.filter(c => c.pr < 9 && !bumped.has(c.a.id)).sort((p, q) => p.pr - q.pr || p.wait.localeCompare(q.wait) || p.a.name.localeCompare(q.a.name));
  const room = Math.max(0, cap - done.length);
  let plan = live ? elig.filter(c => c.pr === 0).concat(elig.filter(c => c.pr > 0)).slice(0, Math.max(room, elig.filter(c => c.pr === 0).length)) : [];
  if(live) for(const c of cand){ if(added.has(c.a.id) && !plan.includes(c)){ if(!c.why){ c.why = 'Added'; c.cls = 'add'; } plan.push(c); } }
  const inPlan = new Set(plan.map(c => c.a.id));
  const noRoom = live ? elig.filter(c => !inPlan.has(c.a.id)) : [];
  const notDue = cand.filter(c => !inPlan.has(c.a.id) && !noRoom.includes(c)).map(c => Object.assign(c, { next:nextDueOf(c.a, r, addDays(D, 1)), moved:bumped.has(c.a.id) }));
  const start = startOf(r);
  if(Array.isArray(rd.order) && rd.order.length){ const ix = new Map(rd.order.map((id, i) => [id, i])); const known = plan.filter(c => ix.has(c.a.id)).sort((p, q) => ix.get(p.a.id) - ix.get(q.a.id)); const fresh = optimize(plan.filter(c => !ix.has(c.a.id)), (known.length ? known[known.length - 1].place : null) || start.place); plan = known.concat(fresh); }
  else plan = optimize(plan, start.place);
  let tm = clockMin(r.leaveAt), p = start.place, mi = 0;
  for(const c of plan){ const m = miles(p, c.place); mi += m; tm += m / 45 * 60; c.eta = clockStr(tm); c.leg = m; tm += 25; if(c.place && c.place.lat != null) p = c.place; }
  const back = miles(p, start.place); mi += back; tm += back / 45 * 60;
  const quotes = plan.filter(c => openDealsOf(c.a.id).some(d => quoteAge(d))).length;
  return { r, D, key, rd, plan, done, noRoom, notDue, cap, start, miles:mi, backAt:clockStr(tm), back, skipped:!!rd.skipped, live, quotes };
}
function mapsLinks(run){
  const s = run.start.addr || '', pts = run.plan.map(c => addrOf(c.a));
  if(!pts.length) return [];
  const narrow = window.innerWidth < 700, per = narrow ? 3 : 9, out = [];
  for(let i = 0; i < pts.length; i += per){
    const seg = pts.slice(i, i + per), from = i === 0 ? s : pts[i - 1], last = i + per >= pts.length;
    const dest = last ? s : seg[seg.length - 1], way = last ? seg : seg.slice(0, -1);
    out.push({ label:pts.length <= per ? 'Google Maps' : 'Leg '+(out.length + 1), url:'https://www.google.com/maps/dir/?api=1&travelmode=driving'+(from ? '&origin='+encodeURIComponent(from) : '')+'&destination='+encodeURIComponent(dest || seg[seg.length - 1])+(way.length ? '&waypoints='+encodeURIComponent(way.join('|')) : '') });
  }
  return out;
}
function runsOn(D){ return S.routes.filter(r => runDates(r, D, D).length).map(r => buildRun(r, D)); }
function nextOnRoute(a, after){ const r = IX.acRoute && IX.acRoute.get(a.id); if(!r) return null; const t = today(); const d = nextRunOf(r, after ? addDays(t, 1) : t); return d ? { r, d } : null; }
function needsNextRows(){ return liveOpen().filter(x => x.needsNext); }

// ----- the one action card -----
function acState(id){ return ui.acf[id] || (ui.acf[id] = { result:'', note:'', meet:'', ntype:'call', ndue:'', nwhat:'', _auto:'', _nt:false }); }
function lastLogOf(aid){ return (IX.logs.get(aid) || [])[0]; }
function suggestNext(f, x, r){
  if(f._nt) return;
  const sg = NEXT[r] || {};
  f.ntype = sg.type || (!x.type || x.type === 'autodraft' || x.type === 'estimate' ? 'call' : x.type);
  f.nwhat = sg.desc || 'Follow up';
  f.ndue = r === 'meeting' ? (f.meet || '') : (sg.days ? addBiz(today(), sg.days) : '');
}
function resChips(sid, f, list){
  return '<div class="ac-line"><span class="ac-lab">Result</span><div class="rchips" role="group" aria-label="Result">'+list.map(k => '<button type="button" class="rchip'+(f.result === k ? ' on' : '')+'" data-res="'+esc(k)+'" data-sid="'+esc(sid)+'" aria-pressed="'+(f.result === k)+'">'+esc(RES_SHORT[k])+'</button>').join('')+'</div></div>'
    + (f.result === 'meeting' ? '<div class="ac-line"><span class="ac-lab">Meeting</span><input class="inp sm" type="date" data-bind="acf.'+esc(sid)+'.meet" data-acmeet="'+esc(sid)+'" value="'+esc(f.meet)+'" aria-label="Meeting date"></div>' : '')
    + '<div class="ac-line"><span class="ac-lab">Note</span><textarea class="inp sm grow" rows="1" data-bind="acf.'+esc(sid)+'.note" placeholder="What happened, what they said, what you promised" aria-label="Note">'+esc(f.note)+'</textarea></div>';
}
function nextBox(sid, f, a, label){
  let rl = '';
  if(f.ntype === 'visit'){
    const r = IX.acRoute && a && a.id ? IX.acRoute.get(a.id) : null, nr = r ? nextOnRoute(a, !!f.result || String(sid).startsWith('stop:')) : null;
    if(nr && !f._dt && f.result !== 'meeting') f.ndue = nr.d;
    if(nr) rl = '<span class="rline"><button type="button" class="chip brand rsug" data-a="use-run" data-sid="'+esc(sid)+'" data-d="'+esc(nr.d)+'">Next on route · '+esc(nr.r.name)+' · '+dayMD(nr.d)+(f.ndue === nr.d ? ' ✓' : '')+'</button>'+iIcon('For a Visit on a route account, the date fills in with the route’s next run. A meeting date or a date you pick yourself wins. It stays a normal action.')+'</span>';
    else if(r) rl = '<span class="rline"><span class="chip rnone">Route · '+esc(r.name)+' · no run scheduled</span>'+iIcon('This route has no upcoming run. Set its next run in Route settings.')+'</span>';
    else rl = '<span class="rline"><span class="chip rnone">No route</span>'+iIcon('This account isn’t on a route. Set Route on the account page, or add its town to a route in Route settings.')+'</span>';
  }
  return '<div class="nxbox"><span class="ac-lab nxl">'+(label || 'Next')+'</span>'
    + '<div class="sg3" role="group" aria-label="Next action type">'+NTYPES.map(([k, l]) => '<button type="button" data-ntype="'+esc(k)+'" data-sid="'+esc(sid)+'" class="'+(f.ntype === k ? 'on' : '')+'" aria-pressed="'+(f.ntype === k)+'">'+l+'</button>').join('')+'</div>'
    + (isAIT(f) ? '<span class="chip ai">No date: Claude drafts it when you tap Draft email</span>' : '<input class="inp sm" type="date" data-bind="acf.'+esc(sid)+'.ndue" data-nt="'+esc(sid)+'" value="'+esc(f.ndue)+'" aria-label="Next date">')
    + rl
    + '<input class="inp sm grow" data-bind="acf.'+esc(sid)+'.nwhat" data-nt="'+esc(sid)+'" value="'+esc(f.nwhat)+'" placeholder="'+(isAIT(f) ? 'What should the email say?' : 'What’s the next step?')+'" aria-label="Next step"></div>';
}
function aCard(x, o){
  o = o || {};
  const a = accOf(x.account) || {}, open = ui.ac.open === x.id, mode = open ? ui.ac.mode : '';
  const nn = !!x.needsNext, d = x.deal && dealOf(x.deal), done = x.status === 'done';
  const heat = !done && !nn ? flameHtml(x, true) : '<span class="flame h-none"><b>–</b></span>';
  const what = nn ? 'Last: '+String(x.prevNote || ((lastLogOf(x.account) || {}).resultNote) || '').slice(0, 120) : done ? x.resultNote : x.description;
  const due = nn ? '<span class="chip nnx">Next?</span>' : (done || (isAI(x) && !x.due)) ? statusCell(x) : dueChip(x.due);
  let h = '<article class="ac'+(open ? ' open' : '')+(mode === 'do' || nn && open ? ' doing' : '')+(nn ? ' nn' : '')+(done ? ' done' : '')+(o.acct === false ? ' inacct' : '')+'">'
    + '<div class="ac-r" role="button" tabindex="0" data-a="ac-toggle" data-id="'+esc(x.id)+'" aria-expanded="'+open+'">'
    + (o.check != null ? '<span class="ac-ck">'+o.check+'</span>' : '')
    + '<span class="ac-h">'+heat+'</span>'
    + (o.acct !== false ? '<span class="ac-n"><b>'+esc(accName(x))+'</b>'+prosTag(a)+'</span>' : '')
    + '<span class="ac-t">'+(nn ? '—' : esc(TYPES[x.type] || ''))+'</span>'
    + '<span class="ac-w">'+esc(String(what || '').slice(0, 160))+(o.hint ? '<span class="ac-hint">'+o.hint+'</span>' : '')+'</span>'
    + '<span class="ac-d">'+due+'</span>'
    + '<span class="ac-v">'+(d ? esc(money(dval(d))) : '')+'</span>'
    + '<span class="ac-c" aria-hidden="true">'+ic('chev')+'</span></div>';
  if(open) h += '<div class="ac-b">'+acBody(x, a, mode, o)+'</div>';
  return h+'</article>';
}
function acMeta(a, x){
  const L = lastLogOf(a.id);
  return '<div class="ac-meta">'+[a.contact ? esc(a.contact) : '', a.phone ? '<button type="button" class="linkb" data-copyval="'+esc(a.phone)+'" data-copylabel="Phone number">'+esc(a.phone)+'</button>' : '', a.email ? '<button type="button" class="linkb" data-copyval="'+esc(a.email)+'" data-copylabel="Email address">Copy email</button>' : '', a.hours ? 'Hours: '+esc(a.hours) : ''].filter(Boolean).join(' · ')
    + (L ? '<div class="ac-last">Last '+md(L.doneDate)+': '+esc(String(L.resultNote || '').slice(0, 200))+'</div>' : '')+(x && x.deal && dealOf(x.deal) ? '<div>'+dealTag(x)+'</div>' : '')+'</div>';
}
function acBody(x, a, mode, o){
  const id = x.id, f = acState(id), acctBtn = o.acct !== false ? '<button type="button" class="b t" data-go-acct="'+esc(x.account)+'">Open account ›</button>' : '';
  if(x.status === 'done') return '<div class="ac-meta">'+esc(x.resultNote || '')+'</div><div class="ac-btns">'+acctBtn+'</div>';
  if(x.needsNext) return nextBox(id, f, a, 'Next')+'<div class="ac-foot"><button type="button" class="b t dangertext" data-a="del-act" data-id="'+esc(id)+'" aria-label="Delete">'+ic('trash')+'</button><span class="grow"></span>'+acctBtn+'<button type="button" class="b green" data-a="ac-loop" data-id="'+esc(id)+'">Complete Loop</button><button type="button" class="b p" data-a="nn-save" data-id="'+esc(id)+'">Save next step</button></div>';
  if(isAI(x)) return acMeta(a, x)+'<div class="ac-line"><span class="ac-lab">Prompt</span><textarea class="inp sm grow" rows="2" data-xf="description" data-id="'+esc(id)+'" placeholder="What should this email say?">'+esc(x.description || '')+'</textarea></div><div class="ac-foot"><button type="button" class="b t dangertext" data-a="del-act" data-id="'+esc(id)+'" aria-label="Delete">'+ic('trash')+'</button><span class="grow"></span>'+acctBtn+draftBtn(x)+'</div>';
  if(mode === 'do') return resChips(id, f, AC_RES)+nextBox(id, f, a)
    + '<div class="ac-foot"><button type="button" class="b" data-a="ac-cancel" data-id="'+esc(id)+'">Cancel</button><span class="grow"></span><button type="button" class="b amber" data-a="ac-later" data-id="'+esc(id)+'">Later</button><button type="button" class="b green" data-a="ac-loop" data-id="'+esc(id)+'">Complete Loop</button><button type="button" class="b p" data-a="ac-save" data-id="'+esc(id)+'">Save + next</button></div>';
  if(mode === 'edit') return '<div class="ac-edit"><label class="fld"><span>Type</span><select class="inp sm" data-xf="type" data-id="'+esc(id)+'">'+typeOpts(x.type)+'</select></label><label class="fld"><span>Due</span><input class="inp sm" type="date" data-xf="due" data-id="'+esc(id)+'" value="'+esc(x.due || '')+'"></label>'+(x.type === 'visit' ? editRouteLine(x, a) : '')+'<label class="fld grow"><span>What</span><input class="inp sm" data-xf="description" data-id="'+esc(id)+'" value="'+esc(x.description || '')+'"></label>'+dealSelect(x.account, x.deal || '', 'data-xf="deal" data-id="'+esc(id)+'"')+'</div><div class="ac-foot"><button type="button" class="b t dangertext" data-a="del-act" data-id="'+esc(id)+'">'+ic('trash')+'Delete</button><span class="grow"></span><button type="button" class="b p" data-a="ac-edit-done" data-id="'+esc(id)+'">Done</button></div>';
  return acMeta(a, x)+'<div class="ac-foot"><button type="button" class="b p" data-a="ac-do" data-id="'+esc(id)+'">Complete</button><button type="button" class="b" data-a="ac-edit" data-id="'+esc(id)+'">Edit</button><label class="b movd">Move date <input type="date" data-xf="due" data-id="'+esc(id)+'" value="'+esc(x.due || '')+'" aria-label="Move date"></label><span class="grow"></span>'+acctBtn+'</div>';
}
function editRouteLine(x, a){
  const r = IX.acRoute && a && a.id ? IX.acRoute.get(a.id) : null, nr = r ? nextOnRoute(a) : null;
  if(nr) return '<span class="rline"><button type="button" class="chip brand rsug" data-a="use-run-x" data-id="'+esc(x.id)+'" data-d="'+esc(nr.d)+'">Next on route · '+esc(nr.r.name)+' · '+dayMD(nr.d)+(x.due === nr.d ? ' ✓' : '')+'</button>'+iIcon('Tap to move this visit to the route’s next run.')+'</span>';
  if(r) return '<span class="rline"><span class="chip rnone">Route · '+esc(r.name)+' · no run scheduled</span></span>';
  return '<span class="rline"><span class="chip rnone">No route</span>'+iIcon('This account isn’t on a route. Set Route on the account page, or add its town to a route in Route settings.')+'</span>';
}
function newActionCard(a, nx){
  const sid = 'new:'+a.id, f = acState(sid);
  if(!f._init){ f._init = true; f.ntype = nx.type || 'call'; f.nwhat = nx.description || ''; f.ndue = nx.due || today(); f.deal = nx.deal || ''; }
  return '<article class="ac open doing newac"><div class="ac-b">'+nextBox(sid, f, a, 'New')
    + dealSelect(a.id, f.deal || '', 'data-bind="acf.'+esc(sid)+'.deal"')
    + '<div class="ac-foot"><button type="button" class="b" data-a="new-cancel" data-id="'+esc(a.id)+'">Cancel</button><span class="grow"></span><button type="button" class="b p" data-a="new-save" data-id="'+esc(a.id)+'">Save</button></div></div></article>';
}

// ----- card writes -----
async function acComplete(xid, how){
  const x = S.actions.find(z => z.id === xid); if(!x || x.status !== 'open') return;
  const a = accOf(x.account); if(!a) return;
  const f = acState(xid), day = today(), loop = x.loop || x.id;
  const keepDeal = x.deal && dealOf(x.deal) && dealOf(x.deal).status === 'open' ? x.deal : '';
  if(x.needsNext){
    if(how === 'loop'){ const ok = await w(() => del('actions', xid), 'Loop completed'); if(ok){ delete ui.acf[xid]; ui.ac = { open:'', mode:'' }; render(true); } return; }
    if(!f.ntype || !nDue(f) && !isAIT(f) || !String(f.nwhat).trim()){ toast('The next step needs a type, a date and what to do.'); return; }
    const ok = await w(() => upd('actions', xid, { type:f.ntype, due:nDue(f), description:String(f.nwhat).trim(), needsNext:false, deal:x.deal || '' }), isAIT(f) ? 'AI email saved. Tap Draft email when ready.' : 'Next step saved for '+dayMD(f.ndue));
    if(ok){ delete ui.acf[xid]; ui.ac = { open:'', mode:'' }; render(true); } return;
  }
  if(!f.result || !String(f.note).trim()){ toast('Pick a result and add a note first.'); return; }
  if(f.result === 'meeting' && !f.meet){ toast('Add the meeting date.'); return; }
  if(how === 'next' && (!f.ntype || !nDue(f) && !isAIT(f) || !String(f.nwhat).trim())){ toast('Fill in the next step, or tap Later or Complete Loop.'); return; }
  const nid = newId('act');
  const ok = await w(async () => {
    await upd('actions', x.id, { heat:heatOf(x).s, status:'done', result:f.result, resultNote:String(f.note).trim(), doneDate:day, meetingDate:f.result === 'meeting' ? f.meet : (f.result === 'meetingheld' ? day : ''), inST:false, inSTDate:'', loggedAt:new Date().toISOString(), contact:a.contact || '', loop });
    if(f.result === 'won' && a.relationship !== 'Customer') await upd('accounts', a.id, { relationship:'Customer' });
    const base = { account:a.id, accountName:a.name, status:'open', contact:a.contact || '', deal:keepDeal, loop, source:'app', createdAt:new Date().toISOString() };
    if(how === 'next') await put('actions', nid, Object.assign(base, { type:f.ntype, description:String(f.nwhat).trim(), due:nDue(f) }));
    if(how === 'later') await put('actions', nid, Object.assign(base, { type:'', description:'', due:'', needsNext:true, prevNote:String(f.note).trim().slice(0, 200) }));
  });
  if(!ok) return;
  const r = f.result; delete ui.acf[xid];
  await applyDealResult(a.id, xid, r, f.note);
  ui.ac = { open:'', mode:'' };
  toast(how === 'next' ? 'Logged · next step '+nWhen(f) : how === 'later' ? 'Logged · next step waiting at the top' : 'Logged · loop completed');
  render(true);
}
async function saveNewAction(aid){
  const a = accOf(aid), sid = 'new:'+aid, f = acState(sid); if(!a) return;
  if(!f.ntype || !nDue(f) && !isAIT(f) || !String(f.nwhat).trim()){ toast(isAIT(f) ? 'Tell Claude what the email should say.' : 'A new action needs a type, a date and what to do.'); return; }
  const id = newId('act');
  const ok = await w(() => put('actions', id, { account:aid, accountName:a.name, type:f.ntype, description:String(f.nwhat).trim(), due:nDue(f), status:'open', contact:a.contact || '', deal:f.deal || '', loop:id, source:'app', createdAt:new Date().toISOString() }), (isAIT(f) ? 'AI email saved. Tap Draft email when ready.' : 'Action saved for '+dayMD(f.ndue)));
  if(ok){ delete ui.acf[sid]; delete ui.next[aid]; render(true); }
}
async function runPatch(r, D, fn){
  const key = runKey(r.id, D), cur = IX.runs.get(key);
  const data = fn(Object.assign({ route:r.id, date:D, bumped:[], added:[], order:[], skipped:false }, cur || {}));
  data.route = r.id; data.date = D; data.updatedAt = new Date().toISOString();
  return w(() => cur ? upd('runs', key, data) : put('runs', key, data));
}
async function stopComplete(rid, D, aid){
  const r = routeById(rid), a = accOf(aid); if(!r || !a) return;
  const sid = 'stop:'+runKey(rid, D)+':'+aid, f = acState(sid), day = today();
  if(!f.result || !String(f.note).trim()){ toast('Pick a result and add a note first.'); return; }
  if(f.result === 'meeting' && !f.meet){ toast('Add the meeting date.'); return; }
  const wantNext = !!((nDue(f) || isAIT(f)) && String(f.nwhat).trim());
  const vis = (IX.openAll.get(aid) || []).find(x => x.type === 'visit' && x.due === D);
  const lid = vis ? vis.id : newId('log'), nid = newId('act'), key = runKey(rid, D);
  const logData = { status:'done', result:f.result, resultNote:String(f.note).trim(), doneDate:day, meetingDate:f.result === 'meeting' ? f.meet : (f.result === 'meetingheld' ? day : ''), inST:false, inSTDate:'', loggedAt:new Date().toISOString(), contact:a.contact || '', routeRun:key };
  const ok = await w(async () => {
    if(vis) await upd('actions', vis.id, Object.assign({ heat:heatOf(vis).s }, logData));
    else await put('actions', lid, Object.assign({ account:aid, accountName:a.name, type:'visit', description:'Route visit · '+r.name, due:D, inbound:false, deal:'', source:'app: route', createdAt:new Date().toISOString() }, logData));
    if(f.result === 'won' && a.relationship !== 'Customer') await upd('accounts', aid, { relationship:'Customer' });
    if(wantNext) await put('actions', nid, { account:aid, accountName:a.name, type:f.ntype || 'call', description:String(f.nwhat).trim(), due:nDue(f), status:'open', contact:a.contact || '', deal:'', loop:lid, source:'app', createdAt:new Date().toISOString() });
  });
  if(!ok) return;
  delete ui.acf[sid]; await applyDealResult(aid, lid, f.result, f.note);
  ui.ac = { open:'', mode:'' }; toast(wantNext ? 'Visit logged · next step '+nWhen(f) : 'Visit logged'); render(true);
}

// ----- route stop card (same card, route flavor) -----
function stopCard(st, run, i){
  const a = st.a, sid = 'stop:'+run.key+':'+a.id, open = ui.ac.open === sid, mode = open ? ui.ac.mode : '', f = acState(sid);
  let h = '<article class="ac stop'+(open ? ' open' : '')+(mode === 'do' ? ' doing' : '')+'" data-sdrag="'+esc(a.id)+'" data-sdrop="'+esc(a.id)+'"'+(ui.page === 'route' && !RO && !open ? ' draggable="true"' : '')+'>'
    + '<div class="ac-r" role="button" tabindex="0" data-a="ac-toggle" data-id="'+esc(sid)+'" aria-expanded="'+open+'">'
    + (ui.page === 'route' ? '<span class="grip" aria-hidden="true">⋮⋮</span>' : '')
    + (ui.page === 'route' && !RO && run.live ? '<span class="mvb"><button type="button" class="ib xs" data-a="stop-mv" data-dir="-1" data-id="'+esc(a.id)+'" aria-label="Move '+esc(a.name)+' up"'+(i === 0 ? ' disabled' : '')+'>▲</button><button type="button" class="ib xs" data-a="stop-mv" data-dir="1" data-id="'+esc(a.id)+'" aria-label="Move '+esc(a.name)+' down"'+(i === run.plan.length - 1 ? ' disabled' : '')+'>▼</button></span>' : '')
    + '<span class="sn">'+(i + 1)+'</span><span class="ac-n"><b>'+esc(a.name)+'</b>'+prosTag(a)+'</span>'
    + '<span class="ac-w">'+esc([a.contact, st.place && st.place.town].filter(Boolean).join(' · '))+'</span>'
    + '<span class="ac-d"><span class="chip sc-'+esc(st.cls || 'due')+'">'+esc(st.why || 'Stop')+'</span></span>'
    + '<span class="ac-v num">'+esc(st.eta || '')+'</span>'
    + (ui.page === 'route' && !RO ? '<span class="ac-c"><button type="button" class="ib sm" data-a="stop-bump" data-r="'+esc(run.r.id)+'" data-d="'+esc(run.D)+'" data-id="'+esc(a.id)+'" aria-label="Move '+esc(a.name)+' to Pending" title="Move to Pending">×</button></span>' : '<span class="ac-c" aria-hidden="true">'+ic('chev')+'</span>')
    + '</div>';
  if(open){
    const nav = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(addrOf(a));
    if(mode === 'do') h += '<div class="ac-b">'+resChips(sid, f, RUN_RES)+nextBox(sid, f, a, 'Next')+'<div class="ac-foot"><button type="button" class="b" data-a="ac-cancel" data-id="'+esc(sid)+'">Cancel</button><span class="grow"></span><span class="muted sm">Next is optional</span><button type="button" class="b p" data-a="stop-save" data-r="'+esc(run.r.id)+'" data-d="'+esc(run.D)+'" data-id="'+esc(a.id)+'">Save</button></div></div>';
    else h += '<div class="ac-b">'+acMeta(a, st.vis)+(st.vis ? '<div class="ac-meta">Open visit: '+esc(st.vis.description || '')+'</div>' : '')+'<div class="ac-foot"><a class="b" target="_blank" rel="noopener" href="'+esc(nav)+'">Navigate</a>'+(a.phone ? '<button type="button" class="b" data-copyval="'+esc(a.phone)+'" data-copylabel="Phone number">Copy phone</button>' : '')+(run.D === today() || run.D < today() ? '<button type="button" class="b p" data-a="stop-do" data-id="'+esc(sid)+'">Complete</button>' : '')+'<button type="button" class="b" data-a="stop-bump" data-r="'+esc(run.r.id)+'" data-d="'+esc(run.D)+'" data-id="'+esc(a.id)+'">Move to next run</button><span class="grow"></span><button type="button" class="b t" data-go-acct="'+esc(a.id)+'">Open account ›</button></div></div>';
  }
  return h+'</article>';
}
function doneStop(x){ return '<article class="ac stop done"><div class="ac-r"><span class="sn ok">✓</span><span class="ac-n"><b>'+esc(accName(x))+'</b></span><span class="ac-w">'+esc(RES_SHORT[x.result] || RESULTS[x.result] || 'Logged')+' · '+esc(String(x.resultNote || '').slice(0, 90))+'</span><span class="ac-d"></span><span class="ac-v"></span><span class="ac-c"></span></div></article>'; }
function routeBlock(run){
  const shut = !ui.rbOpen.has(run.key), n = run.done.length, tot = n + run.plan.length;
  const links = mapsLinks(run);
  return '<section class="rblock" aria-label="Route '+esc(run.r.name)+'"><div class="rb-h"><button type="button" class="rb-t" data-a="rb-toggle" data-id="'+esc(run.key)+'" aria-expanded="'+!shut+'"><span class="chev'+(shut ? '' : ' dn')+'">'+ic('chev')+'</span><span class="rb-k">'+ic('route')+'Route</span><span class="rb-name">'+esc(run.r.name)+'</span><span class="chip rb-prog num">'+n+' of '+tot+' done</span>'+(run.plan.length ? '<span class="muted sm">back ≈'+esc(run.backAt)+'</span>' : '')+'</button>'
    + '<span class="row">'+links.map(l => '<a class="b" target="_blank" rel="noopener" href="'+esc(l.url)+'">'+esc(l.label)+'</a>').join('')+'<button type="button" class="b" data-a="open-route" data-id="'+esc(run.r.id)+'" data-d="'+esc(run.D)+'">Open route</button></span></div>'
    + (shut ? '' : '<div class="rb-list">'+run.done.map(doneStop).join('')+run.plan.map((c, i) => stopCard(c, run, i + n)).join('')+(tot ? '' : '<div class="muted sm" style="padding:6px 4px">Nothing due on this run.</div>')+'</div>')
    + '</section>';
}

// ----- Routes page -----
function routesRows(){
  const t = today(), R = ui.RT, to = R.range === 'week' ? addDays(t, 6) : R.range === '8w' ? addDays(t, 55) : addDays(t, 27);
  let routes = S.routes.slice(); if(R.route !== 'all') routes = routes.filter(r => r.id === R.route);
  const rows = [];
  for(const r of routes) for(const D of runDates(r, t, to)){ const run = buildRun(r, D); if(R.show !== 'skipped' || run.skipped) rows.push(run); }
  const sameDay = new Map(); rows.forEach(x => { if(!x.skipped) sameDay.set(x.D, (sameDay.get(x.D) || 0) + 1); });
  rows.forEach(x => x.clash = !x.skipped && sameDay.get(x.D) > 1);
  const s = R.sort, n = (x) => x.plan.length + x.done.length;
  rows.sort((p, q) => s === 'stops' ? (n(q) - n(p) || p.D.localeCompare(q.D)) : s === 'quotes' ? (q.quotes - p.quotes || p.D.localeCompare(q.D)) : s === 'name' ? (p.r.name.localeCompare(q.r.name) || p.D.localeCompare(q.D)) : (p.D.localeCompare(q.D) || p.r.name.localeCompare(q.r.name)));
  return rows;
}
function whyLine(run){
  const c = { over:0, quote:0, due:0, vis:0, pros:0 };
  run.plan.forEach(x => { if(x.cls === 'due' && isPros(x.a)) c.pros++; else if(c[x.cls] !== undefined) c[x.cls]++; });
  return [c.vis ? c.vis+' visit'+(c.vis > 1 ? 's' : '') : '', c.over ? c.over+' overdue' : '', c.quote ? c.quote+' quote'+(c.quote > 1 ? 's' : '') : '', c.due ? c.due+' due' : '', c.pros ? c.pros+' prospect'+(c.pros > 1 ? 's' : '') : ''].filter(Boolean).join(' · ') || (run.skipped ? 'Stops wait for the next run' : 'Nothing due');
}
function unrouted(){ return S.accounts.filter(a => !a.closed && atypeOf(a) === 'customer' && a.acctStatus && a.route !== 'none' && !routeOfAcct(a)); }
function pRoutes(){
  const R = ui.RT, rows = routesRows(), un = unrouted();
  const sel = (id, label, val, opts) => '<label class="fld"><span>'+label+'</span><select class="inp" id="'+id+'">'+opts.map(([v, l]) => '<option value="'+esc(v)+'"'+(val === v ? ' selected' : '')+'>'+esc(l)+'</option>').join('')+'</select></label>';
  let html = '<div class="head"><div><h1>Routes</h1><div class="sub muted">Upcoming runs. Open one to order or skip it.</div></div><div class="row">'+(un.length ? '<button class="btn ghost" type="button" data-a="unrouted">Unrouted accounts · '+un.length+'</button>' : '')+'<button class="btn" type="button" data-a="rt-new">'+ic('plus')+'New route</button></div></div>';
  if(ui.unOpen && un.length) html += '<section class="panel"><div class="ph"><h2>Unrouted accounts</h2>'+iIcon('Accounts with a Status whose town is not on any route. Pick a route, or add the town to a route in its settings.')+'</div><div class="ulist">'+un.map(a => '<div class="urow"><b>'+esc(a.name)+'</b><span class="muted">'+esc((placeOf(a) || {}).town || 'No town found')+' · '+esc(a.acctStatus)+'</span><select class="inp sm" data-af="route" data-id="'+esc(a.id)+'" aria-label="Route for '+esc(a.name)+'"><option value="">Pick a route…</option>'+S.routes.map(r => '<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('')+'<option value="none">Not on a route</option></select></div>').join('')+'</div></section>';
  const rfN = [R.range !== '4w', R.route !== 'all', R.sort !== 'date', R.show !== 'runs'].filter(Boolean).length;
  html += '<button type="button" class="btn ghost fold-t" data-a="fold-rt" aria-expanded="'+!!ui.foldRt+'">'+ic('filter')+'Filter & sort'+(rfN ? ' · '+rfN : '')+'</button>';
  html += '<section class="panel cbar fold'+(ui.foldRt ? ' show' : '')+'">'+sel('rt-range', 'Dates', R.range, [['4w','Next 4 weeks'],['week','This week'],['8w','Next 8 weeks']])+sel('rt-route', 'Route', R.route, [['all','All routes']].concat(S.routes.map(r => [r.id, r.name])))+sel('rt-sort', 'Sort', R.sort, [['date','Date'],['stops','Most stops'],['quotes','Open quotes'],['name','Route name']])+sel('rt-show', 'Show', R.show, [['runs','Upcoming runs'],['routes','All routes'],['skipped','Skipped runs']])+'</section>';
  if(!S.routes.length) return html+'<div class="empty"><b>No routes yet.</b> Tap New route, name it, and add the towns it covers. Accounts in those towns join it.</div>';
  if(R.show === 'routes'){
    return html+'<div class="tbl-wrap"><table><thead><tr><th>Route</th><th>Runs</th><th>Towns</th><th>Accounts</th><th></th></tr></thead><tbody>'+S.routes.slice().sort((p, q) => p.name.localeCompare(q.name)).map(r => '<tr><td><b>'+esc(r.name)+'</b></td><td>Every '+(Number(r.everyWeeks) || 4)+' wks · '+DOW[pd(r.nextRun || today()).getDay()]+' · next '+dayMD(nextRunOf(r, today()))+'</td><td class="muted">'+esc((r.towns || []).slice(0, 6).join(', ')+((r.towns || []).length > 6 ? '…' : ''))+'</td><td class="num">'+(IX.members.get(r.id) || []).length+'</td><td><button class="btn ghost sm" type="button" data-a="open-route" data-id="'+esc(r.id)+'">Open</button></td></tr>').join('')+'</tbody></table></div>';
  }
  html += '<div class="mlist rlist">'+(rows.length ? rows.map(x => { const n = x.done.length + x.plan.length, pct = Math.round(Math.min(1, n / x.cap) * 100);
      const st = x.skipped ? '<span class="chip">Skipped</span>' : x.D === today() ? '<span class="chip brand">Today</span>' : x.D <= addDays(today(), 7) ? '<span class="chip brand">Planned</span>' : '<span class="chip">Building</span>';
      return '<div class="mrow rrun'+(x.skipped ? ' done' : '')+'"'+(x.skipped ? '' : ' role="button" tabindex="0" data-a="open-route" data-id="'+esc(x.r.id)+'" data-d="'+esc(x.D)+'"')+'><div class="r1"><span class="nm">'+dayMD(x.D)+' · '+esc(x.r.name)+'</span>'+st+'</div>'
        + (x.skipped ? '<div class="r2 row"><span>Stops wait for the next run</span><button class="btn ghost sm" type="button" data-a="run-unskip" data-r="'+esc(x.r.id)+'" data-d="'+esc(x.D)+'">Undo skip</button></div>' : '<div class="r2"><span class="num">'+n+' / '+x.cap+' stops</span><span class="mbar"><i style="width:'+pct+'%"></i></span>'+(x.clash ? ' <span class="chip late">2 routes</span>' : '')+'</div><div class="r2 muted">'+esc(whyLine(x))+'</div>')
        + '</div>'; }).join('') : '<div class="empty">'+(R.show === 'skipped' ? 'No skipped runs in this range.' : 'No runs in this range.')+'</div>')+'</div>';
  return html+'<div class="tbl-wrap resp"><table><thead><tr><th>Date</th><th>Route</th><th>Stops</th><th>Why they’re on it</th><th>Status</th><th></th></tr></thead><tbody>'
    + (rows.length ? '' : '<tr><td colspan="6"><div class="empty" style="border:0">'+(R.show === 'skipped' ? 'No skipped runs in this range.' : 'No runs in this range.')+'</div></td></tr>')
    + rows.map(x => { const n = x.done.length + x.plan.length, pct = Math.round(Math.min(1, n / x.cap) * 100);
        const st = x.skipped ? '<span class="chip">Skipped</span>' : x.D === today() ? '<span class="chip brand">Today</span>' : x.D <= addDays(today(), 7) ? '<span class="chip brand">Planned</span>' : '<span class="chip">Building</span>';
        return '<tr'+(x.skipped ? ' class="done"' : '')+'><td class="num"><b>'+dayMD(x.D)+'</b>'+(x.clash ? '<div><span class="chip late">2 routes</span></div>' : '')+'</td><td>'+esc(x.r.name)+'</td><td class="num">'+(x.skipped ? '—' : n+' / '+x.cap+'<span class="mbar"><i style="width:'+pct+'%"></i></span>')+'</td><td class="muted">'+esc(whyLine(x))+'</td><td>'+st+'</td><td>'+(x.skipped ? '<button class="btn ghost sm" type="button" data-a="run-unskip" data-r="'+esc(x.r.id)+'" data-d="'+esc(x.D)+'">Undo</button>' : '<button class="btn ghost sm" type="button" data-a="open-route" data-id="'+esc(x.r.id)+'" data-d="'+esc(x.D)+'">Open</button>')+'</td></tr>'; }).join('')
    + '</tbody></table></div>';
}
function pRoute(){
  const r = routeById(ui.rid);
  if(!r) return '<div class="empty"><b>That route isn’t in the record.</b> <button class="btn sm ghost" type="button" data-go="routes">Back to routes</button></div>';
  const t = today(); if(!ui.rdate) ui.rdate = nextRunOf(r, t) || r.nextRun;
  const run = buildRun(r, ui.rdate), prev = prevRunOf(r, run.D), next = nextRunOf(r, addDays(run.D, 1));
  const m = (l, v) => '<div class="rmet"><span class="lbl">'+l+'</span><b class="num">'+v+'</b></div>';
  const links = mapsLinks(run), mem = (IX.members.get(r.id) || []).length;
  let html = '<div class="p-head"><button class="btn ghost sm" type="button" data-go="routes">'+ic('back')+'All routes</button><h1>'+esc(r.name)+'</h1><span class="muted">Every '+(Number(r.everyWeeks) || 4)+' weeks · '+DOWL[pd(r.nextRun || t).getDay()]+' · '+mem+' account'+(mem === 1 ? '' : 's')+'</span>'
    + '<span class="row" style="margin-left:auto"><button class="ib" type="button" data-a="run-go" data-d="'+esc(prev)+'"'+(prev ? '' : ' disabled')+' aria-label="Previous run">‹</button><span class="chip ai num">Run · '+dayMD(run.D)+'</span><button class="ib" type="button" data-a="run-go" data-d="'+esc(next)+'"'+(next ? '' : ' disabled')+' aria-label="Next run">›</button><button class="btn ghost sm" type="button" data-a="rt-edit" data-id="'+esc(r.id)+'">Route settings</button></span></div>';
  html += '<section class="panel rdash"><div class="rmets">'+m('Stops', (run.done.length + run.plan.length)+' / '+run.cap)+m('Drive', '≈'+Math.round(run.miles)+' mi')+m('Leave', esc(String(r.leaveAt || '8:00 AM').replace(/\s?AM|\s?PM/i, '')))+m('Back by', run.plan.length ? esc(run.backAt.replace(/\s?[AP]M/, '')) : '—')+m('Open quotes', run.quotes)+'</div>'
    + '<div class="row">'+(run.live ? '<button class="btn" type="button" data-a="run-opt" data-r="'+esc(r.id)+'" data-d="'+esc(run.D)+'">Optimize</button>' : '')+links.map(l => '<a class="btn ghost" target="_blank" rel="noopener" href="'+esc(l.url)+'">'+esc(l.label)+'</a>').join('')
    + (run.D >= t ? (run.skipped ? '<button class="btn ghost" type="button" data-a="run-unskip" data-r="'+esc(r.id)+'" data-d="'+esc(run.D)+'">Undo skip</button>' : '<button class="btn ghost" type="button" data-a="run-skip" data-r="'+esc(r.id)+'" data-d="'+esc(run.D)+'">Skip run</button>') : '')+iIcon('Optimize orders stops as the crow flies from your start point and back, using ZIP-code centers. Drag stops to change the order yourself. Google Maps does the turn-by-turn. On a phone browser Google allows 3 stops per link, so long runs split into legs.')+'</div></section>';
  const startRow = (lab, tm) => '<div class="ac stop home"><div class="ac-r"><span class="sn hm">H</span><span class="ac-n"><b>'+esc(lab)+'</b></span><span class="ac-w">'+esc(run.start.addr || 'Set a start address in Route settings')+'</span><span class="ac-d"></span><span class="ac-v num">'+esc(tm)+'</span><span class="ac-c"></span></div></div>';
  html += '<div class="rgrid"><section class="panel"><div class="ph"><h2>Stops in order</h2><span class="muted sm">'+(run.live ? 'Drag or tap ▲▼ to reorder · × moves a stop to Pending' : run.skipped ? 'This run is skipped. Its stops show up on the next run.' : 'Past run: what was logged.')+'</span></div><div class="rb-list" data-sdrop="end">'
    + (run.live || run.done.length ? startRow(run.start.label, String(r.leaveAt || '8:00 AM')) : '')
    + run.done.map(doneStop).join('')+run.plan.map((c, i) => stopCard(c, run, i + run.done.length)).join('')
    + (run.live && !run.plan.length && !run.done.length ? '<div class="muted sm" style="padding:8px">Nothing due on this run. Drag an account from Pending to add it.</div>' : '')
    + (run.plan.length ? startRow('Back to '+run.start.label.toLowerCase(), run.backAt+' · '+Math.round(run.back)+' mi') : '')+'</div></section>'
    + '<section class="panel pend" data-sdrop="pending"><div class="ph"><h2>Pending</h2><span class="chip">'+(run.noRoom.length + run.notDue.length)+'</span></div>'
    + (run.noRoom.length ? '<span class="lbl">Due, no room</span>'+run.noRoom.map(c => pendRow(c, run, 'No room · first in line next run')).join('') : '')
    + '<span class="lbl">Not due this run</span>'+(run.notDue.length ? run.notDue.map(c => pendRow(c, run, c.moved ? 'Moved off this run' : (FREQ_LABEL[freqOf(c.a)]+(c.next ? ' · next '+dayMD(c.next) : '')))).join('') : '<p class="muted sm">Everyone on this route is on the run.</p>')
    + '</section></div>';
  return html;
}
function pendRow(c, run, note){
  return '<div class="prow"'+(run.live && !RO ? ' draggable="true"' : '')+' data-sdrag="'+esc(c.a.id)+'"><span class="grip" aria-hidden="true">⋮⋮</span><div class="grow"><b>'+esc(c.a.name)+'</b>'+prosTag(c.a)+'<div class="muted sm">'+esc(note)+'</div></div>'+(run.live ? '<button type="button" class="b" data-a="stop-add" data-r="'+esc(run.r.id)+'" data-d="'+esc(run.D)+'" data-id="'+esc(c.a.id)+'">Add</button>' : '')+'</div>';
}
function routeSheetHtml(){
  const f = ui.redit, st = S.settings || {};
  const towns = new Set(); for(const a of S.accounts){ const p = placeOf(a); if(p && p.town) towns.add(p.town); }
  const seg = (k, opts) => '<div class="seg" role="group">'+opts.map(([v, l]) => '<button type="button" data-a="rt-set" data-k="'+k+'" data-v="'+esc(v)+'" aria-pressed="'+(String(f[k]) === String(v))+'">'+esc(l)+'</button>').join('')+'</div>';
  const dow = f.nextRun ? pd(f.nextRun).getDay() : -1;
  const addr = f.startMode === 'office' ? f.officeAddress : f.startMode === 'other' ? f.startAddress : f.homeAddress;
  return '<div class="scrim" data-a="rt-close"></div><aside class="dsheet" role="dialog" aria-label="Route settings"><div class="ph"><h2>'+(f.id ? 'Route settings' : 'New route')+'</h2><button class="btn quiet sm" type="button" data-a="rt-close" aria-label="Close">✕</button></div>'
    + '<div class="dsec"><label class="fld"><span>Route name</span><input class="inp" data-bind="redit.name" value="'+esc(f.name)+'" placeholder="e.g. US-41 North"></label>'
    + '<div class="fld"><span>Towns on this route '+iIcon('Accounts in these towns join this route automatically. Suggestions come from the towns on your accounts; you can type a new one.')+'</span><div class="tchips">'+f.towns.map(t => '<span class="tchip">'+esc(t)+'<button type="button" data-a="rt-town-x" data-v="'+esc(t)+'" aria-label="Remove '+esc(t)+'">×</button></span>').join('')
    + '<input class="inp sm" id="rt-town" list="rt-towns" placeholder="+ Add a town" autocomplete="off"><datalist id="rt-towns">'+[...towns].sort().map(t => '<option value="'+esc(t)+'">').join('')+'</datalist><button type="button" class="b" data-a="rt-town-add">Add</button></div></div>'
    + '<div class="grid3"><div class="fld"><span>Runs every</span>'+seg('everyWeeks', [['1','1 wk'],['2','2 wks'],['4','4 wks'],['8','8 wks']])+'</div><label class="fld"><span>Next run</span><input class="inp" type="date" data-bind="redit.nextRun" data-rerender="1" value="'+esc(f.nextRun)+'"></label><div class="fld"><span>Day</span>'+'<div class="seg" role="group">'+[1,2,3,4,5].map(d => '<button type="button" data-a="rt-dow" data-v="'+d+'" aria-pressed="'+(dow === d)+'">'+DOW[d]+'</button>').join('')+'</div></div></div>'
    + '<div class="grid3"><label class="fld"><span>Leave at</span><input class="inp" data-bind="redit.leaveAt" value="'+esc(f.leaveAt)+'"></label><label class="fld"><span>Stops per run</span><input class="inp num" type="number" min="1" max="20" data-bind="redit.stops" value="'+esc(f.stops)+'"></label></div>'
    + '<div class="fld"><span>Start and end</span>'+seg('startMode', [['home','Home'],['office','Office'],['other','Other address']])+'<input class="inp" data-bind="redit.'+(f.startMode === 'office' ? 'officeAddress' : f.startMode === 'other' ? 'startAddress' : 'homeAddress')+'" value="'+esc(addr || '')+'" placeholder="Street, town, state ZIP"></div>'
    + '</div><div class="dact"><span class="row">'+(f.id ? '<button class="btn quiet dangertext" type="button" data-a="rt-del" data-id="'+esc(f.id)+'">'+ic('trash')+'Delete route…</button>' : '')+'</span><span class="row"><button class="btn ghost" type="button" data-a="rt-close">Cancel</button><button class="btn" type="button" data-a="rt-save">Save route</button></span></div></aside>';
}
function routeForm(r){
  const st = S.settings || {}, t = today();
  return r ? { id:r.id, name:r.name || '', towns:(r.towns || []).slice(), everyWeeks:String(r.everyWeeks || 4), nextRun:nextRunOf(r, t) || r.nextRun || t, leaveAt:r.leaveAt || '8:00 AM', stops:String(r.stops || 6), startMode:r.startMode || 'home', startAddress:r.startAddress || '', homeAddress:st.homeAddress || st.home || '', officeAddress:st.officeAddress || '' }
           : { id:'', name:'', towns:[], everyWeeks:'4', nextRun:addDays(t, 1), leaveAt:'8:00 AM', stops:'6', startMode:'home', startAddress:'', homeAddress:st.homeAddress || st.home || '', officeAddress:st.officeAddress || '' };
}
async function saveRoute(){
  const f = ui.redit; if(!f) return;
  if(!String(f.name).trim()){ toast('Give the route a name.'); return; }
  if(!f.nextRun){ toast('Pick the next run date.'); return; }
  const stops = parseInt(f.stops, 10); if(!(stops >= 1 && stops <= 20)){ toast('Stops per run: 1 to 20.'); return; }
  const id = f.id || 'rt-'+slug(f.name)+'-'+Date.now().toString(36).slice(-4);
  const old = f.id ? routeById(f.id) : null;
  const doc = { name:String(f.name).trim(), towns:f.towns, everyWeeks:Number(f.everyWeeks) || 4, nextRun:f.nextRun, leaveAt:String(f.leaveAt || '8:00 AM').trim(), stops, startMode:f.startMode, startAddress:String(f.startAddress || '').trim(), createdAt:(old && old.createdAt) || new Date().toISOString(), updatedAt:new Date().toISOString() };
  const st = S.settings || {}, sp = {};
  if(String(f.homeAddress || '').trim() !== String(st.homeAddress || '')) sp.homeAddress = String(f.homeAddress || '').trim();
  if(String(f.officeAddress || '').trim() !== String(st.officeAddress || '')) sp.officeAddress = String(f.officeAddress || '').trim();
  const ok = await w(async () => { await put('routes', id, doc); if(Object.keys(sp).length){ if(Object.keys(st).length) await upd('system', 'settings', sp); else await put('system', 'settings', sp); } }, 'Route saved');
  if(ok){ ui.redit = null; if(ui.page === 'route') ui.rdate = ''; render(true); }
}
async function deleteRoute(id){
  const runs = S.runs.filter(d => d.route === id), accts = S.accounts.filter(a => a.route === id);
  const ok = await w(async () => { for(const d of runs) await del('runs', d.id); for(const a of accts) await upd('accounts', a.id, { route:'' }); await del('routes', id); }, 'Route deleted');
  if(ok){ ui.redit = null; go('routes'); }
}

// ----- suggestions (saved only; reviewed before any update) -----
const SUG_AREAS = ['Actions','Routes','Accounts','Deals','Dashboard / reports','Inbox','Other'];
function suggestionsHtml(){
  const f = ui.sug || (ui.sug = { what:'', why:'', area:'Actions', pri:'Nice to have' });
  const mine = S.suggestions.slice().sort((p, q) => String(q.createdAt).localeCompare(String(p.createdAt)));
  const chip = (s) => s.status === 'done' ? '<span class="chip">Done'+(s.version ? ' · '+esc(s.version) : '')+'</span>' : s.status === 'planned' ? '<span class="chip brand">Planned'+(s.version ? ' · '+esc(s.version) : '')+'</span>' : s.status === 'parked' ? '<span class="chip">Parked</span>' : '<span class="chip">New</span>';
  return '<div class="sugf"><label class="fld"><span>What should change?</span><input class="inp" data-bind="sug.what" value="'+esc(f.what)+'" placeholder="e.g. Show the contact’s cell on route stops"></label>'
    + '<label class="fld"><span>Why does it matter?</span><textarea class="inp" rows="2" data-bind="sug.why" placeholder="What it would save you, or what goes wrong today">'+esc(f.why)+'</textarea></label>'
    + '<div class="grid2"><label class="fld"><span>Area</span><select class="inp" data-bind="sug.area">'+SUG_AREAS.map(v => '<option'+(f.area === v ? ' selected' : '')+'>'+esc(v)+'</option>').join('')+'</select></label><label class="fld"><span>How much does it matter?</span><select class="inp" data-bind="sug.pri">'+['Nice to have','Slows me down','Blocking me'].map(v => '<option'+(f.pri === v ? ' selected' : '')+'>'+v+'</option>').join('')+'</select></label></div>'
    + '<div class="row" style="justify-content:space-between"><span class="muted sm">Saved with your name and today’s date. Nothing changes until the backlog is reviewed.</span><button class="btn" type="button" data-a="sug-save">Submit suggestion</button></div></div>'
    + (mine.length ? '<div class="suglist"><span class="lbl">Your suggestions</span>'+mine.map(s => '<div class="sg"><div class="row" style="justify-content:space-between"><b>'+esc(s.what)+'</b>'+chip(s)+'</div><span class="muted sm">'+esc(s.area || '')+' · '+md(String(s.createdAt || '').slice(0, 10))+' · '+esc(s.by || '')+'</span></div>').join('')+'</div>' : '');
}
async function saveSuggestion(){
  const f = ui.sug; if(!f || !String(f.what).trim()){ toast('Say what should change first.'); return; }
  const id = newId('sug');
  const ok = await w(() => put('suggestions', id, { what:String(f.what).trim(), why:String(f.why || '').trim(), area:f.area, priority:f.pri, by:repName() || 'Rep', copy:repName() || '', status:'new', version:'', createdAt:new Date().toISOString(), appVersion:APP_VERSION }), 'Suggestion saved');
  if(ok){ ui.sug = null; render(true); }
}
async function exportBackup(){
  const data = { exportedAt:new Date().toISOString(), app:APP_VERSION, counts:{}, data:{} };
  for(const c of ['accounts','actions','deals','drafts','requests','review','routes','runs','suggestions']){ data.data[c] = Object.fromEntries((S[c] || []).map(d => { const { id, ...rest } = d; return [id, rest]; })); data.counts[c] = (S[c] || []).length; }
  data.data.system = { goals:S.goals, settings:S.settings };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type:'application/json' }), name = 'Pipelined backup '+today()+'.json';
  let dl = null; try { dl = await window.claude.use('downloads'); } catch(e){ dl = null; }
  try { if(dl) await dl.save({ filename:name, data:blob }); else { const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } toast('Backup saved'); }
  catch(e){ if(!(e && e.code === 'declined')) toast('Couldn’t save the backup here.'); }
}
