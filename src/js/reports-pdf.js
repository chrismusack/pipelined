// ---------- REPORTS: PDF ----------
// Drawn directly with jsPDF (text, boxes and tables), not a screenshot of the page, so it works inside the Claude frame.
const PDF_LIBS = [
  ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', 'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js'],
  ['https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js', 'https://unpkg.com/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js']
];
function loadScript(urls){
  return new Promise((res, rej) => { let i = 0; const next = () => { if(i >= urls.length) return rej(new Error('load')); const s = document.createElement('script'); s.src = urls[i++]; s.onload = () => res(); s.onerror = () => { s.remove(); next(); }; document.head.appendChild(s); }; next(); });
}
let pdfLibP = null;
const hasJsPdf = () => !!(window.jspdf && window.jspdf.jsPDF);
const hasAutoTable = () => hasJsPdf() && !!(window.jspdf.jsPDF.API.autoTable || (window.jspdfAutoTable && (window.jspdfAutoTable.default || window.jspdfAutoTable.autoTable)));
function loadPdfLib(){
  if(hasAutoTable()) return Promise.resolve();
  if(!pdfLibP) pdfLibP = (async () => { if(!hasJsPdf()) await loadScript(PDF_LIBS[0]); if(!hasAutoTable()) await loadScript(PDF_LIBS[1]); if(!hasAutoTable()) throw new Error('load'); })().catch(e => { pdfLibP = null; throw e; });
  return pdfLibP;
}
// The built-in PDF fonts cover Latin-1 only: swap typographic marks for plain ones and anything else for "?".
const pt = (v) => String(v == null ? '' : v).replace(/[‘’′]/g, "'").replace(/[“”″]/g, '"').replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/[•●]/g, '·').replace(/[   ​]/g, ' ').replace(/[^\x09\x0A\x0D\x20-\x7E¡-ÿ]/g, '?');
const PC = { ink:[14,26,51], muted:[89,102,127], brand:[33,81,176], brandText:[29,74,163], line:[220,227,238], soft:[238,242,248], head:[51,65,92], ok:[23,120,74], bad:[180,35,24] };
const PM = 40;
function pdfDoc(landscape){ const doc = new window.jspdf.jsPDF({ unit:'pt', format:'letter', orientation:landscape ? 'landscape' : 'portrait' }); doc.__W = doc.internal.pageSize.getWidth(); doc.__H = doc.internal.pageSize.getHeight(); return doc; }
const pcw = (doc) => doc.__W - 2 * PM;
function pdfRoom(doc, y, need){ if(y + need > doc.__H - PM - 14){ doc.addPage(); return PM; } return y; }
function pdfHeader(doc, title, sub){
  const y = PM, img = $('pdflogo');
  if(img && img.src && img.naturalWidth){ const h = 26, w = h * img.naturalWidth / img.naturalHeight; try { doc.addImage(img.src, 'PNG', PM, y, w, h); } catch(e){} }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.setTextColor(...PC.ink); doc.text(pt(title), PM, y + 52);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...PC.muted); doc.text(pt(sub), PM, y + 66);
  const now = new Date(), right = [];
  if(repName()) right.push([repName(), true]); if(S.settings.repTitle) right.push([S.settings.repTitle, false]);
  right.push(['Generated '+nice(today())+', '+now.getFullYear()+' '+now.toLocaleTimeString([], { hour:'numeric', minute:'2-digit' }), false]);
  right.forEach(([t, b], i) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(b ? 10.5 : 8.5); doc.setTextColor(...(b ? PC.ink : PC.muted)); doc.text(pt(t), doc.__W - PM, y + 40 + i * 12, { align:'right' }); });
  doc.setDrawColor(...PC.brand); doc.setLineWidth(1.6); doc.line(PM, y + 76, doc.__W - PM, y + 76);
  return y + 96;
}
function pdfH2(doc, y, text, x){ doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...PC.brandText); doc.text(pt(String(text).toUpperCase()), x == null ? PM : x, y); return y + 8; }
function pdfTable(doc, y, head, body, o){
  o = o || {};
  const rows = body.length ? body : [[{ content:o.empty || 'None.', colSpan:head.length, styles:{ textColor:PC.muted } }]];
  const opts = {
    startY:y, head:[head.map(pt)], body:rows.map(r => r.map(c => (c && typeof c === 'object') ? Object.assign({}, c, { content:pt(c.content) }) : pt(c))),
    theme:'plain', margin:{ left:o.left == null ? PM : o.left, right:o.right == null ? PM : o.right, top:PM, bottom:PM + 14 },
    styles:{ font:'helvetica', fontSize:o.fs || 8, cellPadding:{ top:4, bottom:4, left:5, right:5 }, textColor:PC.ink, lineColor:PC.line, lineWidth:{ bottom:0.5 }, overflow:'linebreak', valign:'top' },
    headStyles:{ fillColor:PC.soft, textColor:PC.head, fontStyle:'bold' }, columnStyles:o.cols || {}, rowPageBreak:'avoid', showHead:'everyPage',
    didParseCell:(h) => { const cs = (o.cols || {})[h.column.index]; if(h.section === 'head' && cs && cs.halign) h.cell.styles.halign = cs.halign; }
  };
  if(window.jspdf.jsPDF.API.autoTable) doc.autoTable(opts); else (window.jspdfAutoTable.default || window.jspdfAutoTable.autoTable)(doc, opts);
  return doc.lastAutoTable.finalY + 18;
}
function pdfGoal(doc, y, label, v, t){
  const p = pctOf(v, t), hit = t > 0 && v >= t, x = PM + 64, w = pcw(doc) - 64 - 190;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...PC.ink); doc.text(pt(label), PM, y + 8.5);
  doc.setFillColor(...PC.soft); doc.setDrawColor(...PC.line); doc.setLineWidth(0.6); doc.roundedRect(x, y, w, 11, 5.5, 5.5, 'FD');
  const fw = Math.max(0, Math.min(1, t > 0 ? v / t : 0)) * w;
  if(fw > 0){ doc.setFillColor(...(hit ? PC.ok : PC.brand)); doc.roundedRect(x, y, Math.max(fw, 11), 11, 5.5, 5.5, 'F'); }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...(hit ? PC.ok : PC.ink)); doc.text(pt(money(v)+' of '+money(Math.round(t))+'  ·  '+p+'%'), doc.__W - PM, y + 8.5, { align:'right' });
  return y + 22;
}
function pdfKpis(doc, y, items){
  const g = 8, n = 4, w = (pcw(doc) - (n - 1) * g) / n, h = 42;
  items.forEach((k, i) => { const r = Math.floor(i / n), c = i % n, x = PM + c * (w + g), yy = y + r * (h + g);
    doc.setDrawColor(...PC.line); doc.setLineWidth(0.8); doc.roundedRect(x, yy, w, h, 5, 5, 'S');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); doc.setTextColor(...PC.ink); doc.text(pt(k[0]), x + 9, yy + 19);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...PC.muted); doc.text(pt(k[1]), x + 9, yy + 32, { maxWidth:w - 14 }); });
  return y + Math.ceil(items.length / n) * (h + g) + 12;
}
function pdfPair(doc, y, A, B){
  y = pdfRoom(doc, y, 150);
  const gap = 18, half = (pcw(doc) - gap) / 2, xB = PM + half + gap;
  pdfH2(doc, y, A[0]); pdfH2(doc, y, B[0], xB);
  const page = doc.internal.getCurrentPageInfo().pageNumber;
  const y1 = pdfTable(doc, y + 8, A[1], A[2], { left:PM, right:doc.__W - PM - half, cols:A[3] });
  const p1 = doc.internal.getCurrentPageInfo().pageNumber; doc.setPage(page);
  const y2 = pdfTable(doc, y + 8, B[1], B[2], { left:xB, right:PM, cols:B[3] });
  const p2 = doc.internal.getCurrentPageInfo().pageNumber;
  if(p1 > p2){ doc.setPage(p1); return y1; } if(p2 > p1) return y2;
  return Math.max(y1, y2);
}
function pdfFooter(doc){
  const n = doc.getNumberOfPages();
  for(let i = 1; i <= n; i++){ doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...PC.muted);
    doc.text(pt('Pipelined · Hydromax Services'+(repName() ? ' · '+repName() : '')), PM, doc.__H - 22); doc.text('Page '+i+' of '+n, doc.__W - PM, doc.__H - 22, { align:'right' }); }
}
const bold = (s) => ({ content:s, styles:{ fontStyle:'bold' } });
const red = (s) => ({ content:s, styles:{ textColor:PC.bad, fontStyle:'bold' } });
const R_ = { halign:'right' };
function buildDashPdf(){
  const D = dashData(), wm = wMargin(D.won), doc = pdfDoc(false);
  let y = pdfHeader(doc, 'Sales report', rangeLabel(D.f, D.t)+'  ·  '+D.wd+' working day'+(D.wd === 1 ? '' : 's'));
  y = pdfH2(doc, y, 'Goals') + 6; y = pdfGoal(doc, y, 'Won', D.wv, D.tg.won); y = pdfGoal(doc, y, 'Quoted', D.qv, D.tg.quoted); y += 8;
  y = pdfH2(doc, y, 'Summary') + 6;
  y = pdfKpis(doc, y, [[String(D.est.length), 'Estimates sent'], [money(D.qv), 'Estimate value'], [money(D.wv), 'Won · '+D.won.length+' deal'+(D.won.length === 1 ? '' : 's')], [money(D.lv), 'Lost · '+D.lost.length+' deal'+(D.lost.length === 1 ? '' : 's')],
    [D.cr.pct == null ? '-' : Math.round(D.cr.pct)+'%', 'Close rate · trailing '+ui.R.trail+' days ($)'], [wm == null ? '-' : Math.round(wm)+'%', 'Avg margin on won'], [String(D.accts), 'Accounts touched'], [String(D.logs.length), 'Total logs']]);
  const B = D.bd, ops = S.deals.filter(withOps);
  y = pdfH2(doc, y, 'Business development') + 6;
  y = pdfKpis(doc, y, [[String(B.hand.length), 'Handoffs to Operations · '+(Math.round(B.perWeek * 10) / 10)+'/week'], [String(B.newAccts.length), 'New accounts · '+B.newDeals.length+' new deals'], [String(B.convos.length), 'Discovery conversations'], [String(B.walked.length), 'Site visits walked'],
    [String(ops.length)+' · '+money(dsum(ops)), 'With Operations now'], [String(ops.filter(d => d.stage === 'handoff').length), 'Waiting on estimate'], [String(ops.filter(d => d.stage !== 'handoff').length), 'Estimate sent or in follow-up'], [String(ops.filter(d => opsClock(d).late).length), 'Need a check-in (over '+OPS_DAYS+' days)']]);
  const tRows = (arr) => typeRows(arr).map(r => [r.l, String(r.n), money(r.v)]).concat([[bold('Total'), bold(String(arr.length)), bold(money(dsum(arr)))]]);
  const numC = { 1:R_, 2:R_ };
  y = pdfPair(doc, y, ['Won by type', ['Type', 'Deals', 'Value'], tRows(D.won), numC], ['Lost by type', ['Type', 'Deals', 'Value'], tRows(D.lost), numC]);
  const byType = Object.keys(TYPES).map(k => [k, D.logs.filter(x => x.type === k).length]).filter(r => r[1]).sort((a, b) => b[1] - a[1]);
  const open = S.deals.filter(d => d.status === 'open');
  y = pdfPair(doc, y, ['Touchpoints by type', ['Action type', 'Logs'], byType.map(([k, n]) => [TYPES[k], String(n)]), { 1:R_ }],
    ['Pipeline by stage (today)', ['Stage', 'Deals', 'Value'], STAGES.map(([k, l]) => { const a = open.filter(d => d.stage === k); return [l, String(a.length), money(dsum(a))]; }).concat([[bold('Open'), bold(String(open.length)), bold(money(dsum(open)))]]), numC]);
  y = pdfRoom(doc, y, 80); y = pdfH2(doc, y, 'Aging estimates · older than '+AGING_DAYS+' days ('+D.aging.length+' · '+money(D.aging.reduce((s, r) => s + dval(r.d), 0))+')');
  y = pdfTable(doc, y, ['Customer', 'Deal', 'Value', 'Sent', 'Age', 'Next action', 'Description'], D.aging.map(r => { const nx = nextFor(r.d); return [accName(r.d), r.d.title || 'Deal', money(dval(r.d)), md(r.sent), r.age+'d', nx ? (TYPES[nx.type] || '')+(nx.due ? ' · '+dayMD(nx.due) : '') : red('None'), nx ? nx.description || '' : '']; }),
    { cols:{ 0:{ cellWidth:92, fontStyle:'bold' }, 1:{ cellWidth:86 }, 2:{ halign:'right', cellWidth:56 }, 3:{ cellWidth:30 }, 4:{ halign:'right', cellWidth:30 }, 5:{ cellWidth:80 } }, empty:'No open estimate is older than '+AGING_DAYS+' days.' });
  const ev = dealEvents(D);
  y = pdfRoom(doc, y, 80); y = pdfH2(doc, y, 'Deal activity ('+ev.length+')');
  y = pdfTable(doc, y, ['Date', 'Account', 'Deal', 'Event', 'Type', 'Value', 'Margin'], ev.map(e => { const m = marginOf(e.d); return [dayMD(e.date), accName(e.d), e.d.title || 'Deal', e.what, DTYPE_LABEL[dtypeOf(e.d)], money(dval(e.d)), m == null ? '-' : (m < MARGIN_MIN ? red(m+'%') : m+'%')]; }),
    { cols:{ 0:{ cellWidth:50 }, 1:{ cellWidth:110, fontStyle:'bold' }, 5:{ halign:'right' }, 6:{ halign:'right' } }, empty:'No estimates sent, won or lost in this range.' });
  const logs = D.logs.slice().sort((a, b) => (a.doneDate || '').localeCompare(b.doneDate || '') || accName(a).localeCompare(accName(b)));
  y = pdfRoom(doc, y, 80); y = pdfH2(doc, y, 'Logs ('+logs.length+')');
  pdfTable(doc, y, ['Date', 'Account', 'Type', 'Result', 'Note'], logs.map(x => [dayMD(x.doneDate), accName(x), TYPES[x.type] || x.type || '', (RESULTS[x.result] || '')+(x.inbound ? ' (inbound)' : ''), String(x.resultNote || '').slice(0, 400)]),
    { cols:{ 0:{ cellWidth:50 }, 1:{ cellWidth:100, fontStyle:'bold' }, 2:{ cellWidth:66 }, 3:{ cellWidth:70 } }, empty:'No logs in this range.' });
  pdfFooter(doc);
  return doc;
}
function buildActionsPdf(ids){
  const set = new Set(ids), rows = S.actions.filter(x => set.has(x.id)).sort((a, b) => (dateOf(a) || '9').localeCompare(dateOf(b) || '9') || accName(a).localeCompare(accName(b)));
  const open = rows.filter(x => x.status === 'open').length, doc = pdfDoc(true);
  const y = pdfHeader(doc, 'Actions', rows.length+' selected  ·  '+open+' open  ·  '+(rows.length - open)+' logged');
  pdfTable(doc, y, ['Date', 'Account', 'Type', 'Action / result', 'Contact', 'Phone', 'Status'], rows.map(x => {
    const a = accOf(x.account) || {}, d = x.deal ? dealOf(x.deal) : null, lines = [x.status === 'done' ? String(x.resultNote || '').slice(0, 500) : x.description || ''];
    if(x.status === 'open' && x.type === 'visit' && a.hours) lines.push('Hours: '+a.hours);
    if(x.status === 'open' && x.type === 'visit' && a.address) lines.push(a.address);
    if(d) lines.push('Deal: '+(d.title || 'Deal')+' · '+money(dval(d)));
    const status = x.status === 'done' ? (RESULTS[x.result] || 'Logged') : (x.due && x.due < today() ? red('Overdue') : 'Open');
    return [isAI(x) && x.status === 'open' && !x.due ? 'AI' : dayMD(dateOf(x)), accName(x), TYPES[x.type] || '', lines.filter(Boolean).join('\n'), a.contact || '', a.phone || '', status];
  }), { fs:8.5, cols:{ 0:{ cellWidth:52 }, 1:{ cellWidth:120, fontStyle:'bold' }, 2:{ cellWidth:76 }, 4:{ cellWidth:84 }, 5:{ cellWidth:80 }, 6:{ cellWidth:58 } } });
  pdfFooter(doc);
  return doc;
}
async function savePdf(build, filename){
  if(ui.pdfBusy) return;
  let dl = null; try { dl = await window.claude.use('downloads'); } catch(e){ dl = null; }
  ui.pdfBusy = true; render(true);
  try {
    await loadPdfLib();
    const doc = build(), blob = doc.output('blob');
    if(dl){ await dl.save({ filename, data:blob }); toast('PDF saved'); }
    else { doc.save(filename); toast('PDF downloaded'); }
  } catch(e){
    const c = e && e.code;
    if(c === 'declined'){ /* the viewer said no */ }
    else if(c === 'rate_limited') toast('A save is already waiting for you. Finish that one first.');
    else if(c === 'extension_not_enabled' || c === 'unavailable' || c === 'not_granted' || c === 'capability_disabled') toast('Saving PDFs isn’t available in this view.');
    else { console.error(e); toast(e && e.message === 'load' ? 'Couldn’t load the PDF tool. Check your connection and try again.' : 'Couldn’t build the PDF. Try again.'); }
  } finally { ui.pdfBusy = false; render(true); }
}
function dashFileName(){ const [f, t] = rangeOf(ui.R); return 'Sales report '+(repName() ? repName()+' ' : '')+(f === t ? f : f+' to '+t)+'.pdf'; }
