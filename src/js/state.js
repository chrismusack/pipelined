// ---------- state ----------
const S = { accounts:[], actions:[], deals:[], drafts:[], requests:[], review:[], routes:[], runs:[], suggestions:[], goals:null, settings:{}, ready:false, err:'', loaded:0 };
const IX = { acc:new Map(), open:new Map(), openAll:new Map(), logs:new Map(), deals:new Map() };
const AKEY = 'crm2-actions', SORT_KEYS = ['date','account','type','action','contact','status'];
// Only the sort order is remembered. Every visit to Actions starts on Today, open actions, all types, no search.
function loadA(){
  let s = {}; try { s = JSON.parse(lsGet(AKEY, '{}')) || {}; } catch(e){ s = {}; }
  return { day:'today', types:null, status:['open'], q:'', sort:(s.sort && SORT_KEYS.includes(s.sort.key) && (s.sort.dir === 1 || s.sort.dir === -1)) ? s.sort : { key:'date', dir:1 }, limit:150 };
}
function resetView(){ Object.assign(ui.A, { day:'today', types:null, status:['open'], q:'', limit:150 }); ui.pop = null; ui.stv = false; if(ui.asel) ui.asel.clear(); if(ui.newLog && !ui.newLog.account) ui.newLog = null; }
function clearFilters(){ Object.assign(ui.A, { types:null, status:['open'], q:'', limit:150 }); }
const ui = {
  page: 'actions', acct: null, prev: 'actions',
  form: {}, next: {}, newLog: null, newAcct: null, armed: '', logsTab: lsGet('crm2-logtab','date'),
  A: loadA(), pop: null, fsheet: false, modal: null, modalFn: null, sel: new Set(), acctRows: [],
  acctF: { q:'', type:'all', rel:'all', show:'active', seg:'all', goal:'' },
  ld: { from:'', to:'', group:'account', quiet:true }, la: { from:'', to:'', q:'', showLogged:false },
  D: { q:'', service:'all', source:'all', attn:false, stage:'', tab:'open' }, deal: null, dealForm: null, dealPrompt: {}, opsRep: null,
  route: { zip:'', date:'', count:'' }, routeOpen: false, editGoals:false, sheet:false, drafting:new Set(),
  stv: false, asel: new Set(), aRows: [], pdfBusy: false, help: false, actOpen: new Set(), actShut: new Set(), inboxTab: '',
  ac: { open:'', mode:'' }, acf: {}, rbOpen: new Set(), RT: { range:'4w', route:'all', sort:'date', show:'runs' }, rid: '', rdate: '', redit: null, unOpen: false, sug: null
};
function saveA(){ lsSet(AKEY, JSON.stringify({ sort:ui.A.sort })); }
let DB = null;

function index(){
  IX.acc = new Map(S.accounts.map(a => [a.id, a]));
  IX.deals = new Map(); for(const d of S.deals){ if(!IX.deals.has(d.account)) IX.deals.set(d.account, []); IX.deals.get(d.account).push(d); }
  IX.open = new Map(); IX.openAll = new Map(); IX.logs = new Map();
  for(const x of S.actions){
    if(x.status === 'open'){
      const cur = IX.open.get(x.account);
      if(!cur || (x.due||'9') < (cur.due||'9')) IX.open.set(x.account, x);
      if(!IX.openAll.has(x.account)) IX.openAll.set(x.account, []);
      IX.openAll.get(x.account).push(x);
    } else if(x.status === 'done'){
      if(!IX.logs.has(x.account)) IX.logs.set(x.account, []);
      IX.logs.get(x.account).push(x);
    }
  }
  IX.est = estEvents(); IX.heat = new Map(); IX.hctx = null;
  routesIndex();
  for(const arr of IX.logs.values()) arr.sort((a,b) => (b.doneDate||'').localeCompare(a.doneDate||'') || String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
}
const accOf = (id) => IX.acc.get(id);
const accName = (x) => (accOf(x.account) || {}).name || x.accountName || x.account;
const relOf = (a) => a && a.relationship === 'Customer' ? 'Customer' : 'Prospect';
const relLabel = (a) => REL_LABEL[relOf(a)];
const atypeOf = (a) => (a && ACCT_TYPES[a.accountType]) ? a.accountType : 'customer';
const liveOpen = () => S.actions.filter(x => x.status === 'open' && !(accOf(x.account)||{}).closed);
const allLogs = () => S.actions.filter(x => x.status === 'done');
