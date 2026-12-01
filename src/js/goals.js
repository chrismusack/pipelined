// ---------- goals ----------
function goals(){ const g = S.goals || {}; return { title:g.title||'Weekly goals', start:g.start||today(), deadline:g.deadline||today(), targets:Object.assign({existing:10,cold:10,new:10,meetings:3,wonValue:0}, g.targets||{}) }; }
function isEstFollow(x){ if(x.type === 'estimate') return true; const d = x.deal && dealOf(x.deal); return !!(d && (d.stage === 'estimate' || d.stage === 'negotiating') && x.type !== 'paperwork'); }
function laneOfLog(x){
  const a = accOf(x.account);
  if(!a || atypeOf(a) !== 'customer') return '';
  if(isEstFollow(x)) return 'cold';
  return relOf(a) === 'Customer' ? 'existing' : 'new';
}
function goalStats(g){
  const s = { existing:new Map(), cold:new Map(), new:new Map(), meetings:new Map() };
  for(const x of allLogs()){
    if(!x.doneDate || x.doneDate < g.start || x.doneDate > g.deadline || x.inbound || String(x.source||'').indexOf('ServiceTitan import') === 0) continue;
    const ln = laneOfLog(x); if(!ln) continue;
    if(!s[ln].has(x.account)) s[ln].set(x.account, []);
    s[ln].get(x.account).push(x);
    if(x.result === 'meeting' || x.result === 'meetingheld') s.meetings.set(x.account+':'+(x.meetingDate||x.doneDate), x);
  }
  return s;
}
const LANE_TAG = { existing:'Existing customer', cold:'Old estimate call-back', new:'New contact' };
