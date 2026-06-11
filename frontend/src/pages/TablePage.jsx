import { useEffect, useState, useCallback } from 'react'
import { Search, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react'
import { getItems, getFilters } from '../api/client'

const fmt = (v) => {
  if (v == null) return '—'
  if (typeof v === 'number') return v.toLocaleString('en-IN', { maximumFractionDigits: 2 })
  return v
}

function Select({ label, options, value, onChange }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="text-xs bg-white border border-slate-200 text-slate-700 rounded-lg px-3 py-1.5 focus:outline-none focus:border-violet-400 transition-colors cursor-pointer"
    >
      <option value="">{label}</option>
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  )
}

const COLUMNS = [
  { key: 'Item Details', label: 'Item', width: 'min-w-48 max-w-64' },
  { key: 'BARCODE', label: 'Barcode', width: 'min-w-36' },
  { key: 'QTY', label: 'QTY', width: 'min-w-16 text-right' },
  { key: 'MRP', label: 'MRP', width: 'min-w-20 text-right' },
  { key: 'COST PRICE', label: 'Cost', width: 'min-w-20 text-right' },
  { key: 'AMOUNT', label: 'Amount', width: 'min-w-24 text-right' },
  { key: 'DIVISION G', label: 'Division', width: 'min-w-28' },
  { key: 'Section', label: 'Section', width: 'min-w-28' },
  { key: 'Category', label: 'Category', width: 'min-w-28' },
  { key: 'MRP RANGE', label: 'MRP Range', width: 'min-w-24' },
  { key: 'Material Centre', label: 'MC', width: 'min-w-24' },
  { key: 'VENDOR', label: 'Vendor', width: 'min-w-28' },
  { key: 'Tax', label: 'Tax%', width: 'min-w-14 text-right' },
]

