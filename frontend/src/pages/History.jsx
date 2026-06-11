import { useEffect, useState } from 'react'
import { FileSpreadsheet, Clock, TrendingUp, Package, DollarSign, AlertTriangle, Download } from 'lucide-react'
import { getUploadHistory, getSummary, getStockByDivision, getStockByCategory, getMrpVsCost, getTopItems } from '../api/client'
import { exportDashboardPDF } from '../utils/exportPDF'

const fmt    = n => n==null?'—':typeof n==='number'?n.toLocaleString('en-IN',{maximumFractionDigits:0}):n
const fmtK   = n => { if(!n) return '—'; if(n>=1e7) return '₹'+(n/1e7).toFixed(2)+'Cr'; if(n>=1e5) return '₹'+(n/1e5).toFixed(1)+'L'; return '₹'+(n/1000).toFixed(1)+'k' }
const fmtDate = s => { try { return new Date(s).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) } catch { return s } }

const Card = ({ children, style={} }) => (
  <div style={{background:'#fff',borderRadius:14,border:'1px solid #f1f5f9',boxShadow:'0 2px 8px rgba(0,0,0,0.06)',padding:16,...style}}>
    {children}
  </div>
)

function KPIChip({ icon: Icon, label, value, color }) {
  return (
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',padding:'8px 12px',background:'#f8fafc',borderRadius:10,minWidth:80}}>
      <Icon size={13} style={{color,marginBottom:3}} />
      <div style={{fontSize:13,fontWeight:800,color:'#1e293b'}}>{value}</div>
      <div style={{fontSize:8,color:'#94a3b8',textTransform:'uppercase',letterSpacing:'0.06em',marginTop:1}}>{label}</div>
    </div>
  )
}

export default function History() {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(null)

  useEffect(() => {
    getUploadHistory().then(h => { setHistory(h); setLoading(false) })
  }, [])

  const handleExportPDF = async (entry) => {
    setExporting(entry.filename)
    try {
      const [summary, divisions, categories, margins, topItems] = await Promise.all([
        getSummary(), getStockByDivision(), getStockByCategory(), getMrpVsCost(), getTopItems('amount', 20)
      ])
      await exportDashboardPDF({ summary, divisions, categories, margins, topItems, filename: entry.filename })
    } finally {
      setExporting(null)
    }
  }

  const now = new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})

  return (
    <div style={{display:'flex',flexDirection:'column',gap:12}}>

      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:16,fontWeight:800,color:'#1e293b',letterSpacing:'-0.02em'}}>Upload History</div>
          <div style={{fontSize:11,color:'#94a3b8',marginTop:1}}>Every uploaded Excel · KPI snapshots · PDF export · {now}</div>
        </div>
        <div style={{fontSize:11,color:'#64748b',background:'#f1f5f9',padding:'5px 14px',borderRadius:99,fontWeight:600}}>
          {history.length} uploads recorded
        </div>
      </div>

      {loading ? (
        <Card style={{display:'flex',alignItems:'center',justifyContent:'center',height:200}}>
          <div style={{width:28,height:28,borderRadius:'50%',border:'3px solid #ede9fe',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite'}} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </Card>
      ) : history.length === 0 ? (
        <Card style={{textAlign:'center',padding:48}}>
          <FileSpreadsheet size={40} style={{color:'#ddd6fe',margin:'0 auto 12px'}} />
          <div style={{fontSize:14,fontWeight:700,color:'#94a3b8'}}>No upload history yet</div>
          <div style={{fontSize:11,color:'#cbd5e1',marginTop:4}}>Upload an Excel file to start tracking history</div>
        </Card>
      ) : (
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          {history.map((entry, i) => (
            <Card key={i} style={{padding:'14px 16px'}}>
              <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:16}}>

                {/* Left: file info */}
                <div style={{display:'flex',gap:12,alignItems:'flex-start',flex:1}}>
                  <div style={{width:40,height:40,borderRadius:10,background:'linear-gradient(135deg,#ede9fe,#ddd6fe)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                    <FileSpreadsheet size={18} style={{color:'#7c3aed'}} />
                  </div>
                  <div>
                    <div style={{fontSize:13,fontWeight:700,color:'#1e293b',marginBottom:2}}>{entry.filename}</div>
                    <div style={{display:'flex',alignItems:'center',gap:6,fontSize:10,color:'#94a3b8'}}>
                      <Clock size={10} />
                      {fmtDate(entry.uploaded_at)}
                      <span style={{color:'#e2e8f0'}}>·</span>
                      <span>{fmt(entry.rows)} rows</span>
                      {entry.top_division && (
                        <>
                          <span style={{color:'#e2e8f0'}}>·</span>
                          <span>Top: <b style={{color:'#7c3aed'}}>{entry.top_division}</b></span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Center: KPI chips */}
                <div style={{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end',flex:2}}>
                  <KPIChip icon={Package}       label="SKUs"    value={fmt(entry.total_skus)}          color="#7c3aed" />
                  <KPIChip icon={TrendingUp}    label="QTY"     value={fmt(entry.total_qty)}            color="#0891b2" />
                  <KPIChip icon={DollarSign}    label="Value"   value={fmtK(entry.total_amount)}        color="#059669" />
                  <KPIChip icon={TrendingUp}    label="Margin"  value={entry.avg_margin_pct+'%'}        color="#d97706" />
                  <KPIChip icon={AlertTriangle} label="Neg."    value={fmt(entry.negative_stock)}       color="#dc2626" />
                </div>

                {/* Right: Export button */}
                <button
                  onClick={() => handleExportPDF(entry)}
                  disabled={exporting === entry.filename}
                  style={{
                    display:'flex',alignItems:'center',gap:6,
                    padding:'8px 16px',borderRadius:9,border:'none',cursor:'pointer',
                    background: exporting===entry.filename ? '#f1f5f9' : 'linear-gradient(135deg,#7c3aed,#4f46e5)',
                    color: exporting===entry.filename ? '#94a3b8' : '#fff',
                    fontSize:11,fontWeight:700,flexShrink:0,
                    boxShadow: exporting===entry.filename ? 'none' : '0 2px 8px rgba(124,58,237,0.3)',
                    transition:'all 0.2s',
                  }}>
                  {exporting === entry.filename ? (
                    <>
                      <div style={{width:10,height:10,borderRadius:'50%',border:'2px solid #cbd5e1',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite'}} />
                      Generating…
                    </>
                  ) : (
                    <>
                      <Download size={12} />
                      Export PDF
                    </>
                  )}
                </button>

              </div>

              {/* Margin bar indicator */}
              {entry.avg_margin_pct != null && (
                <div style={{marginTop:10,display:'flex',alignItems:'center',gap:8}}>
                  <div style={{fontSize:9,color:'#94a3b8',width:60}}>Avg Margin</div>
                  <div style={{flex:1,height:4,background:'#f1f5f9',borderRadius:99,overflow:'hidden'}}>
                    <div style={{
                      height:'100%',borderRadius:99,
                      width:`${Math.min(100,entry.avg_margin_pct)}%`,
                      background: entry.avg_margin_pct>=30?'#059669':entry.avg_margin_pct>=15?'#d97706':'#dc2626',
                    }} />
                  </div>
                  <div style={{fontSize:9,fontWeight:700,color:entry.avg_margin_pct>=30?'#059669':entry.avg_margin_pct>=15?'#d97706':'#dc2626',width:32}}>
                    {entry.avg_margin_pct}%
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
