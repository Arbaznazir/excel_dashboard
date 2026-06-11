import { useEffect, useState, useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import { getMargins, getTaxBreakdown, getNegativeStock, getVendorAnalysis } from '../api/client'

const P = ['#7c3aed','#0891b2','#059669','#d97706','#db2777','#4f46e5','#ea580c','#16a34a','#9333ea','#0d9488']
const fmtCur = v => v == null ? '—' : '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })
const fmt = v => v == null ? '—' : typeof v === 'number' ? v.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : v
const TT = { backgroundColor:'#1e293b', borderColor:'#334155', borderWidth:1, textStyle:{color:'#f1f5f9',fontSize:11}, extraCssText:'border-radius:10px;box-shadow:0 8px 32px rgba(0,0,0,0.25)' }
const NO = { axisLine:{show:false}, axisTick:{show:false} }
const SL = { lineStyle:{color:'#f1f5f9',type:'dashed'} }

const Card = ({ children, style={} }) => (
  <div style={{background:'#fff',borderRadius:14,border:'1px solid #f1f5f9',boxShadow:'0 2px 8px rgba(0,0,0,0.06)',padding:16,...style}}>
    {children}
  </div>
)
const T = ({ children, action }) => (
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
    <div style={{fontSize:10,fontWeight:800,color:'#64748b',textTransform:'uppercase',letterSpacing:'0.08em'}}>{children}</div>
    {action && <div style={{fontSize:9,color:'#cbd5e1'}}>{action}</div>}
  </div>
)
const MiniSpinner = () => (
  <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:200}}>
    <div style={{width:28,height:28,borderRadius:'50%',border:'3px solid #ede9fe',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite'}} />
    <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
  </div>
)

export default function Analytics() {
  const [margins,  setMargins]  = useState([])
  const [tax,      setTax]      = useState([])
  const [negStock, setNegStock] = useState([])
  const [vendors,  setVendors]  = useState([])
  const [loadingCharts, setLoadingCharts] = useState(true)
  const [loadingNeg,    setLoadingNeg]    = useState(true)
  const [negPage,  setNegPage]  = useState(0)
  const NEG_PAGE_SIZE = 25

  useEffect(() => {
    Promise.all([getMargins(), getTaxBreakdown(), getVendorAnalysis()])
      .then(([m, t, v]) => { setMargins(m); setTax(t); setVendors(v); setLoadingCharts(false) })
    getNegativeStock()
      .then(n => { setNegStock(n); setLoadingNeg(false) })
  }, [])

  const negSlice = negStock.slice(negPage * NEG_PAGE_SIZE, (negPage + 1) * NEG_PAGE_SIZE)
  const negPages  = Math.ceil(negStock.length / NEG_PAGE_SIZE)

  const marginChartOpt = useMemo(() => {
    const top20 = [...margins].sort((a,b) => b.margin_pct - a.margin_pct).slice(0, 20)
    return {
      backgroundColor: 'transparent',
      tooltip: { ...TT, trigger: 'axis',
        formatter: p => `<b>${p[0].axisValue}</b><br/>Margin <b style="color:${p[0].color}">${Number(p[0].value).toFixed(1)}%</b>`,
      },
      grid: { top: 24, right: 16, bottom: 52, left: 8, containLabel: true },
      xAxis: {
        type: 'category',
        data: top20.map(m => m.division),
        axisLabel: { color: '#94a3b8', fontSize: 9, rotate: 30, interval: 0, overflow: 'truncate', width: 70 },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value', ...NO,
        axisLabel: { color: '#94a3b8', fontSize: 9, formatter: v => v.toFixed(0) + '%' },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      },
      series: [{
        type: 'bar', barMaxWidth: 32,
        data: top20.map(m => ({
          value: m.margin_pct,
          itemStyle: {
            borderRadius: [5, 5, 0, 0],
            color: {
              type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: m.margin_pct >= 30
                ? [{ offset: 0, color: '#059669' }, { offset: 1, color: '#d1fae5' }]
                : m.margin_pct >= 15
                ? [{ offset: 0, color: '#d97706' }, { offset: 1, color: '#fef9c3' }]
                : [{ offset: 0, color: '#dc2626' }, { offset: 1, color: '#fee2e2' }],
            },
          },
        })),
        label: { show: true, position: 'top', color: '#64748b', fontSize: 9, formatter: p => p.value.toFixed(0) + '%' },
      }],
    }
  }, [margins])

  const taxChartOpt = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { ...TT, trigger: 'item',
      formatter: p => `Tax <b>${p.name}%</b><br/>₹${Number(p.value).toLocaleString('en-IN')}<br/>${p.percent.toFixed(1)}%`,
    },
    legend: { bottom: 0, textStyle: { color: '#64748b', fontSize: 10 }, itemWidth: 8, itemHeight: 8 },
    series: [{
      type: 'pie', radius: ['44%','70%'], center: ['50%','44%'],
      itemStyle: { borderRadius: 5, borderColor: '#fff', borderWidth: 2 },
      label: { show: false },
      emphasis: { scale: true, scaleSize: 5,
        label: { show: true, fontSize: 12, fontWeight: 'bold', formatter: p => p.percent.toFixed(0)+'%' } },
      data: tax.map((t, i) => ({ name: t.tax_rate, value: Math.abs(t.total_amount), itemStyle: { color: P[i % P.length] } })),
    }],
  }), [tax])

  const vendorChartOpt = useMemo(() => ({
    backgroundColor: 'transparent',
    tooltip: { ...TT, trigger: 'axis', formatter: p => `<b>${p[0].name}</b><br/>₹${Number(p[0].value).toLocaleString('en-IN')}` },
    grid: { top: 4, right: 72, bottom: 4, left: 4, containLabel: true },
    xAxis: { type:'value', ...NO, axisLabel:{color:'#94a3b8',fontSize:9,formatter:v=>'₹'+(v/1000).toFixed(0)+'k'}, splitLine:SL },
    yAxis: { type:'category', data:vendors.slice(0,12).map(v=>v.vendor).reverse(), ...NO, axisLabel:{color:'#475569',fontSize:10} },
    series: [{ type:'bar', barMaxWidth:14,
      data: vendors.slice(0,12).map((v,i)=>({ value:v.total_amount,
        itemStyle:{ borderRadius:[0,5,5,0],
          color:{ type:'linear',x:0,y:0,x2:1,y2:0, colorStops:[{offset:0,color:P[i%P.length]+'33'},{offset:1,color:P[i%P.length]}] } }
      })).reverse(),
      label:{show:true,position:'right',color:'#64748b',fontSize:9,formatter:p=>'₹'+(p.value/1000).toFixed(1)+'k'},
    }],
  }), [vendors])

  const g = cols => ({ display:'grid', gridTemplateColumns:cols, gap:12 })
  const now = new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})

  return (
    <div style={{display:'flex',flexDirection:'column',gap:12}}>

      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:16,fontWeight:800,color:'#1e293b',letterSpacing:'-0.02em'}}>Analytics</div>
          <div style={{fontSize:11,color:'#94a3b8',marginTop:1}}>Margin · Tax · Vendor · Negative Stock · {now}</div>
        </div>
        <div style={{display:'flex',gap:12,fontSize:11}}>
          <span style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:8,height:8,borderRadius:'50%',background:'#059669',display:'inline-block'}} /><span style={{color:'#64748b'}}>≥30%</span></span>
          <span style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:8,height:8,borderRadius:'50%',background:'#d97706',display:'inline-block'}} /><span style={{color:'#64748b'}}>≥15%</span></span>
          <span style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:8,height:8,borderRadius:'50%',background:'#dc2626',display:'inline-block'}} /><span style={{color:'#64748b'}}>&lt;15%</span></span>
        </div>
      </div>

      {/* ROW 1 — Margin bar chart full width */}
      <Card>
        <T>Profit Margin % by Division</T>
        {loadingCharts ? <MiniSpinner /> : <ReactECharts option={marginChartOpt} style={{height:220}} />}
      </Card>

      {/* ROW 2 — Tax donut + Vendor bars */}
      <div style={g('1fr 1fr')}>
        <Card>
          <T>Tax Rate Breakdown</T>
          {loadingCharts ? <MiniSpinner /> : <ReactECharts option={taxChartOpt} style={{height:220}} />}
        </Card>
        <Card>
          <T action="top 12">Top Vendors by Amount</T>
          {loadingCharts ? <MiniSpinner /> : <ReactECharts option={vendorChartOpt} style={{height:220}} />}
        </Card>
      </div>

      {/* ROW 3 — Margin detail table */}
      <Card>
        <T>Division Margin Details</T>
        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
            <thead>
              <tr style={{borderBottom:'2px solid #f1f5f9'}}>
                {['Division','Items','Avg MRP','Avg Cost','Margin %','Total Amount','Est. Profit'].map(h=>(
                  <th key={h} style={{padding:'8px 12px',textAlign:'left',fontSize:9,fontWeight:700,color:'#94a3b8',textTransform:'uppercase',letterSpacing:'0.07em',whiteSpace:'nowrap'}}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {margins.map((row,i)=>(
                <tr key={i} style={{borderBottom:'1px solid #f8fafc'}} onMouseEnter={e=>e.currentTarget.style.background='#f8fafc'} onMouseLeave={e=>e.currentTarget.style.background=''}>
                  <td style={{padding:'7px 12px',color:'#334155',fontWeight:600}}>{row.division}</td>
                  <td style={{padding:'7px 12px',color:'#64748b'}}>{fmt(row.items)}</td>
                  <td style={{padding:'7px 12px',color:'#475569'}}>{fmtCur(row.avg_mrp)}</td>
                  <td style={{padding:'7px 12px',color:'#475569'}}>{fmtCur(row.avg_cost)}</td>
                  <td style={{padding:'7px 12px'}}>
                    <span style={{display:'inline-block',padding:'2px 8px',borderRadius:99,fontSize:10,fontWeight:700,
                      background:row.margin_pct>=30?'#d1fae5':row.margin_pct>=15?'#fef9c3':'#fee2e2',
                      color:row.margin_pct>=30?'#059669':row.margin_pct>=15?'#d97706':'#dc2626'}}>
                      {Number(row.margin_pct).toFixed(1)}%
                    </span>
                  </td>
                  <td style={{padding:'7px 12px',color:'#475569'}}>{fmtCur(row.total_amount)}</td>
                  <td style={{padding:'7px 12px',fontWeight:700,color:row.profit>=0?'#059669':'#dc2626'}}>{fmtCur(row.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ROW 4 — Negative stock (paginated) */}
      <Card>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
          <T>Negative Stock Items</T>
          <div style={{fontSize:11,color:'#94a3b8'}}>
            {loadingNeg ? 'Loading…' : `${negStock.length} items · page ${negPage+1}/${negPages||1}`}
          </div>
        </div>
        {loadingNeg ? <MiniSpinner /> : negStock.length === 0 ? (
          <div style={{textAlign:'center',padding:'32px 0',color:'#94a3b8',fontSize:13}}>No negative stock items.</div>
        ) : (
          <>
            <div style={{overflowX:'auto'}}>
              <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
                <thead>
                  <tr style={{borderBottom:'2px solid #f1f5f9'}}>
                    {['Item Details','Barcode','QTY','MRP','Amount','Division','MC'].map(h=>(
                      <th key={h} style={{padding:'8px 12px',textAlign:'left',fontSize:9,fontWeight:700,color:'#94a3b8',textTransform:'uppercase',letterSpacing:'0.07em',whiteSpace:'nowrap'}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {negSlice.map((row,i)=>(
                    <tr key={i} style={{borderBottom:'1px solid #f8fafc'}} onMouseEnter={e=>e.currentTarget.style.background='#fff5f5'} onMouseLeave={e=>e.currentTarget.style.background=''}>
                      <td style={{padding:'7px 12px',color:'#334155',maxWidth:220,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={row['Item Details']}>{row['Item Details']}</td>
                      <td style={{padding:'7px 12px',color:'#94a3b8',fontFamily:'monospace',fontSize:10}}>{row['BARCODE']??'—'}</td>
                      <td style={{padding:'7px 12px',color:'#dc2626',fontWeight:700}}>{fmt(row['QTY'])}</td>
                      <td style={{padding:'7px 12px',color:'#475569'}}>{fmtCur(row['MRP'])}</td>
                      <td style={{padding:'7px 12px',color:'#475569'}}>{fmtCur(row['AMOUNT'])}</td>
                      <td style={{padding:'7px 12px',color:'#64748b'}}>{row['DIVISION G']??'—'}</td>
                      <td style={{padding:'7px 12px',color:'#64748b'}}>{row['Material Centre']??'—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {negPages > 1 && (
              <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:6,marginTop:12}}>
                <button onClick={()=>setNegPage(p=>Math.max(0,p-1))} disabled={negPage===0}
                  style={{padding:'4px 12px',borderRadius:6,border:'1px solid #e2e8f0',background:negPage===0?'#f8fafc':'#fff',color:negPage===0?'#cbd5e1':'#475569',cursor:negPage===0?'default':'pointer',fontSize:11,fontWeight:600}}>
                  ← Prev
                </button>
                {Array.from({length:negPages},(_,i)=>i).slice(Math.max(0,negPage-2),negPage+3).map(i=>(
                  <button key={i} onClick={()=>setNegPage(i)}
                    style={{padding:'4px 10px',borderRadius:6,border:'1px solid',fontSize:11,fontWeight:600,cursor:'pointer',
                      borderColor:i===negPage?'#7c3aed':'#e2e8f0',
                      background:i===negPage?'#7c3aed':'#fff',
                      color:i===negPage?'#fff':'#475569'}}>
                    {i+1}
                  </button>
                ))}
                <button onClick={()=>setNegPage(p=>Math.min(negPages-1,p+1))} disabled={negPage===negPages-1}
                  style={{padding:'4px 12px',borderRadius:6,border:'1px solid #e2e8f0',background:negPage===negPages-1?'#f8fafc':'#fff',color:negPage===negPages-1?'#cbd5e1':'#475569',cursor:negPage===negPages-1?'default':'pointer',fontSize:11,fontWeight:600}}>
                  Next →
                </button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  )
}
