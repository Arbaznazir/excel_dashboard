import { NavLink } from 'react-router-dom'
import { BarChart3, Table2, TrendingUp, Upload } from 'lucide-react'

const links = [
  { to: '/', label: 'Dashboard', icon: BarChart3 },
  { to: '/table', label: 'Data Table', icon: Table2 },
  { to: '/analytics', label: 'Analytics', icon: TrendingUp },
]

export default function Navbar({ onUploadClick }) {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-14 flex items-center px-6 gap-2 border-b border-white/[0.06] bg-slate-950/80 backdrop-blur-xl">
      <div className="flex items-center gap-2 mr-6">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
          <BarChart3 size={14} className="text-white" />
        </div>
        <span className="font-bold text-sm bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent tracking-tight">StockDash</span>
      </div>
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-all duration-150 ${
              isActive
                ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30 shadow-sm shadow-violet-500/10'
                : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.05]'
            }`
          }
        >
          <Icon size={13} />
          {label}
        </NavLink>
      ))}
      <div className="ml-auto">
        <button
          onClick={onUploadClick}
          className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white transition-all duration-150 shadow-lg shadow-emerald-500/20"
        >
          <Upload size={13} />
          Upload Excel
        </button>
      </div>
    </nav>
  )
}