export default function TablePage() {
  const [data, setData] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({})
  const [search, setSearch] = useState('')
  const [division, setDivision] = useState('')
  const [section, setSection] = useState('')
  const [category, setCategory] = useState('')
  const [mrpRange, setMrpRange] = useState('')
  const [negOnly, setNegOnly] = useState(false)
  const [loading, setLoading] = useState(false)
  const PAGE_SIZE = 50

  useEffect(() => { getFilters().then(setFilters) }, [])

  const fetchData = useCallback(() => {
    setLoading(true)
    getItems({
      search: search || undefined,
      division: division || undefined,
      section: section || undefined,
      category: category || undefined,
      mrp_range: mrpRange || undefined,
      negative_only: negOnly || undefined,
      page,
      page_size: PAGE_SIZE,
    }).then(res => {
      setData(res.data)
      setTotal(res.total)
      setLoading(false)
    })
  }, [search, division, section, category, mrpRange, negOnly, page])

  useEffect(() => { fetchData() }, [fetchData])

  const totalPages = Math.ceil(total / PAGE_SIZE)

  const handleFilter = (setter) => (val) => { setter(val); setPage(1) }
  const handleSearch = (e) => { setSearch(e.target.value); setPage(1) }

  const selStyle = {
    fontSize:11, background:'#fff', border:'1px solid #e2e8f0', color:'#475569',
    borderRadius:8, padding:'5px 10px', cursor:'pointer', outline:'none',
  }
  const RIGHT = ['QTY','MRP','COST PRICE','AMOUNT','Tax']

  return (
    <div style={{display:'flex',flexDirection:'column',gap:12}}>

      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <div style={{fontSize:16,fontWeight:800,color:'#1e293b',letterSpacing:'-0.02em'}}>Data Table</div>
          <div style={{fontSize:11,color:'#94a3b8',marginTop:1}}>{total.toLocaleString()} total records</div>
        </div>
        {negOnly && (
          <div style={{fontSize:11,fontWeight:700,color:'#dc2626',background:'#fee2e2',padding:'4px 12px',borderRadius:99}}>
            ⚠ Negative stock filter active
          </div>
        )}
      </div>

      {/* Filter bar */}
      <div style={{background:'#fff',borderRadius:14,border:'1px solid #f1f5f9',boxShadow:'0 2px 8px rgba(0,0,0,0.06)',padding:'10px 14px',display:'flex',flexWrap:'wrap',gap:8,alignItems:'center'}}>
        <div style={{position:'relative',flex:'1',minWidth:200}}>
          <Search size={13} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'#94a3b8'}} />
          <input type="text" placeholder="Search item name or barcode…" value={search} onChange={handleSearch}
            style={{width:'100%',fontSize:11,background:'#f8fafc',border:'1px solid #e2e8f0',color:'#334155',borderRadius:8,
              paddingLeft:32,paddingRight:10,paddingTop:6,paddingBottom:6,outline:'none',boxSizing:'border-box'}}
            onFocus={e=>e.target.style.borderColor='#7c3aed'}
            onBlur={e=>e.target.style.borderColor='#e2e8f0'}
          />
        </div>
        <select style={selStyle} value={division} onChange={e=>{setDivision(e.target.value);setPage(1)}}>
          <option value="">All Divisions</option>
          {(filters.division||[]).map(o=><option key={o} value={o}>{o}</option>)}
        </select>
        <select style={selStyle} value={section} onChange={e=>{setSection(e.target.value);setPage(1)}}>
          <option value="">All Sections</option>
          {(filters.section||[]).map(o=><option key={o} value={o}>{o}</option>)}
        </select>
        <select style={selStyle} value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}>
          <option value="">All Categories</option>
          {(filters.category||[]).map(o=><option key={o} value={o}>{o}</option>)}
        </select>
        <select style={selStyle} value={mrpRange} onChange={e=>{setMrpRange(e.target.value);setPage(1)}}>
          <option value="">All MRP Ranges</option>
          {(filters.mrp_range||[]).map(o=><option key={o} value={o}>{o}</option>)}
        </select>
        <label style={{display:'flex',alignItems:'center',gap:6,fontSize:11,color:'#64748b',cursor:'pointer',userSelect:'none',
          background:negOnly?'#fee2e2':'#f8fafc',border:`1px solid ${negOnly?'#fca5a5':'#e2e8f0'}`,
          borderRadius:8,padding:'5px 10px',transition:'all 0.15s'}}>
          <input type="checkbox" checked={negOnly} onChange={e=>{setNegOnly(e.target.checked);setPage(1)}} style={{accentColor:'#dc2626'}} />
          <AlertTriangle size={11} style={{color:'#dc2626'}} />
          <span style={{color:negOnly?'#dc2626':'#64748b',fontWeight:negOnly?700:400}}>Negative only</span>
        </label>
      </div>

      {/* Table card */}
      <div style={{background:'#fff',borderRadius:14,border:'1px solid #f1f5f9',boxShadow:'0 2px 8px rgba(0,0,0,0.06)',overflow:'hidden'}}>
        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
            <thead>
              <tr style={{background:'#f8fafc',borderBottom:'2px solid #f1f5f9'}}>
                {COLUMNS.map(c=>(
                  <th key={c.key} style={{
                    padding:'9px 12px', textAlign: RIGHT.includes(c.key)?'right':'left',
                    fontSize:9, fontWeight:800, color:'#94a3b8',
                    textTransform:'uppercase', letterSpacing:'0.07em', whiteSpace:'nowrap',
                  }}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={COLUMNS.length} style={{textAlign:'center',padding:'60px 0'}}>
                  <div style={{width:28,height:28,borderRadius:'50%',border:'3px solid #ede9fe',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite',margin:'0 auto'}} />
                  <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                </td></tr>
              ) : data.length === 0 ? (
                <tr><td colSpan={COLUMNS.length} style={{textAlign:'center',padding:'48px 0',color:'#94a3b8',fontSize:13}}>No results found</td></tr>
              ) : data.map((row,i)=>(
                <tr key={i}
                  style={{borderBottom:'1px solid #f8fafc', background: row['QTY']<0 ? '#fff5f5' : 'transparent'}}
                  onMouseEnter={e=>e.currentTarget.style.background=row['QTY']<0?'#fee2e2':'#f8fafc'}
                  onMouseLeave={e=>e.currentTarget.style.background=row['QTY']<0?'#fff5f5':'transparent'}>
                  {COLUMNS.map(c=>(
                    <td key={c.key}
                      title={c.key==='Item Details'?row[c.key]:undefined}
                      style={{
                        padding:'7px 12px', whiteSpace:'nowrap',
                        textAlign: RIGHT.includes(c.key)?'right':'left',
                        color: c.key==='Item Details' ? '#1e293b'
                          : c.key==='QTY' && row['QTY']<0 ? '#dc2626'
                          : c.key==='AMOUNT' ? '#334155'
                          : '#64748b',
                        fontWeight: c.key==='Item Details' ? 600
                          : c.key==='QTY' && row['QTY']<0 ? 700 : 400,
                        maxWidth: c.key==='Item Details' ? 240 : undefined,
                        overflow: c.key==='Item Details' ? 'hidden' : undefined,
                        textOverflow: c.key==='Item Details' ? 'ellipsis' : undefined,
                        fontFamily: c.key==='BARCODE' ? 'monospace' : undefined,
                        fontSize: c.key==='BARCODE' ? 10 : 11,
                      }}>
                      {fmt(row[c.key])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 16px',borderTop:'1px solid #f1f5f9',background:'#fafafa'}}>
          <div style={{fontSize:11,color:'#94a3b8'}}>
            Page <b style={{color:'#475569'}}>{page}</b> of <b style={{color:'#475569'}}>{totalPages}</b>
            <span style={{marginLeft:12,color:'#cbd5e1'}}>·</span>
            <span style={{marginLeft:12}}><b style={{color:'#475569'}}>{total.toLocaleString()}</b> rows</span>
          </div>
          <div style={{display:'flex',gap:4,alignItems:'center'}}>
            <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1}
              style={{padding:'5px 8px',borderRadius:7,border:'1px solid #e2e8f0',background:'#fff',cursor:page===1?'default':'pointer',opacity:page===1?0.4:1,display:'flex',alignItems:'center'}}>
              <ChevronLeft size={13} style={{color:'#475569'}} />
            </button>
            {Array.from({length:Math.min(7,totalPages)},(_,i)=>{
              const pg = Math.max(1,Math.min(page-3,totalPages-6))+i
              return (
                <button key={pg} onClick={()=>setPage(pg)}
                  style={{padding:'4px 10px',borderRadius:7,border:'1px solid',fontSize:11,fontWeight:600,cursor:'pointer',
                    borderColor:pg===page?'#7c3aed':'#e2e8f0',
                    background:pg===page?'#7c3aed':'#fff',
                    color:pg===page?'#fff':'#475569'}}>
                  {pg}
                </button>
              )
            })}
            <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages}
              style={{padding:'5px 8px',borderRadius:7,border:'1px solid #e2e8f0',background:'#fff',cursor:page===totalPages?'default':'pointer',opacity:page===totalPages?0.4:1,display:'flex',alignItems:'center'}}>
              <ChevronRight size={13} style={{color:'#475569'}} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
