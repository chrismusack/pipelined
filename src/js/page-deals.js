// ---------- DEALS ----------
const STAGES = [['lead','Lead',10],['qualified','Contacted / qualified',20],['scoping','Site visit / scoping',40],['handoff','Handed to Ops',45],['estimate','Estimate sent',50],['negotiating','Negotiating / follow-up',70]];
const STAGE_IX = Object.fromEntries(STAGES.map((s, i) => [s[0], i]));
const STAGE_LABEL = Object.fromEntries(STAGES.map(s => [s[0], s[1]]));
const STAGE_PROB = Object.fromEntries(STAGES.map(s => [s[0], s[2]]));
const SERVICES = ['Municipal','Trenchless','Underground','Hauling / Plant'];
const STALE_DAYS = 7; // Ryan's rule: an open quote older than 7 days needs a next step
const OPS_DAYS = 7;   // a deal with Ops longer than this gets a check-in flag
const OPS_OWNERS_DEFAULT = ['Director of Field Ops','Municipal & Trenchless Team Lead','Underground Team Lead'];
const opsOwners = () => { const l = S.settings && Array.isArray(S.settings.opsOwners) ? S.settings.opsOwners.map(s => String(s).trim()).filter(Boolean) : []; return l.length ? l : OPS_OWNERS_DEFAULT; };
const withOps = (d) => !!d && d.status === 'open' && d.stage === 'handoff';
const opsSince = (d) => d.handoffDate || d.stageDate || '';
const opsDays = (d) => withOps(d) ? daysSince(opsSince(d)) : null;
const LEAD_SOURCES = ['Dormant revival','Cross-division','Bid','Funding list','Route','Referral','Inbound','Other'];
// When the quote went out: latest Estimate sent event, else when the deal reached its stage.
function quoteAge(d){
  if(!d || d.status !== 'open' || !(d.stage === 'estimate' || d.stage === 'negotiating')) return null;
  const s = IX.est && IX.est.get(d.id), sent = s && s.size ? [...s].sort().pop() : (d.stageDate || '');
  return sent ? { sent, age:daysSince(sent) } : null;
}