// ---------- WITH OPS: deals handed to Operations, as a report to send them ----------
function opsRows(owner){
  return S.deals.filter(d => withOps(d) && (!owner || owner === 'all' || (d.opsOwner || '') === owner))
    .sort((a, b) => String(opsSince(a)).localeCompare(String(opsSince(b))) || accName(a).localeCompare(accName(b)));
}
// Everything Ops needs about one deal, in reading order.
function opsDetail(d){
  const a = accOf(d.account) || {}, L = (IX.logs.get(d.account) || []).find(x => !QUIET[x.result]);
  const nx = (IX.openAll.get(d.account) || []).filter(x => !x.needsNext).sort((p, q) => (p.due || '9').localeCompare(q.due || '9'))[0];
  return {
    d, a, days:opsDays(d) || 0, since:opsSince(d),
    contact:[a.contact, a.phone, a.email].filter(Boolean).join(' · '),
    site:a.address || [a.town, a.region].filter(Boolean).join(', '),
    last:L ? md(L.doneDate)+' '+(RESULTS[L.result] || 'Log')+': '+String(L.resultNote || '').trim() : '',
    next:nx ? (TYPES[nx.type] || 'Action')+(nx.due ? ' '+dayMD(nx.due) : '')+(nx.description ? ' · '+nx.description : '') : ''
  };
}
function opsTitle(owner){ return 'With Ops'+(owner && owner !== 'all' ? ' · '+owner : ''); }
function opsSummary(rows){ const late = rows.filter(d => (opsDays(d) || 0) > OPS_DAYS).length; return rows.length+' deal'+(rows.length === 1 ? '' : 's')+' · '+money(dsum(rows))+(late ? ' · '+late+' over '+OPS_DAYS+' days' : ''); }
function opsText(owner){
  const rows = opsRows(owner), now = new Date();
  const out = [opsTitle(owner)+' as of '+nice(today())+', '+now.getFullYear(), opsSummary(rows), ''];
  rows.forEach((d, i) => {
    const o = opsDetail(d);
    out.push((i + 1)+'. '+accName(d)+' — '+(d.title || 'Deal')+(d.service ? ' · '+d.service : '')+(dval(d) ? ' · '+money(dval(d)) : ''));
    out.push('   Handed '+(o.since ? dayMD(o.since) : '—')+' ('+o.days+' day'+(o.days === 1 ? '' : 's')+')'+(d.opsOwner ? ' · Ops owner: '+d.opsOwner : '')+(d.stProject ? ' · ST project '+d.stProject : ''));
    if(o.contact) out.push('   Contact: '+o.contact);
    if(o.site) out.push('   Site: '+o.site);
    if(d.handoffNote) out.push('   Handoff note: '+String(d.handoffNote).replace(/\s+/g, ' ').trim());
    if(o.last) out.push('   Latest: '+o.last.replace(/\s+/g, ' ').slice(0, 300));
    if(o.next) out.push('   Next step: '+o.next);
    out.push('');
  });
  if(!rows.length) out.push('No deals are with Ops right now.');
  return out.join('\n').trim();
}
function buildOpsPdf(owner){
  const rows = opsRows(owner), doc = pdfDoc(true);
  const y = pdfHeader(doc, opsTitle(owner), opsSummary(rows)+'  ·  oldest first');
  pdfTable(doc, y, ['Handed', 'Account / deal', 'Value', 'Ops owner', 'Contact / site', 'Handoff note', 'Latest / next step'], rows.map(d => {
    const o = opsDetail(d);
    return [(o.since ? dayMD(o.since) : '—')+'\n'+(o.days > OPS_DAYS ? red(o.days+' days') : o.days+' days'),
      accName(d)+'\n'+(d.title || 'Deal')+(d.service ? '\n'+d.service : '')+(d.stProject ? '\nST '+d.stProject : ''),
      dval(d) ? money(dval(d)) : '—', d.opsOwner || '—', [o.contact, o.site].filter(Boolean).join('\n'),
      String(d.handoffNote || '').slice(0, 600), [o.last ? 'Latest '+o.last.slice(0, 260) : '', o.next ? 'Next: '+o.next : ''].filter(Boolean).join('\n')];
  }), { fs:8, empty:'No deals are with Ops right now.', cols:{ 0:{ cellWidth:52 }, 1:{ cellWidth:118, fontStyle:'bold' }, 2:{ cellWidth:56, halign:'right' }, 3:{ cellWidth:78 }, 4:{ cellWidth:118 }, 5:{ cellWidth:150 } } });
  pdfFooter(doc);
  return doc;
}
function opsReportHtml(){
  const R = ui.opsRep, owners = opsOwners(), rows = opsRows(R.owner);
  const used = [...new Set(S.deals.filter(withOps).map(d => d.opsOwner).filter(Boolean))], list = owners.concat(used.filter(o => !owners.includes(o)));
  let body = '<div class="ph"><div><h2>'+esc(opsTitle(R.owner))+'</h2><p class="sub">'+esc(opsSummary(rows))+' · oldest first</p></div><button class="btn quiet sm" type="button" data-a="ops-close" aria-label="Close">✕</button></div>'
    + '<div class="row oprow"><label class="fld"><span class="sr">Ops owner</span><select class="inp" data-bind="opsRep.owner" data-rerender="1"><option value="all">All Ops owners</option>'+list.map(o => '<option'+(R.owner === o ? ' selected' : '')+'>'+esc(o)+'</option>').join('')+'</select></label>'
    + '<button class="btn" type="button" data-a="ops-copy">'+ic('copy')+'Copy for email</button>'
    + '<button class="btn ghost" type="button" data-a="ops-pdf"'+(ui.pdfBusy ? ' disabled' : '')+'>'+(ui.pdfBusy ? '<span class="spin"></span>' : ic('logs'))+'Save PDF</button>'
    + iIcon('Every open deal you’ve handed to Operations. Copy it into an Outlook email, or save a PDF to attach. Tap a deal to update its owner or handoff note.')+'</div>';
  if(!rows.length) body += '<div class="empty"><b>No deals are with Ops right now.</b> Move a deal to Handed to Ops, or log “Handed to Ops” on an account.</div>';
  else body += '<div class="tbl-wrap"><table class="opstbl"><thead><tr><th>Handed</th><th>Account / deal</th><th>Value</th><th>Ops owner</th><th>Contact</th><th>Handoff note</th><th>Next step</th></tr></thead><tbody>'
    + rows.map(d => { const o = opsDetail(d), td = (h, cls) => '<td'+(cls ? ' class="'+cls+'"' : '')+'><div>'+h+'</div></td>';
      return '<tr data-deal="'+esc(d.id)+'">'
      + td((o.since ? dayMD(o.since) : '—')+' <span class="chip'+(o.days > OPS_DAYS ? ' late' : '')+'">'+o.days+' day'+(o.days === 1 ? '' : 's')+'</span>', 'dt')
      + td('<span class="nm">'+esc(accName(d))+'</span><br>'+esc(d.title || 'Deal')+(d.service ? ' · '+esc(d.service) : ''))
      + td(dval(d) ? money(dval(d)) : '—', 'mono')
      + td(d.opsOwner ? esc(d.opsOwner) : '<span class="chip late">Pick owner</span>')
      + td(esc(o.contact)+(o.site ? '<br><span class="muted">'+esc(o.site)+'</span>' : ''))
      + td(d.handoffNote ? esc(String(d.handoffNote).slice(0, 220)) : '<span class="chip late">Add note</span>', 'desc')
      + td(esc(o.next || '—'), 'desc')+'</tr>'; }).join('')+'</tbody></table></div>';
  body += R.edit
    ? '<div class="dsec"><label class="fld"><span>Ops owners (one per line)</span><textarea class="inp" rows="4" data-bind="opsRep.ownersText">'+esc(R.ownersText != null ? R.ownersText : owners.join('\n'))+'</textarea></label><div class="row" style="justify-content:flex-end"><button class="btn quiet" type="button" data-a="ops-owners-cancel">Cancel</button><button class="btn" type="button" data-a="ops-owners-save">Save list</button></div></div>'
    : '<div class="row" style="justify-content:flex-end"><button class="btn quiet sm" type="button" data-a="ops-owners-edit">Edit Ops owner list</button></div>';
  return '<div class="scrim" data-a="ops-close"></div><aside class="dsheet wide" role="dialog" aria-label="With Ops report">'+body+'</aside>';
}
async function saveOpsOwners(){
  const list = String(ui.opsRep.ownersText != null ? ui.opsRep.ownersText : '').split('\n').map(s => s.trim()).filter(Boolean);
  if(!list.length){ toast('Add at least one Ops owner.'); return; }
  const ok = await w(() => Object.keys(S.settings || {}).length ? upd('system', 'settings', { opsOwners:list }) : put('system', 'settings', { opsOwners:list }), 'Ops owner list saved');
  if(ok){ ui.opsRep.edit = false; ui.opsRep.ownersText = null; render(true); }
}
function opsFileName(owner){ return 'With Ops '+(owner && owner !== 'all' ? owner+' ' : '')+today()+'.pdf'; }
