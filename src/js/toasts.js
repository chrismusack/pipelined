// ---------- toasts ----------
let toastT = null;
function toast(msg, undo){
  const t = $('toast');
  t.innerHTML = '<span>'+esc(msg)+'</span>'+(undo ? '<button type="button" id="undo">Undo</button>' : '');
  t.hidden = false; clearTimeout(toastT);
  if(undo) $('undo').onclick = () => { t.hidden = true; undo(); };
  toastT = setTimeout(() => t.hidden = true, undo ? 6000 : 2600);
}
async function w(fn, okMsg){
  if(RO){ toast('This is a read-only view.'); return false; }
  if(!DB){ toast('The record isn’t connected. Open this page from your Claude sidebar.'); return false; }
  try { await fn(); if(okMsg) toast(okMsg); return true; }
  catch(e){ toast(e && e.code === 'quota_exceeded' ? 'The record is full. Tell Claude so it can make room.' : 'Couldn’t save. Check your connection and try again.'); return false; }
}
// Writes update the screen right away; the live snapshot then confirms them.
function localMerge(col, id, data, merge){
  if(col === 'system'){ if(id === 'goals') S.goals = merge ? Object.assign({}, S.goals, data) : data; else if(id === 'settings') S.settings = Object.assign({}, S.settings, data); return; }
  const arr = S[col]; if(!Array.isArray(arr)) return;
  const i = arr.findIndex(x => x.id === id);
  const doc = Object.assign({ id }, merge && i >= 0 ? arr[i] : {}, data);
  if(i >= 0) arr[i] = doc; else arr.push(doc);
  index();
}
const upd = async (col, id, data) => { await DB.doc(col+'/'+id).update(data); localMerge(col, id, data, true); };
const put = async (col, id, data) => { await DB.doc(col+'/'+id).set(data); localMerge(col, id, data, false); };
function localRemove(col, id){ const arr = S[col]; if(!Array.isArray(arr)) return; const i = arr.findIndex(x => x.id === id); if(i >= 0) arr.splice(i, 1); index(); }
const del = async (col, id) => { await DB.doc(col+'/'+id).delete(); localRemove(col, id); };
function copyVal(text, label){
  const done = () => toast((label || 'Text')+' copied');
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch(e){} ta.remove();
    if(ok) done(); else toast(text);
  };
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
}
