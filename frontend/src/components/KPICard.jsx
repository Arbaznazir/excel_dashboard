export default function KPICard({ title, value, sub, icon: Icon, color = 'violet' }) {
  const styles = {
    violet: { border: '#7c3aed40', glow: '#7c3aed18', accent: '#a78bfa', iconBg: '#7c3aed22' },
    emerald: { border: '#05966940', glow: '#05966918', accent: '#34d399', iconBg: '#05966922' },
    amber:   { border: '#d9770640', glow: '#d9770618', accent: '#fbbf24', iconBg: '#d9770622' },
    rose:    { border: '#e1193540', glow: '#e1193518', accent: '#f87171', iconBg: '#e1193522' },
    sky:     { border: '#0284c740', glow: '#0284c718', accent: '#38bdf8', iconBg: '#0284c722' },
  }
  const s = styles[color] || styles.violet
  return (
    <div
      style={{ border: `1px solid ${s.border}`, boxShadow: `0 4px 24px 0 ${s.glow}` }}
      className="relative rounded-2xl bg-slate-900/70 backdrop-blur-sm p-4 flex flex-col gap-2 overflow-hidden group hover:scale-[1.015] transition-transform duration-200"
    >
      <div
        style={{ background: `radial-gradient(ellipse at top left, ${s.glow} 0%, transparent 70%)` }}
        className="absolute inset-0 pointer-events-none"
      />
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-slate-500 text-[10px] font-semibold uppercase tracking-widest leading-tight">{title}</span>
        {Icon && (
          <div className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: s.iconBg }}>
            <Icon size={13} style={{ color: s.accent }} />
          </div>
        )}
      </div>
      <div className="relative font-bold text-white leading-none tracking-tight truncate" style={{ fontSize: 'clamp(1.1rem, 2.5vw, 1.5rem)' }}>{value}</div>
      {sub && <div className="relative text-[10px] text-slate-600 leading-tight">{sub}</div>}
      <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: `linear-gradient(to right, transparent, ${s.accent}40, transparent)` }} />
    </div>
  )
}
