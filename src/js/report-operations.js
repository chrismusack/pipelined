// ---------- OPERATIONS REPORT: every open deal Operations is working, grouped by status, to send to Operations ----------
const OPS_PDF_C = { handoff:{ t:[97,66,201], f:[236,231,251] }, estimate:{ t:[11,116,128], f:[221,242,243] }, negotiating:{ t:[23,120,74], f:[224,242,232] } };  // violet, teal, green (same as the app)
function opsRows(owner){
  return S.deals.filter(d => withOps(d) && (!owner || owner === 'all' || (d.opsOwner || '') === owner))
    .sort((a, b) => OPS_STAGES.indexOf(a.stage) - OPS_STAGES.indexOf(b.stage) || opsClock(b).n - opsClock(a).n || accName(a).localeCompare(accName(b)));
}
// Rows split into the three Operations statuses, in board order, empty groups dropped.
function opsGroups(rows){ return OPS_STAGES.map(k => ({ k, label:OPS_STATUS[k], rows:rows.filter(d => d.stage === k) })).filter(g => g.rows.length); }
// Everything Operations needs about one deal, in reading order.
function opsDetail(d){
  const a = accOf(d.account) || {}, L = (IX.logs.get(d.account) || []).find(x => !QUIET[x.result]);
  const nx = (IX.openAll.get(d.account) || []).filter(x => !x.needsNext).sort((p, q) => (p.due || '9').localeCompare(q.due || '9'))[0];
  const c = opsClock(d);
  return {
    d, a, c, since:opsSince(d),
    clock:c.what+' '+(c.from ? md(c.from) : '—')+' ('+c.n+' day'+(c.n === 1 ? '' : 's')+')',
    contact:[a.contact, a.phone, a.email].filter(Boolean).join(' · '),
    site:a.address || [a.town, a.region].filter(Boolean).join(', '),
    last:L ? md(L.doneDate)+' '+(RESULTS[L.result] || 'Log')+': '+String(L.resultNote || '').trim() : '',
    next:nx ? (TYPES[nx.type] || 'Action')+(nx.due ? ' '+dayMD(nx.due) : '')+(nx.description ? ' · '+nx.description : '') : ''
  };
}
function opsTitle(owner){ return 'Operations report'+(owner && owner !== 'all' ? ' · '+owner : ''); }
function opsSummary(rows){ const late = rows.filter(d => opsClock(d).late).length; return rows.length+' deal'+(rows.length === 1 ? '' : 's')+' · '+money(dsum(rows))+(late ? ' · '+late+' need'+(late === 1 ? 's' : '')+' a check-in' : ''); }
const opsGrpLine = (g) => g.label+' · '+g.rows.length+' · '+money(dsum(g.rows));
function opsText(owner){
  const rows = opsRows(owner), now = new Date();
  const out = [opsTitle(owner)+' as of '+nice(today())+', '+now.getFullYear(), opsSummary(rows), ''];
  let i = 0;
  opsGroups(rows).forEach(g => {
    out.push(opsGrpLine(g).toUpperCase(), '');
    g.rows.forEach(d => {
      const o = opsDetail(d);
      out.push((++i)+'. '+accName(d)+' — '+(d.title || 'Deal')+(d.service ? ' · '+d.service : '')+(dval(d) ? ' · '+money(dval(d)) : ''));
      out.push('   '+o.clock+(o.c.late ? ' · '+o.c.flag : '')+(d.opsOwner ? ' · Owner: '+d.opsOwner : '')+(d.stProject ? ' · ST project '+d.stProject : ''));
      if(o.contact) out.push('   Contact: '+o.contact);
      if(o.site) out.push('   Site: '+o.site);
      if(d.handoffNote) out.push('   Handoff note: '+String(d.handoffNote).replace(/\s+/g, ' ').trim());
      if(o.last) out.push('   Latest: '+o.last.replace(/\s+/g, ' ').slice(0, 300));
      if(o.next) out.push('   Next step: '+o.next);
      out.push('');
    });
  });
  if(!rows.length) out.push('No open deals are with Operations right now.');
  return out.join('\n').trim();
}
function buildOpsPdf(owner){
  const rows = opsRows(owner), doc = pdfDoc(true), body = [];
  const y = pdfHeader(doc, opsTitle(owner), opsSummary(rows)+'  ·  grouped by status, oldest first');
  opsGroups(rows).forEach(g => {
    const C = OPS_PDF_C[g.k];
    body.push([{ content:opsGrpLine(g), colSpan:7, styles:{ fontStyle:'bold', fontSize:9, textColor:C.t, fillColor:C.f } }]);
    g.rows.forEach(d => {
      const o = opsDetail(d), when = o.c.what+' '+(o.c.from ? md(o.c.from) : '—')+'\n';
      body.push([o.c.late ? { content:when+o.c.n+' days\n'+o.c.flag, styles:{ textColor:PC.bad, fontStyle:'bold' } } : when+o.c.n+' days',
        accName(d)+'\n'+(d.title || 'Deal')+(d.service ? '\n'+d.service : '')+(d.stProject ? '\nST '+d.stProject : ''),
        dval(d) ? money(dval(d)) : '—', d.opsOwner || '—', [o.contact, o.site].filter(Boolean).join('\n'),
        String(d.handoffNote || '').slice(0, 600), [o.last ? 'Latest '+o.last.slice(0, 260) : '', o.next ? 'Next: '+o.next : ''].filter(Boolean).join('\n')]);
    });
  });
  pdfTable(doc, y, ['Status', 'Account / deal', 'Value', 'Owner', 'Contact / site', 'Handoff note', 'Latest / next step'], body,
    { fs:8, empty:'No open deals are with Operations right now.', cols:{ 0:{ cellWidth:70 }, 1:{ cellWidth:118, fontStyle:'bold' }, 2:{ cellWidth:56, halign:'right' }, 3:{ cellWidth:78 }, 4:{ cellWidth:110 }, 5:{ cellWidth:140 } } });
  pdfFooter(doc);
  return doc;
}
function opsReportHtml(){
  const R = ui.opsRep, owners = opsOwners(), rows = opsRows(R.owner);
  const used = [...new Set(S.deals.filter(withOps).map(d => d.opsOwner).filter(Boolean))], list = owners.concat(used.filter(o => !owners.includes(o)));
  let body = '<div class="ph"><div><h2>'+esc(opsTitle(R.owner))+'</h2><p class="sub">'+esc(opsSummary(rows))+'</p></div><button class="btn quiet sm" type="button" data-a="ops-close" aria-label="Close">✕</button></div>'
    + '<div class="row oprow"><label class="fld"><span class="sr">Operations owner</span><select class="inp" data-bind="opsRep.owner" data-rerender="1"><option value="all">All owners</option>'+list.map(o => '<option'+(R.owner === o ? ' selected' : '')+'>'+esc(o)+'</option>').join('')+'</select></label>'
    + '<button class="btn" type="button" data-a="ops-copy">'+ic('copy')+'Copy for email</button>'
    + '<button class="btn ghost" type="button" data-a="ops-pdf"'+(ui.pdfBusy ? ' disabled' : '')+'>'+(ui.pdfBusy ? '<span class="spin"></span>' : ic('logs'))+'Save PDF</button>'
    + iIcon('Every open deal Operations is working: waiting on an estimate, estimate sent, or in follow-up. Copy it into an Outlook email, or save a PDF to attach. Tap a deal to update its owner or handoff note.')+'</div>';
  if(rows.length) body += '<div class="opsleg">'+opsGroups(rows).map(g => '<span class="chip stg s-'+g.k+'">'+esc(g.label)+' · '+g.rows.length+'</span>').join('')+'</div>';
  if(!rows.length) body += '<div class="empty"><b>No open deals are with Operations right now.</b> Move a deal to Handed to Operations, or log “Handed to Operations” on an account.</div>';
  else body += '<div class="tbl-wrap"><table class="opstbl"><thead><tr><th>Status</th><th>Account / deal</th><th>Value</th><th>Owner</th><th>Contact</th><th>Handoff note</th><th>Next step</th></tr></thead><tbody>'
    + opsGroups(rows).map(g => '<tr class="grp g-'+g.k+'"><td colspan="7"><div><b>'+esc(g.label)+'</b> · '+g.rows.length+' · '+money(dsum(g.rows))+'</div></td></tr>'
      + g.rows.map(d => { const o = opsDetail(d), td = (h, cls) => '<td'+(cls ? ' class="'+cls+'"' : '')+'><div>'+h+'</div></td>';
        return '<tr class="og-'+g.k+'" data-deal="'+esc(d.id)+'">'
        + td(esc(o.c.what)+' '+(o.c.from ? md(o.c.from) : '—')+' <span class="chip'+(o.c.late ? ' late' : '')+'">'+o.c.n+' day'+(o.c.n === 1 ? '' : 's')+'</span>'+(o.c.late ? '<br><span class="oflag">'+esc(o.c.flag)+'</span>' : ''), 'dt')
        + td('<span class="nm">'+esc(accName(d))+'</span><br>'+esc(d.title || 'Deal')+(d.service ? ' · '+esc(d.service) : ''))
        + td(dval(d) ? money(dval(d)) : '—', 'mono')
        + td(d.opsOwner ? esc(d.opsOwner) : '<span class="chip late">Pick owner</span>')
        + td(esc(o.contact)+(o.site ? '<br><span class="muted">'+esc(o.site)+'</span>' : ''))
        + td(d.handoffNote ? esc(String(d.handoffNote).slice(0, 220)) : (d.stage === 'handoff' ? '<span class="chip late">Add note</span>' : '<span class="muted">—</span>'), 'desc')
        + td(esc(o.next || '—'), 'desc')+'</tr>'; }).join('')).join('')+'</tbody></table></div>';
  body += R.edit
    ? '<div class="dsec"><label class="fld"><span>Operations owners (one per line)</span><textarea class="inp" rows="4" data-bind="opsRep.ownersText">'+esc(R.ownersText != null ? R.ownersText : owners.join('\n'))+'</textarea></label><div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="ops-owners-cancel">Cancel</button><button class="btn" type="button" data-a="ops-owners-save">Save list</button></div></div>'
    : '<div class="row" style="justify-content:flex-end"><button class="btn quiet sm" type="button" data-a="ops-owners-edit">Edit owner list</button></div>';
  return '<div class="scrim" data-a="ops-close"></div><aside class="dsheet wide" role="dialog" aria-label="Operations report">'+body+'</aside>';
}
async function saveOpsOwners(){
  const list = String(ui.opsRep.ownersText != null ? ui.opsRep.ownersText : '').split('\n').map(s => s.trim()).filter(Boolean);
  if(!list.length){ toast('Add at least one Operations owner.'); return; }
  const ok = await w(() => Object.keys(S.settings || {}).length ? upd('system', 'settings', { opsOwners:list }) : put('system', 'settings', { opsOwners:list }), 'Owner list saved');
  if(ok){ ui.opsRep.edit = false; ui.opsRep.ownersText = null; render(true); }
}
function opsFileName(owner){ return 'Operations report '+(owner && owner !== 'all' ? owner+' ' : '')+today()+'.pdf'; }
