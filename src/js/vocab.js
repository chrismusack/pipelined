// ---------- vocab ----------
const TYPES = { call:'Call', estimate:'Estimate follow-up', email:'Email', autodraft:'Auto-draft email', visit:'Visit', paperwork:'Quote / paperwork' };
const TYPES_PICK = Object.keys(TYPES).filter(k => k !== 'estimate');
const typeOpts = (cur) => (cur === 'estimate' ? Object.keys(TYPES) : TYPES_PICK).map(k => '<option value="'+k+'"'+(cur===k?' selected':'')+'>'+TYPES[k]+'</option>').join('');
const RESULTS = {
  voicemail:'Left voicemail', noanswer:'No answer', dropin:'Dropped in', meeting:'Set meeting', discussion:'Discussion',
  emailed:'Sent email', estimatesent:'Estimate sent', meetingheld:'Meeting / site visit held', handedoff:'Handed to Operations', won:'Won', lost:'Lost / not interested'
};
const QUIET = { voicemail:1, noanswer:1 };
const NEXT = { // suggested next action after a result
  voicemail:{days:2, desc:'Call again'}, noanswer:{days:1, desc:'Call again'}, dropin:{type:'call', days:5, desc:'Follow up after drop-in'},
  meeting:{type:'visit', desc:'Meeting / site visit'}, discussion:{days:5, desc:'Follow up'}, emailed:{type:'call', days:3, desc:'Follow up on email'},
  estimatesent:{type:'call', days:7, desc:'Check in with Operations on the estimate follow-up'}, meetingheld:{type:'call', days:2, desc:'Hand off to Operations for the estimate'}, handedoff:{type:'call', days:7, desc:'Check in with Operations on the estimate'},
  won:{type:'call', days:30, desc:'Check in after the job'}, lost:{type:'call', days:90, desc:'Check back in'}
};
const ACCT_TYPES = { customer:'Customer', vendor:'Vendor', expert:'Industry Expert' };
const ENTITY = ['City/Town','Utility','County','Industrial','Commercial','Contractor','Property Mgmt','Residential','Other'];
// Account types: the buyers Hydromax sells to (multi-select).
const SEGMENTS = ['Municipality','Water / Sewer Utility','County / State Facility','Industrial Plant','Food & Beverage Processor','Large Facility / Campus','Hospital / Healthcare','School / University','Parks, Campgrounds & Resorts','Apartment Complex','Property Management','Mobile Home Park','Restaurant / Food Service','Commercial / Retail','General & Site Contractor','Excavating & Utility Contractor','Engineering Firm','Hauler / Septic Company','Residential','Other'];
const segsOf = (a) => Array.isArray(a && a.segments) ? a.segments.filter(v => SEGMENTS.includes(v)) : [];
const GOAL_LABEL = { existing:'Existing customers', cold:'Old estimate call-backs', new:'New contacts', meetings:'Meetings / site visits', deals:'Open pipeline', dealsadded:'Deals added this period', dealswon:'Won this period', dealslost:'Lost this period' };
const NAV = [
  ['dashboard','Dashboard','dashboard'], ['actions','Actions','today'], ['routes','Routes','route'], ['deals','Deals','estimate'], ['accounts','Accounts','accounts'],
  ['inbox','Inbox','inbox']
];
const TABBAR = [['actions','Actions','today'],['routes','Routes','route'],['deals','Deals','estimate'],['accounts','Accounts','accounts'],['inbox','Inbox','inbox']];
const REL_LABEL = { Customer:'Existing customer', Prospect:'Prospect' };
const REL_OPTS = [['Prospect','Prospect'],['Customer','Existing customer']];
