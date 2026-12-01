(function(){
  const raw = window.__DATA__;
  const store = {}; // col -> Map
  for(const [c, docs] of Object.entries(raw.data)){ if(c === 'system') continue; store[c] = new Map(Object.entries(docs)); }
  store.system = new Map(Object.entries(raw.data.system || {}));
  window.__STORE__ = store; window.__WRITES__ = [];
  const subs = []; // {col, id, cb}
  const col = (c) => store[c] || (store[c] = new Map());
  function emit(c){ setTimeout(() => { for(const s of subs){ if(s.col !== c) continue; if(s.id){ const d = col(c).get(s.id); s.cb({ exists: !!d, data: () => d ? JSON.parse(JSON.stringify(d)) : undefined }); } else s.cb({ docs: [...col(c).entries()].map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })) }); } }, 5); }
  const db = {
    collection(c){ return { onSnapshot(cb){ subs.push({ col:c, cb }); emit(c); return () => {}; } }; },
    doc(path){ const [c, id] = path.split('/'); return {
      onSnapshot(cb){ subs.push({ col:c, id, cb }); emit(c); return () => {}; },
      async set(d){ window.__WRITES__.push(['set', path, d]); col(c).set(id, JSON.parse(JSON.stringify(d))); emit(c); },
      async update(d){ window.__WRITES__.push(['update', path, d]); const cur = col(c).get(id); if(!cur){ const e = new Error('not found'); e.code = 'not_found'; throw e; } col(c).set(id, Object.assign(cur, JSON.parse(JSON.stringify(d)))); emit(c); },
      async delete(){ window.__WRITES__.push(['delete', path]); col(c).delete(id); emit(c); }
    }; }
  };
  window.claude = { use: async (k) => k === 'db' ? db : k === 'user' ? { isOwner: async () => !window.__RO__ } : k === 'downloads' ? { save: async (o) => { window.__SAVED__ = o.filename; window.__SAVED_DATA__ = o.data; } } : null };
})();
