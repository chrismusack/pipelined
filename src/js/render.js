// ---------- render plumbing ----------
let pending = false, down = false;
function editing(){ const a = document.activeElement; return a && $('main').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !['checkbox','radio','button'].includes(a.type); }
// Hold background re-renders while a finger or mouse is down, so a live update never swaps a button out from under a tap.
document.addEventListener('pointerdown', () => { down = true; }, true);
document.addEventListener('pointerup', () => { down = false; setTimeout(() => { if(pending && !editing() && !down) render(); }, 80); }, true);
document.addEventListener('pointercancel', () => { down = false; }, true);
function stackTables(root){
  for(const tb of root.querySelectorAll('.tbl-wrap:not(.resp) table')){
    const hs = Array.from(tb.querySelectorAll('thead th')).map(th => th.textContent.trim());
    tb.closest('.tbl-wrap').classList.add('stk');
    for(const tr of tb.querySelectorAll('tbody tr')) Array.from(tr.children).forEach((td, i) => { if(!td.hasAttribute('colspan')) td.setAttribute('data-l', hs[i] || ''); });
  }
}
function render(force){
  if(!force && (editing() || down)){ pending = true; return; }
  pending = false;
  renderNav();
  const sy = window.scrollY;
  const P = { dashboard:pDashboard, actions:pActions, routes:pRoutes, route:pRoute, deals:pDeals, accounts:pAccounts, inbox:pInbox, profile:pProfile };
  let html;
  try { html = !S.ready ? pLoading() : roBanner() + (P[ui.page] || pActions)(); }
  catch(e){ console.error(e); html = '<div class="empty"><b>This view hit a problem.</b> '+esc(e.message)+'</div>'; }
  $('main').innerHTML = html;
  stackTables($('main'));
  window.scrollTo(0, sy);
  let ov = '';
  if(ui.fsheet && ui.page === 'actions') ov = fsheetHtml();
  else if(ui.help) ov = helpHtml();
  else if(ui.deal) ov = dealSheetHtml();
  else if(ui.opsRep) ov = opsReportHtml();
  else if(ui.redit) ov = routeSheetHtml();
  if(ui.modal) ov += modalHtml();
  $('overlay').innerHTML = ov;
  stackTables($('overlay'));
  if(RO){ lockdown($('main')); lockdown($('overlay')); }
}
document.addEventListener('focusout', () => setTimeout(() => { if(pending && !editing() && !down) render(); }, 0));
let raf = 0;
function soon(){ if(raf) return; raf = requestAnimationFrame(() => { raf = 0; index(); render(); }); }

function counts(){
  const t = today();
  const lo = liveOpen();
  return {
    today: lo.filter(x => x.due && x.due <= t).length,
    overdue: lo.filter(x => x.due && x.due < t).length,
    review: reviewItems().length,
    drafts: S.drafts.filter(d => d.status !== 'sent').length + pendingDrafts().length,
    st: new Set(stQueue().map(x => x.account)).size
  };
}
function renderNav(){
  const c = S.ready ? counts() : {};
  const cur = ui.page === 'profile' ? 'accounts' : ui.page === 'route' ? 'routes' : ui.page;
  $('nav').innerHTML = NAV.map(([k,l,i]) => {
    const n = k === 'actions' ? c.today : k === 'inbox' ? (c.drafts + c.review) : 0;
    const hot = (k === 'actions' && c.overdue) || (k === 'inbox' && c.review);
    return '<button type="button" data-go="'+k+'"'+(cur===k?' aria-current="page"':'')+'><span>'+l+'</span>'+(n ? '<span class="cnt">'+n+'</span>' : '')+'</button>';
  }).join('');
  $('tabbar').innerHTML = TABBAR.map(([k,l,i]) => {
    const n = k === 'actions' ? c.today : k === 'inbox' ? (c.drafts + c.review) : 0;
    const on = cur === k;
    return '<button type="button" data-go="'+k+'"'+(on?' aria-current="page"':'')+'>'+ic(i)+'<span>'+l+'</span>'+(n?'<span class="dot">'+n+'</span>':'')+'</button>';
  }).join('');
  const st = S.err ? 'Offline' : S.ready ? 'Live' : 'Connecting…';
  $('railfoot').textContent = st; $('railfoot').className = 'rail-foot'+(st === 'Live' ? ' live' : ''); $('railfoot').title = st === 'Live' ? 'Record live · '+S.accounts.length+' accounts' : st;
  const td = $('topdash'); if(td){ if(!td.firstChild) td.innerHTML = ic('dashboard'); if(cur === 'dashboard') td.setAttribute('aria-current','page'); else td.removeAttribute('aria-current'); }
  $('topstatus').textContent = st; $('topstatus').className = 'chip'+(st==='Live'?' ok':'');
}
function go(page, acct, keep){
  if(page === 'drafts' || page === 'review' || page === 'servicetitan'){ ui.inboxTab = page === 'drafts' ? 'send' : page === 'review' ? 'review' : 'st'; page = 'inbox'; }
  if(!keep && page === 'actions') resetView();
  if(!keep && page === 'accounts') ui.acctF.goal = '';
  if(page === 'profile'){ if(ui.page !== 'profile') ui.prev = ui.page; ui.acct = acct; }
  else if(page === 'route'){ ui.rid = acct || ui.rid; ui.prev = 'route'; }
  else { ui.prev = page; }
  ui.page = page; ui.sheet = false; ui.fsheet = false; ui.pop = null; ui.armed = ''; ui.deal = null; ui.redit = null; ui.opsRep = null; ui.ac = { open:'', mode:'' };
  try { history.replaceState(null, '', '#'+(page === 'profile' ? 'acct-'+acct : page === 'route' ? 'route-'+ui.rid : page)); } catch(e){}
  if(page !== 'profile') lsSet('crm2-page', page);
  render(true); window.scrollTo(0,0);
  const m = $('main'); if(m) m.focus({preventScroll:true});
}
function pLoading(){
  return S.err ? '<div class="empty"><b>The record could not be opened in this view.</b> '+esc(S.err)+' Open the page from your Claude sidebar while signed in.</div>'
               : '<div class="empty"><b>Loading your record…</b> Accounts, actions and logs appear here in a moment.</div>';
}
