// ---------- DEALS ----------
const STAGES = [['lead','Lead',10],['qualified','Contacted / qualified',20],['scoping','Site visit / scoping',40],['handoff','Handed to Operations',45],['estimate','Estimate sent',50],['negotiating','Follow-up',70]];
const STAGE_IX = Object.fromEntries(STAGES.map((s, i) => [s[0], i]));
const STAGE_LABEL = Object.fromEntries(STAGES.map(s => [s[0], s[1]]));
const STAGE_PROB = Object.fromEntries(STAGES.map(s => [s[0], s[2]]));
const SERVICES = ['Municipal','Trenchless','Underground','Hauling / Plant'];
const STALE_DAYS = 7; // Ryan's rule: an open quote older than 7 days needs a next step
const OPS_DAYS = 7;   // an Operations status older than this gets one check-in flag
const OPS_OWNERS_DEFAULT = ['Director of Field Operations','Municipal & Trenchless Team Lead','Underground Team Lead'];
const opsOwners = () => { const l = S.settings && Array.isArray(S.settings.opsOwners) ? S.settings.opsOwners.map(s => String(s).trim()).filter(Boolean) : []; return l.length ? l : OPS_OWNERS_DEFAULT; };
// Version 10.3: two phases. The rep works Lead → Site visit; from Handed to Operations on, Operations works the deal and the rep tracks it.
const REP_STAGES = ['lead','qualified','scoping'];
const OPS_STAGES = ['handoff','estimate','negotiating'];
const OPS_STATUS = { handoff:'Waiting on estimate', estimate:'Estimate sent', negotiating:'In follow-up' };
const withOps = (d) => !!d && d.status === 'open' && OPS_STAGES.includes(d.stage);
const opsSince = (d) => d.handoffDate || d.stageDate || '';
const opsDays = (d) => withOps(d) ? daysSince(opsSince(d)) : null;
// The clock for the deal's current Operations status: days since handoff while waiting, days since the estimate once it's out.
function opsClock(d){
  if(!withOps(d)) return null;
  if(d.stage === 'handoff'){ const n = Math.max(0, daysSince(opsSince(d)) || 0); return { n, from:opsSince(d), what:'Handed', late:n > OPS_DAYS, flag:'No estimate yet · check in' }; }
  const q = quoteAge(d), from = q ? q.sent : (d.stageDate || ''), n = Math.max(0, q ? q.age : (daysSince(from) || 0));
  return { n, from, what:'Estimate', late:n > OPS_DAYS, flag:'Operations follow-up due' };
}
const LEAD_SOURCES = ['Dormant revival','Cross-division','Bid','Funding list','Route','Referral','Inbound','Other'];
// When the quote went out: latest Estimate sent event, else when the deal reached its stage.
function quoteAge(d){
  if(!d || d.status !== 'open' || !(d.stage === 'estimate' || d.stage === 'negotiating')) return null;
  const s = IX.est && IX.est.get(d.id), sent = s && s.size ? [...s].sort().pop() : (d.stageDate || '');
  return sent ? { sent, age:daysSince(sent) } : null;
}