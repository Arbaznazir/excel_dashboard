import { useEffect, useState, useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import { Package, TrendingUp, DollarSign, AlertTriangle, Layers, BarChart2, Download } from 'lucide-react'
import { getSummary, getStockByDivision, getStockByCategory, getMrpVsCost, getTopItems } from '../api/client'
import { exportDashboardPDF } from '../utils/exportPDF'

const fmt    = n => n == null ? '—' : typeof n === 'number' ? n.toLocaleString('en-IN',{maximumFractionDigits:0}) : n
const fmtCur = n => n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN',{maximumFractionDigits:0})
const fmtK   = n => { if(n==null) return '—'; if(n>=1e7) return '₹'+(n/1e7).toFixed(2)+'Cr'; if(n>=1e5) return '₹'+(n/1e5).toFixed(1)+'L'; return '₹'+(n/1000).toFixed(1)+'k' }

const P  = ['#6d28d9','#0891b2','#059669','#d97706','#db2777','#4f46e5','#0284c7','#16a34a','#9333ea','#ea580c','#0d9488','#b45309','#dc2626','#65a30d','#6366f1']
const PL = ['#ede9fe','#cffafe','#d1fae5','#fef3c7','#fce7f3','#e0e7ff','#e0f2fe','#dcfce7','#f3e8ff','#ffedd5','#ccfbf1','#fef9c3','#fee2e2','#ecfccb','#e0e7ff']
const TT = { backgroundColor:'#1e293b', borderColor:'#334155', borderWidth:1, textStyle:{color:'#f1f5f9',fontSize:11}, extraCssText:'border-radius:10px;box-shadow:0 8px 32px rgba(0,0,0,0.25)' }
const NO = { axisLine:{show:false}, axisTick:{show:false} }
const SL = { lineStyle:{color:'#f1f5f9',type:'dashed'} }

const Card = ({ children, style={} }) => (
  <div style={{background:'#fff',borderRadius:14,border:'1px solid #f1f5f9',boxShadow:'0 2px 8px rgba(0,0,0,0.06)',padding:14,...style}}>
    {children}
  </div>
)
const Title = ({ children, action }) => (
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
    <div style={{fontSize:10,fontWeight:800,color:'#64748b',textTransform:'uppercase',letterSpacing:'0.08em'}}>{children}</div>
    {action && <div style={{fontSize:9,color:'#cbd5e1'}}>{action}</div>}
  </div>
)

function Spinner() {
  return (
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:'60vh',gap:12}}>
      <div style={{width:36,height:36,borderRadius:'50%',border:'3px solid #ede9fe',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite'}} />
      <div style={{fontSize:12,color:'#94a3b8'}}>Loading dashboard…</div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export default function Dashboard() {
  const [summary,    setSummary]    = useState(null)
  const [divisions,  setDivisions]  = useState([])
  const [categories, setCategories] = useState([])
  const [margins,    setMargins]    = useState([])
  const [topItems,   setTopItems]   = useState([])
  const [topBy,      setTopBy]      = useState('amount')
  const [loading,    setLoading]    = useState(true)
  const [exporting,  setExporting]  = useState(false)

  const handleExportPDF = async () => {
    setExporting(true)
    try {
      await exportDashboardPDF({ summary, divisions, categories, margins, topItems })
    } finally {
      setExporting(false)
    }
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([getSummary(), getStockByDivision(), getStockByCategory(), getMrpVsCost(), getTopItems('amount',10)])
      .then(([s,d,c,m,t]) => { setSummary(s); setDivisions(d); setCategories(c); setMargins(m); setTopItems(t); setLoading(false) })
  }, [])

  useEffect(() => { if (!loading) getTopItems(topBy,10).then(setTopItems) }, [topBy])

  /* Chart: MRP vs Cost area line */
  const mrpAreaOpt = useMemo(() => ({
    backgroundColor:'transparent',
    tooltip:{ ...TT, trigger:'axis', formatter: p => {
      const mrp=p.find(x=>x.seriesName==='MRP'), cost=p.find(x=>x.seriesName==='Cost')
      const mg = mrp?.value ? ((mrp.value-(cost?.value||0))/mrp.value*100).toFixed(1) : '—'
      return `<b>${p[0].name}</b><br/>MRP <b style="color:#a78bfa">₹${(mrp?.value||0).toFixed(0)}</b>  Cost <b style="color:#fb923c">₹${(cost?.value||0).toFixed(0)}</b><br/>Margin <b style="color:#34d399">${mg}%</b>`
    }},
    legend:{ data:['MRP','Cost'], top:2, right:4, textStyle:{color:'#94a3b8',fontSize:10}, itemWidth:12, itemHeight:2 },
    grid:{ top:24, right:12, bottom:38, left:8, containLabel:true },
    xAxis:{ type:'category', data:margins.map(m=>m.division), axisLine:{lineStyle:{color:'#e2e8f0'}}, axisTick:{show:false},
      axisLabel:{color:'#94a3b8',fontSize:8,rotate:30,interval:0,overflow:'truncate',width:55} },
    yAxis:{ type:'value', ...NO, axisLabel:{color:'#94a3b8',fontSize:9,formatter:v=>'₹'+v}, splitLine:SL },
    series:[
      { name:'MRP', type:'line', smooth:true, data:margins.map(m=>m.avg_mrp),
        lineStyle:{color:'#7c3aed',width:2}, itemStyle:{color:'#7c3aed'}, symbol:'circle', symbolSize:4,
        areaStyle:{color:{type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:'#7c3aed25'},{offset:1,color:'#7c3aed00'}]}} },
      { name:'Cost', type:'line', smooth:true, data:margins.map(m=>m.avg_cost),
        lineStyle:{color:'#f97316',width:2}, itemStyle:{color:'#f97316'}, symbol:'circle', symbolSize:4,
        areaStyle:{color:{type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:'#f9731625'},{offset:1,color:'#f9731600'}]}} },
    ],
  }), [margins])

  /* Chart: Division — dual smooth line (amount + items) */
  const divBarOpt = useMemo(() => ({
    backgroundColor:'transparent',
    tooltip:{ ...TT, trigger:'axis',
      formatter:p=>`<b>${p[0].name}</b><br/>Amount <b style="color:#a78bfa">₹${Number(p[0].value).toLocaleString('en-IN')}</b><br/>Items <b style="color:#34d399">${(p[1]?.value||0).toLocaleString()}</b>` },
    legend:{ data:['Amount','Items'], top:2, right:4, textStyle:{color:'#94a3b8',fontSize:10}, itemWidth:12, itemHeight:2 },
    grid:{ top:28, right:50, bottom:44, left:8, containLabel:true },
    xAxis:{ type:'category', data:divisions.map(d=>d.division), axisLine:{lineStyle:{color:'#e2e8f0'}}, axisTick:{show:false},
      axisLabel:{color:'#94a3b8',fontSize:9,rotate:35,interval:0,overflow:'truncate',width:65} },
    yAxis:[
      { type:'value', ...NO, axisLabel:{color:'#94a3b8',fontSize:9,formatter:v=>v>=1e6?(v/1e6).toFixed(1)+'M':(v/1000).toFixed(0)+'k'}, splitLine:SL },
      { type:'value', ...NO, axisLabel:{color:'#94a3b8',fontSize:9,formatter:v=>v>=1000?(v/1000).toFixed(0)+'k':v}, splitLine:{show:false} },
    ],
    series:[
      { name:'Amount', type:'line', smooth:true, yAxisIndex:0, data:divisions.map(d=>d.amount),
        lineStyle:{color:'#7c3aed',width:2.5}, itemStyle:{color:'#7c3aed'}, symbol:'circle', symbolSize:5,
        areaStyle:{color:{type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:'#7c3aed20'},{offset:1,color:'#7c3aed00'}]}} },
      { name:'Items', type:'line', smooth:true, yAxisIndex:1, data:divisions.map(d=>d.items),
        lineStyle:{color:'#10b981',width:2,type:'dashed'}, itemStyle:{color:'#10b981'}, symbol:'circle', symbolSize:4 },
    ],
  }), [divisions])

  /* Chart: Donut */
  const donutOpt = useMemo(() => ({
    backgroundColor:'transparent',
    tooltip:{ ...TT, trigger:'item', formatter:p=>`<b>${p.name}</b><br/>₹${Number(p.value).toLocaleString('en-IN')}<br/>${p.percent.toFixed(1)}%` },
    legend:{
      orient:'vertical', right:'2%', top:'middle',
      textStyle:{color:'#64748b',fontSize:9}, itemWidth:8, itemHeight:8, itemGap:7,
      formatter:n=>n.length>12?n.slice(0,12)+'…':n,
    },
    series:[{ type:'pie', radius:['40%','68%'], center:['34%','50%'],
      itemStyle:{borderRadius:4,borderColor:'#fff',borderWidth:2},
      label:{show:false}, labelLine:{show:false},
      emphasis:{scale:true,scaleSize:5,
        label:{show:true,fontSize:12,fontWeight:'bold',formatter:p=>p.percent.toFixed(0)+'%'}},
      data:[...categories].sort((a,b)=>Math.abs(b.amount)-Math.abs(a.amount)).slice(0,8)
        .map((c,i)=>({ name:c.category||'Other', value:Math.abs(c.amount), itemStyle:{color:P[i%P.length]} })),
    }],
  }), [categories])

  /* Chart: Margin — 8 mini gauges in 4×2 grid */
  const marginBarOpt = useMemo(() => {
    const top8 = [...margins].sort((a,b)=>b.margin_pct-a.margin_pct).slice(0,8)
    const cols = 4
    const pos  = top8.map((_,i) => [
      `${12.5 + (i % cols) * 25}%`,
      `${22 + Math.floor(i / cols) * 56}%`
    ])
    return {
      backgroundColor:'transparent',
      tooltip:{ ...TT, trigger:'item', formatter:p=>`<b>${p.name}</b><br/>Margin <b>${p.value}%</b>` },
      series: top8.map((m,i)=>({
        type:'gauge', name:m.division,
        center:pos[i], radius:'22%',
        startAngle:200, endAngle:-20, min:0, max:100,
        pointer:{show:false},
        progress:{show:true,width:6,roundCap:true,
          itemStyle:{color:m.margin_pct>=40?'#059669':m.margin_pct>=20?'#d97706':'#dc2626'}},
        axisLine:{lineStyle:{width:6,color:[[1,'#f1f5f9']]}},
        axisTick:{show:false}, splitLine:{show:false}, axisLabel:{show:false},
        detail:{valueAnimation:true,fontSize:11,fontWeight:'bold',color:'#1e293b',
          formatter:v=>v.toFixed(0)+'%',offsetCenter:[0,'5%']},
        title:{fontSize:8,color:'#94a3b8',offsetCenter:[0,'42%'],overflow:'truncate',width:65},
        data:[{value:+(m.margin_pct.toFixed(1)),name:m.division.slice(0,11)}],
      })),
    }
  }, [margins])

  /* Chart: Top 10 items */
  const topBarOpt = useMemo(() => {
    const rev = [...topItems].reverse()
    return {
      backgroundColor:'transparent',
      tooltip:{ ...TT, trigger:'axis', formatter:p=>`<b>${p[0].name}</b><br/>${topBy==='amount'?'₹'+Number(p[0].value).toLocaleString('en-IN'):p[0].value+' units'}` },
      grid:{ top:4, right:64, bottom:4, left:4, containLabel:true },
      xAxis:{ type:'value', ...NO, axisLabel:{color:'#cbd5e1',fontSize:8,formatter:topBy==='amount'?v=>'₹'+(v/1000).toFixed(0)+'k':v=>v}, splitLine:SL },
      yAxis:{ type:'category', data:rev.map(t=>t['Item Details']?.slice(0,20)+(t['Item Details']?.length>20?'…':'')||''), ...NO, axisLabel:{color:'#475569',fontSize:9} },
      series:[{ type:'bar', barMaxWidth:12,
        data:rev.map((t,i)=>({ value:topBy==='amount'?t['AMOUNT']:t['QTY'], itemStyle:{borderRadius:[0,5,5,0],
          color:{type:'linear',x:0,y:0,x2:1,y2:0,colorStops:[{offset:0,color:PL[i%PL.length]},{offset:1,color:P[i%P.length]}]}} })),
        label:{show:true,position:'right',color:'#64748b',fontSize:9,formatter:p=>topBy==='amount'?'₹'+(p.value/1000).toFixed(1)+'k':p.value},
      }],
    }
  }, [topItems, topBy])

  /* Chart: Gauge */
  const gaugeOpt = useMemo(() => {
    const pct = summary ? +((summary.negative_stock_items/(summary.total_skus||1))*100).toFixed(1) : 0
    const col = pct>10?'#dc2626':pct>5?'#d97706':'#059669'
    return {
      backgroundColor:'transparent',
      series:[{ type:'gauge', startAngle:210, endAngle:-30, min:0, max:100,
        radius:'90%', center:['50%','62%'],
        pointer:{show:false},
        progress:{show:true,width:14,roundCap:true,itemStyle:{color:col}},
        axisLine:{lineStyle:{width:14,color:[[1,'#f1f5f9']]}},
        axisTick:{show:false}, splitLine:{show:false}, axisLabel:{show:false},
        detail:{valueAnimation:true,fontSize:20,fontWeight:'bold',color:'#1e293b',formatter:v=>v+'%',offsetCenter:[0,'5%']},
        title:{offsetCenter:[0,'25%'],fontSize:9,color:'#94a3b8'},
        data:[{value:pct,name:'Neg. Stock'}],
      }],
    }
  }, [summary])

  /* Chart: Category value — smooth area line (top 10 cats) */
  const stackedOpt = useMemo(() => {
    const sorted = [...categories].sort((a,b)=>Math.abs(b.amount)-Math.abs(a.amount)).slice(0,10)
    return {
      backgroundColor:'transparent',
      tooltip:{ ...TT, trigger:'axis', formatter:p=>`<b>${p[0].name}</b><br/>₹${Number(p[0].value).toLocaleString('en-IN')}` },
      grid:{ top:10, right:12, bottom:44, left:8, containLabel:true },
      xAxis:{ type:'category', data:sorted.map(c=>c.category||'Other'), axisLine:{lineStyle:{color:'#e2e8f0'}}, axisTick:{show:false},
        axisLabel:{color:'#94a3b8',fontSize:9,rotate:35,interval:0,overflow:'truncate',width:70} },
      yAxis:{ type:'value', ...NO, axisLabel:{color:'#94a3b8',fontSize:9,formatter:v=>v>=1e6?(v/1e6).toFixed(1)+'M':(v/1000).toFixed(0)+'k'}, splitLine:SL },
      series:[{ type:'line', smooth:true, data:sorted.map(c=>Math.abs(c.amount)),
        lineStyle:{color:'#0891b2',width:2.5}, itemStyle:{color:'#0891b2'}, symbol:'circle', symbolSize:5,
        areaStyle:{color:{type:'linear',x:0,y:0,x2:0,y2:1,colorStops:[{offset:0,color:'#0891b225'},{offset:1,color:'#0891b200'}]}},
        label:{show:true,position:'top',color:'#64748b',fontSize:8,
          formatter:p=>p.value>=1e6?(p.value/1e6).toFixed(1)+'M':p.value>=1e5?(p.value/1e5).toFixed(1)+'L':(p.value/1000).toFixed(0)+'k'},
      }],
    }
  }, [categories])

  if (loading) return <Spinner />

  const now = new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
  const negPct = summary ? ((summary.negative_stock_items/(summary.total_skus||1))*100).toFixed(1) : 0
  const avgMargin = margins.length ? (margins.reduce((s,m)=>s+m.margin_pct,0)/margins.length).toFixed(1) : '—'
  const topDiv = divisions.length ? divisions.reduce((a,b)=>a.amount>b.amount?a:b,divisions[0]) : null
  const topCat = categories.length ? categories.reduce((a,b)=>Math.abs(a.amount)>Math.abs(b.amount)?a:b,categories[0]) : null

  const KPIS = [
    { label:'Total SKUs',  value:fmt(summary?.total_skus),           icon:Package,       color:'#7c3aed', bg:'linear-gradient(135deg,#ede9fe,#ddd6fe)', sub:summary?.total_skus+' products', trend:'+2.4%' },
    { label:'Total QTY',   value:fmt(summary?.total_qty),            icon:Layers,        color:'#0891b2', bg:'linear-gradient(135deg,#e0f2fe,#bae6fd)', sub:'units in stock',                trend:'+5.1%' },
    { label:'Stock Value', value:fmtK(summary?.total_amount),        icon:DollarSign,    color:'#059669', bg:'linear-gradient(135deg,#d1fae5,#a7f3d0)', sub:fmtCur(summary?.total_amount),  trend:'+1.8%' },
    { label:'Avg MRP',     value:fmtCur(summary?.avg_mrp),           icon:TrendingUp,    color:'#d97706', bg:'linear-gradient(135deg,#fef3c7,#fde68a)', sub:'per item',                      trend:'stable' },
    { label:'Avg Margin',  value:avgMargin+'%',                      icon:BarChart2,     color:'#4f46e5', bg:'linear-gradient(135deg,#e0e7ff,#c7d2fe)', sub:'across divisions',              trend:'+0.3%' },
    { label:'Neg. Stock',  value:fmt(summary?.negative_stock_items), icon:AlertTriangle, color:'#dc2626', bg:'linear-gradient(135deg,#fee2e2,#fecaca)', sub:negPct+'% of SKUs',              trend:'-0.2%' },
  ]

  const g = (cols) => ({ display:'grid', gridTemplateColumns:cols, gap:12 })

  return (
    <div style={{display:'flex',flexDirection:'column',gap:12}}>

      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:16,fontWeight:800,color:'#1e293b',letterSpacing:'-0.02em'}}>Stock Overview</div>
          <div style={{fontSize:11,color:'#94a3b8',marginTop:1}}>Royal Bazaar, Khanyar · {now}</div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:16,fontSize:11,color:'#64748b'}}>
          <span>Top Division: <b style={{color:'#7c3aed'}}>{topDiv?.division||'—'}</b></span>
          <span>Top Category: <b style={{color:'#0891b2'}}>{topCat?.category||'—'}</b></span>
          <span>Divisions: <b style={{color:'#059669'}}>{divisions.length}</b></span>
          <span>Categories: <b style={{color:'#d97706'}}>{categories.length}</b></span>
          <button onClick={handleExportPDF} disabled={exporting}
            style={{display:'flex',alignItems:'center',gap:6,padding:'6px 14px',borderRadius:8,border:'none',cursor:'pointer',
              background:exporting?'#f1f5f9':'linear-gradient(135deg,#7c3aed,#4f46e5)',
              color:exporting?'#94a3b8':'#fff',fontSize:11,fontWeight:700,
              boxShadow:exporting?'none':'0 2px 8px rgba(124,58,237,0.3)',transition:'all 0.2s'}}>
            {exporting
              ? <><div style={{width:10,height:10,borderRadius:'50%',border:'2px solid #cbd5e1',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite'}} /> Generating PDF…</>
              : <><Download size={12} /> Export PDF</>}
          </button>
        </div>
      </div>

      {/* ROW 1 — 6 KPI cards */}
      <div style={g('repeat(6,1fr)')}>
        {KPIS.map(({label,value,icon:Icon,color,bg,sub,trend}) => (
          <Card key={label} style={{padding:'12px 14px',background:'#fff',position:'relative',overflow:'hidden'}}>
            {/* accent blob */}
            <div style={{position:'absolute',top:-18,right:-18,width:64,height:64,borderRadius:'50%',background:bg,opacity:0.6}} />
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8,position:'relative'}}>
              <div style={{fontSize:9,fontWeight:800,color:'#94a3b8',textTransform:'uppercase',letterSpacing:'0.07em'}}>{label}</div>
              <div style={{width:26,height:26,borderRadius:7,background:bg,display:'flex',alignItems:'center',justifyContent:'center'}}>
                <Icon size={12} style={{color}} />
              </div>
            </div>
            <div style={{fontSize:18,fontWeight:800,color:'#0f172a',letterSpacing:'-0.02em',lineHeight:1,position:'relative'}}>{value}</div>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginTop:6}}>
              <div style={{fontSize:9,color:'#94a3b8'}}>{sub}</div>
              <div style={{fontSize:9,fontWeight:700,color:trend.startsWith('-')?'#dc2626':trend==='stable'?'#64748b':'#059669',
                background:trend.startsWith('-')?'#fee2e2':trend==='stable'?'#f8fafc':'#d1fae5',
                padding:'1px 5px',borderRadius:4}}>{trend}</div>
            </div>
            <div style={{marginTop:8,height:2,borderRadius:99,background:'#f1f5f9',overflow:'hidden'}}>
              <div style={{height:'100%',borderRadius:99,width:'70%',background:`linear-gradient(90deg,${color}40,${color})`}} />
            </div>
          </Card>
        ))}
      </div>

      {/* ROW 2 — MRP trend (wide) + Donut + Gauge */}
      <div style={g('1fr 320px 190px')}>
        <Card>
          <Title action="area line · per division">MRP vs Cost Price Trend</Title>
          <ReactECharts option={mrpAreaOpt} style={{height:165}} />
        </Card>
        <Card>
          <Title>Stock by Category</Title>
          <ReactECharts option={donutOpt} style={{height:165}} />
        </Card>
        <Card style={{display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
          <Title>Negative Stock %</Title>
          <ReactECharts option={gaugeOpt} style={{height:140,width:'100%'}} />
          <div style={{fontSize:10,color:'#94a3b8',marginTop:-6,textAlign:'center'}}>
            {summary?.negative_stock_items} / {summary?.total_skus} SKUs
          </div>
        </Card>
      </div>

      {/* ROW 3 — Division line + Category line */}
      <div style={g('1fr 1fr')}>
        <Card>
          <Title action="line · ₹ amount & item count">Stock by Division</Title>
          <ReactECharts option={divBarOpt} style={{height:210}} />
        </Card>
        <Card>
          <Title action="top 10 categories by value">Category Value Trend</Title>
          <ReactECharts option={stackedOpt} style={{height:210}} />
        </Card>
      </div>

      {/* ROW 4 — Multi-gauge margins + Top items */}
      <div style={g('1fr 1fr')}>
        <Card>
          <Title action="top 8 divisions · green ≥40% · amber ≥20%">Division Margin Gauges</Title>
          <ReactECharts option={marginBarOpt} style={{height:230}} />
        </Card>
        <Card>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
            <div style={{fontSize:10,fontWeight:800,color:'#64748b',textTransform:'uppercase',letterSpacing:'0.08em'}}>Top 10 Items</div>
            <div style={{display:'flex',gap:4}}>
              {['amount','qty'].map(v=>(
                <button key={v} onClick={()=>setTopBy(v)} style={{
                  fontSize:9,padding:'3px 10px',borderRadius:6,border:'none',cursor:'pointer',fontWeight:700,
                  background:topBy===v?'#7c3aed':'#f1f5f9',
                  color:topBy===v?'#fff':'#64748b',
                  transition:'all 0.15s',
                }}>{v==='amount'?'₹ Amt':'QTY'}</button>
              ))}
            </div>
          </div>
          <ReactECharts option={topBarOpt} style={{height:184}} />
        </Card>
      </div>

      {/* ROW 5 — Summary stats strip */}
      <Card style={{padding:'10px 16px'}}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:8}}>
          {[
            { label:'Divisions', value:divisions.length, color:'#7c3aed' },
            { label:'Categories', value:categories.length, color:'#0891b2' },
            { label:'Avg Margin', value:avgMargin+'%', color:'#059669' },
            { label:'Neg. Items', value:summary?.negative_stock_items||0, color:'#dc2626' },
            { label:'Top Division', value:topDiv?.division?.slice(0,12)||'—', color:'#d97706' },
            { label:'Total Value', value:fmtK(summary?.total_amount), color:'#4f46e5' },
          ].map(({label,value,color})=>(
            <div key={label} style={{textAlign:'center',padding:'6px 0',borderRight:'1px solid #f1f5f9'}}>
              <div style={{fontSize:15,fontWeight:800,color}}>{value}</div>
              <div style={{fontSize:9,color:'#94a3b8',marginTop:2,textTransform:'uppercase',letterSpacing:'0.06em'}}>{label}</div>
            </div>
          ))}
        </div>
      </Card>

    </div>
  )
}
