// ---------- helpers ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = (n) => String(n).padStart(2,'0');
const iso = (d) => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd = (s) => { const p = String(s||'').slice(0,10).split('-').map(Number); return new Date(p[0], (p[1]||1)-1, p[2]||1); };
const today = () => iso(new Date());
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate()+n); return iso(d); };
const addBiz = (s, n) => { const d = pd(s); let c = 0; while(c < n){ d.setDate(d.getDate()+1); if(d.getDay() % 6) c++; } return iso(d); };
const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const DOWL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const md = (s) => s ? (pd(s).getMonth()+1)+'/'+pd(s).getDate() : '';
const dayMD = (s) => s ? DOW[pd(s).getDay()]+' '+md(s) : '';
const nice = (s) => s ? MON[pd(s).getMonth()]+' '+pd(s).getDate() : '';
const money = (n) => '$'+Number(n||0).toLocaleString('en-US',{maximumFractionDigits:0});
const moneyK = (n) => { n = Number(n||0); return n >= 1e6 ? '$'+(n/1e6).toFixed(n >= 1e7 ? 0 : 1)+'M' : n >= 1e5 ? '$'+Math.round(n/1e3)+'K' : money(n); };
const dial = (p) => String(p||'').replace(/[^\d+]/g,'');
const slug = (s) => String(s||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80) || 'account';
const norm = (s) => String(s||'').toLowerCase().replace(/\b(city of|town of|village of|county of|inc|llc|corp|co)\b/g,'').replace(/[^a-z0-9]/g,'');
const newId = (p) => p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch(e){ return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };
const mapsUrl = (q) => 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const typeChip = (t) => '<span class="chip tc '+esc(t)+'">'+ic(t)+esc(TYPES[t]||t)+'</span>';
function dueChip(d){
  if(!d) return '<span class="chip late">No date</span>';
  const t = today();
  if(d < t) return '<span class="chip late">Overdue · '+nice(d)+'</span>';
  if(d === t) return '<span class="chip today">Today</span>';
  if(d === addDays(t,1)) return '<span class="chip">Tomorrow</span>';
  return '<span class="chip">'+dayMD(d)+'</span>';
}
