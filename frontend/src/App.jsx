import { useState, useCallback } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { BarChart3, Table2, TrendingUp, Upload, LayoutDashboard, History as HistoryIcon } from 'lucide-react'
import FileUpload from './components/FileUpload'
import Dashboard from './pages/Dashboard'
import TablePage from './pages/TablePage'
import Analytics from './pages/Analytics'
import History from './pages/History'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/table', label: 'Data Table', icon: Table2 },
  { to: '/analytics', label: 'Analytics', icon: TrendingUp },
  { to: '/history', label: 'History', icon: HistoryIcon },
]

function TopBar({ onUpload }) {
  return (
    <header style={{
      position: 'fixed', top: 0, left: 0, right: 0, height: 52,
      background: '#fff', borderBottom: '1px solid #f1f5f9',
      display: 'flex', alignItems: 'center', padding: '0 20px',
      gap: 16, zIndex: 50, boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
    }}>
      {/* Logo mark */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginRight: 8 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <BarChart3 size={15} color="#fff" />
        </div>
        <span style={{ fontWeight: 700, fontSize: 14, color: '#1e293b', letterSpacing: '-0.02em' }}>StockDash</span>
      </div>

      {/* Nav links */}
      <nav style={{ display: 'flex', gap: 4 }}>
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}
            style={({ isActive }) => ({
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '5px 12px', borderRadius: 8,
              fontSize: 13, fontWeight: 500, textDecoration: 'none',
              transition: 'all 0.15s',
              background: isActive ? '#f5f3ff' : 'transparent',
              color: isActive ? '#7c3aed' : '#64748b',
              border: isActive ? '1px solid #ede9fe' : '1px solid transparent',
            })}>
            <Icon size={13} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Upload */}
      <button onClick={onUpload} style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '6px 14px', borderRadius: 8,
        background: 'linear-gradient(135deg,#7c3aed,#4f46e5)',
        color: '#fff', fontSize: 12, fontWeight: 600, border: 'none',
        cursor: 'pointer', boxShadow: '0 2px 8px rgba(124,58,237,0.25)',
        transition: 'opacity 0.15s',
      }}
        onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
        onMouseLeave={e => e.currentTarget.style.opacity = '1'}
      >
        <Upload size={13} />
        Upload Excel
      </button>
    </header>
  )
}

function AppLayout({ showUpload, setShowUpload, refreshKey, onUploadSuccess }) {
  return (
    <>
      <TopBar onUpload={() => setShowUpload(true)} />
      {showUpload && (
        <FileUpload
          onClose={() => setShowUpload(false)}
          onSuccess={onUploadSuccess}
        />
      )}
      <main style={{ marginTop: 52, minHeight: 'calc(100vh - 52px)', background: '#f8fafc', padding: 20 }} key={refreshKey}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/table" element={<TablePage />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </main>
    </>
  )
}

function App() {
  const [showUpload, setShowUpload] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const handleUploadSuccess = useCallback(() => {
    setRefreshKey(k => k + 1)
  }, [])

  return (
    <BrowserRouter>
      <AppLayout
        showUpload={showUpload}
        setShowUpload={setShowUpload}
        refreshKey={refreshKey}
        onUploadSuccess={handleUploadSuccess}
      />
    </BrowserRouter>
  )
}

export default App
