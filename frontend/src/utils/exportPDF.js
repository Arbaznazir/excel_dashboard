import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

const P = ['#7c3aed','#0891b2','#059669','#d97706','#db2777','#4f46e5','#ea580c','#16a34a','#9333ea','#0d9488']
const fmtK = n => !n?'0':n>=1e7?(n/1e7).toFixed(2)+'Cr':n>=1e5?(n/1e5).toFixed(1)+'L':(n/1000).toFixed(1)+'k'
const fmt  = n => n==null?'0':typeof n==='number'?n.toLocaleString('en-IN',{maximumFractionDigits:0}):n

function buildHTML({ summary, divisions, categories, margins, topItems, filename }) {
  const now = new Date().toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
  const avgM = margins.length?(margins.reduce((s,m)=>s+m.margin_pct,0)/margins.length).toFixed(1):'0'
  const negP = summary?((summary.negative_stock_items/(summary.total_skus||1))*100).toFixed(1):'0'
  const tDiv = [...divisions].sort((a,b)=>b.amount-a.amount).slice(0,10)
  const tCat = [...categories].sort((a,b)=>Math.abs(b.amount)-Math.abs(a.amount)).slice(0,8)
  const mxD = tDiv[0]?.amount||1, mxC = Math.abs(tCat[0]?.amount)||1
  const kpis = [
    {l:'Total SKUs', v:fmt(summary?.total_skus), s:fmt(summary?.total_skus)+' products', c:'#7c3aed', bg:'#ede9fe'},
    {l:'Total QTY',  v:fmt(summary?.total_qty),  s:'units in stock', c:'#0891b2', bg:'#e0f2fe'},
    {l:'Stock Value',v:'Rs '+fmtK(summary?.total_amount), s:fmt(summary?.total_amount), c:'#059669', bg:'#d1fae5'},
    {l:'Avg MRP',    v:'Rs '+fmt(summary?.avg_mrp), s:'per item', c:'#d97706', bg:'#fef9c3'},
    {l:'Avg Margin', v:avgM+'%', s:'across divisions', c:'#4f46e5', bg:'#e0e7ff'},
    {l:'Neg. Stock', v:fmt(summary?.negative_stock_items), s:negP+'% of SKUs', c:'#dc2626', bg:'#fee2e2'},
  ]
  const css = `*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;background:#fff;width:1100px;color:#1e293b}
  .page{width:1100px;background:#fff;padding:28px 32px 32px;page-break-after:always;min-height:600px}
  .hdr{background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;padding:18px 24px;border-radius:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center}
  .hdr h1{font-size:20px;font-weight:800}.hdr .sub{font-size:11px;opacity:.75;margin-top:3px}.hdr .r{text-align:right;font-size:11px;opacity:.7}
  .kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:22px}
  .kpi{padding:14px;border-radius:10px;border:1px solid #e2e8f0}
  .kl{font-size:8px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.07em;margin-bottom:5px}
  .kv{font-size:19px;font-weight:800;line-height:1;margin-bottom:3px}
  .ks{font-size:9px;color:#94a3b8}.kb{height:3px;border-radius:99px;margin-top:8px}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:32px}
  .col{overflow:hidden}
  .st{font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:.07em;margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid #f1f5f9}
  table{width:100%;border-collapse:collapse;font-size:10px}
  th{padding:8px 10px;text-align:left;font-size:8px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em;border-bottom:2px solid #f1f5f9;white-space:nowrap}
  td{padding:7px 10px;border-bottom:1px solid #f8fafc}tr:nth-child(even) td{background:#fafafa}
  .btbl{width:100%;border-collapse:collapse;table-layout:fixed}
  .btbl tr{background:transparent!important}
  .btbl td{padding:4px 0;vertical-align:middle;border:none;background:transparent}
  .btbl .td-name{width:140px;font-size:10px;color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:capitalize;padding-right:10px}
  .btbl .td-bar{padding:0 6px}
  .btbl .td-val{width:64px;font-size:10px;font-weight:800;text-align:right;white-space:nowrap}
  .bt{width:100%;height:14px;background:#f1f5f9;border-radius:99px;overflow:hidden;display:block}
  .bf{height:14px;border-radius:99px;display:block}
  .pt{font-size:15px;font-weight:800;color:#1e293b;margin-bottom:14px;padding-bottom:8px;border-bottom:2px solid #f1f5f9}
  .badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:9px;font-weight:700}
  .strip{display:grid;grid-template-columns:repeat(6,1fr);background:#f5f3ff;border-radius:10px;padding:12px 0;margin-top:16px;border:1px solid #ede9fe}
  .si{text-align:center;padding:6px 0;border-right:1px solid #ddd6fe}.si:last-child{border-right:none}
  .sv{font-size:15px;font-weight:800}.sl{font-size:8px;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em;margin-top:2px}
  .foot{text-align:center;font-size:9px;color:#94a3b8;margin-top:18px;padding-top:10px;border-top:1px solid #f1f5f9}`
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="page">
  <div class="hdr"><div><h1>Stock Dashboard Report</h1><div class="sub">File: ${filename||'Current Data'} &middot; ${now}</div></div><div class="r">Royal Bazaar, Khanyar<br/>Inventory Report</div></div>
  <div class="kpis">${kpis.map(k=>`<div class="kpi" style="background:${k.bg}33;border-color:${k.c}22"><div class="kl">${k.l}</div><div class="kv" style="color:${k.c}">${k.v}</div><div class="ks">${k.s}</div><div class="kb" style="background:${k.c}"></div></div>`).join('')}</div>
  <div class="two">
    <div class="col"><div class="st">Top Divisions by Value</div><table class="btbl"><tbody>${tDiv.map((d,i)=>`<tr><td class="td-name">${d.division}</td><td class="td-bar"><div class="bt"><span class="bf" style="width:${(d.amount/mxD*100).toFixed(0)}%;background:${P[i%P.length]}"></span></div></td><td class="td-val" style="color:${P[i%P.length]}">Rs ${fmtK(d.amount)}</td></tr>`).join('')}</tbody></table></div>
    <div class="col"><div class="st">Top Categories by Value</div><table class="btbl"><tbody>${tCat.map((c,i)=>`<tr><td class="td-name">${c.category||'Other'}</td><td class="td-bar"><div class="bt"><span class="bf" style="width:${(Math.abs(c.amount)/mxC*100).toFixed(0)}%;background:${P[(i+2)%P.length]}"></span></div></td><td class="td-val" style="color:${P[(i+2)%P.length]}">Rs ${fmtK(Math.abs(c.amount))}</td></tr>`).join('')}</tbody></table></div>
  </div>
  <div class="foot" style="margin-top:24px">Page 1 of 3 &middot; Stock Dashboard Report &middot; Generated ${now}</div>
</div>
<div class="page">
  <div class="pt">Margin Analysis by Division</div>
  <table><thead><tr><th>Division</th><th>Items</th><th>Avg MRP</th><th>Avg Cost</th><th>Margin %</th><th>Total Amount</th><th>Est. Profit</th></tr></thead><tbody>
  ${margins.sort((a,b)=>b.margin_pct-a.margin_pct).map(r=>`<tr><td style="font-weight:600;color:#334155">${(r.division||'').slice(0,22)}</td><td style="color:#64748b">${fmt(r.items)}</td><td>Rs ${fmt(r.avg_mrp)}</td><td>Rs ${fmt(r.avg_cost)}</td><td><span class="badge" style="background:${r.margin_pct>=30?'#d1fae5':r.margin_pct>=15?'#fef9c3':'#fee2e2'};color:${r.margin_pct>=30?'#059669':r.margin_pct>=15?'#d97706':'#dc2626'}">${Number(r.margin_pct).toFixed(1)}%</span></td><td>Rs ${fmt(r.total_amount)}</td><td style="font-weight:700;color:${(r.profit||0)>=0?'#059669':'#dc2626'}">${(r.profit||0)>=0?'+':''}Rs ${fmt(r.profit)}</td></tr>`).join('')}
  </tbody></table>
  <div class="foot">Page 2 of 3 &middot; Stock Dashboard Report</div>
</div>
<div class="page">
  <div class="pt">Top 20 Items by Stock Value</div>
  <table><thead><tr><th>#</th><th>Item Name</th><th>Division</th><th style="text-align:right">QTY</th><th style="text-align:right">MRP</th><th style="text-align:right">Amount</th></tr></thead><tbody>
  ${topItems.slice(0,20).map((r,i)=>`<tr><td style="color:#94a3b8;font-weight:600">${i+1}</td><td style="font-weight:600;color:#1e293b">${(r['Item Details']||'').slice(0,44)}</td><td style="color:#64748b">${(r['DIVISION G']||r['Division']||'').slice(0,18)}</td><td style="text-align:right;font-weight:700;color:${(r['QTY']||0)<0?'#dc2626':'#334155'}">${fmt(r['QTY'])}</td><td style="text-align:right;color:#475569">Rs ${fmt(r['MRP'])}</td><td style="text-align:right;font-weight:600">Rs ${fmt(r['AMOUNT'])}</td></tr>`).join('')}
  </tbody></table>
  <div class="strip">${[{l:'Total SKUs',v:fmt(summary?.total_skus),c:'#7c3aed'},{l:'Total QTY',v:fmt(summary?.total_qty),c:'#0891b2'},{l:'Stock Value',v:'Rs '+fmtK(summary?.total_amount),c:'#059669'},{l:'Avg Margin',v:avgM+'%',c:'#d97706'},{l:'Neg. Items',v:fmt(summary?.negative_stock_items),c:'#dc2626'},{l:'Divisions',v:String(divisions.length),c:'#4f46e5'}].map(s=>`<div class="si"><div class="sv" style="color:${s.c}">${s.v}</div><div class="sl">${s.l}</div></div>`).join('')}</div>
  <div class="foot">Page 3 of 3 &middot; Stock Dashboard Report</div>
</div>
</body></html>`
}

export async function exportDashboardPDF({ summary, divisions, categories, margins, topItems, filename }) {
  const html = buildHTML({ summary, divisions, categories, margins, topItems, filename })
  const wrap = document.createElement('div')
  wrap.style.cssText = 'position:fixed;left:-9999px;top:0;z-index:-1;background:#fff;box-shadow:none;border:none'
  wrap.innerHTML = html
  document.body.appendChild(wrap)
  await new Promise(r => setTimeout(r, 400))

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const pages = wrap.querySelectorAll('.page')

  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i], {
      scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false, windowWidth: 1100,
      onclone: doc => { doc.body.style.background = '#fff'; doc.body.style.boxShadow = 'none' }
    })
    const img = canvas.toDataURL('image/jpeg', 0.93)
    const ratio = canvas.height / canvas.width
    if (i > 0) doc.addPage()
    doc.addImage(img, 'JPEG', 0, 0, W, W * ratio)
  }

  document.body.removeChild(wrap)
  doc.save(`StockDashboard_${new Date().toISOString().slice(0,10)}.pdf`)
}
