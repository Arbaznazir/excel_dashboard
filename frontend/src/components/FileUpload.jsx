import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, X, CheckCircle, AlertCircle, Loader } from 'lucide-react'
import { uploadFile } from '../api/client'

export default function FileUpload({ onClose, onSuccess }) {
  const [status, setStatus] = useState('idle') // idle | uploading | success | error
  const [message, setMessage] = useState('')

  const onDrop = useCallback(async (accepted) => {
    if (!accepted.length) return
    setStatus('uploading')
    setMessage('')
    try {
      const res = await uploadFile(accepted[0])
      setStatus('success')
      setMessage(`Loaded ${res.rows.toLocaleString()} rows with ${res.columns.length} columns`)
      setTimeout(() => { onSuccess?.(); onClose?.() }, 1800)
    } catch (e) {
      setStatus('error')
      setMessage(e.response?.data?.detail || 'Upload failed')
    }
  }, [onClose, onSuccess])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/vnd.ms-excel': ['.xls'] },
    maxFiles: 1,
    disabled: status === 'uploading',
  })

  const dropBorder = isDragActive ? '#7c3aed' : status === 'error' ? '#dc2626' : status === 'success' ? '#059669' : '#e2e8f0'
  const dropBg     = isDragActive ? '#f5f3ff' : status === 'success' ? '#f0fdf4' : '#fafafa'

  return (
    <div style={{position:'fixed',inset:0,zIndex:50,display:'flex',alignItems:'center',justifyContent:'center',background:'rgba(15,23,42,0.45)',backdropFilter:'blur(4px)'}}>
      <div style={{background:'#fff',borderRadius:18,padding:28,width:440,boxShadow:'0 20px 60px rgba(0,0,0,0.18)',border:'1px solid #f1f5f9'}}>

        {/* Header */}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:20}}>
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            <div style={{width:34,height:34,borderRadius:9,background:'linear-gradient(135deg,#7c3aed,#4f46e5)',display:'flex',alignItems:'center',justifyContent:'center'}}>
              <Upload size={16} color="#fff" />
            </div>
            <div>
              <div style={{fontSize:14,fontWeight:800,color:'#1e293b'}}>Upload Excel File</div>
              <div style={{fontSize:10,color:'#94a3b8',marginTop:1}}>Header row is auto-detected</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:'none',border:'none',cursor:'pointer',color:'#94a3b8',padding:4,borderRadius:6,display:'flex'}}
            onMouseEnter={e=>e.currentTarget.style.color='#475569'} onMouseLeave={e=>e.currentTarget.style.color='#94a3b8'}>
            <X size={18} />
          </button>
        </div>

        {/* Drop zone */}
        <div {...getRootProps()} style={{border:`2px dashed ${dropBorder}`,borderRadius:12,padding:'32px 20px',textAlign:'center',cursor:'pointer',background:dropBg,transition:'all 0.15s'}}>
          <input {...getInputProps()} />
          <div style={{marginBottom:12}}>
            {status === 'uploading' ? (
              <div style={{width:36,height:36,borderRadius:'50%',border:'3px solid #ede9fe',borderTopColor:'#7c3aed',animation:'spin 0.7s linear infinite',margin:'0 auto'}} />
            ) : status === 'success' ? (
              <CheckCircle size={36} style={{color:'#059669',margin:'0 auto'}} />
            ) : status === 'error' ? (
              <AlertCircle size={36} style={{color:'#dc2626',margin:'0 auto'}} />
            ) : (
              <div style={{width:48,height:48,borderRadius:12,background:'#f5f3ff',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto'}}>
                <Upload size={22} style={{color:'#7c3aed'}} />
              </div>
            )}
          </div>
          <div style={{fontSize:13,fontWeight:600,color: status==='error'?'#dc2626': status==='success'?'#059669':'#334155',marginBottom:4}}>
            {isDragActive ? 'Drop it here!' :
             status === 'uploading' ? 'Processing your file…' :
             status === 'success' ? 'Upload successful!' :
             'Drop your .xlsx file here or click to browse'}
          </div>
          {message ? (
            <div style={{fontSize:11,color: status==='error'?'#dc2626':'#059669',marginTop:4}}>{message}</div>
          ) : status === 'idle' ? (
            <div style={{fontSize:11,color:'#94a3b8',marginTop:4}}>.xlsx and .xls supported · up to any size</div>
          ) : null}
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>

        {/* Footer hint */}
        {status === 'idle' && (
          <div style={{marginTop:14,padding:'10px 14px',background:'#f8fafc',borderRadius:9,border:'1px solid #f1f5f9',fontSize:11,color:'#64748b',display:'flex',alignItems:'center',gap:6}}>
            <span style={{fontSize:13}}>💡</span>
            Dashboard, table and analytics will refresh automatically after upload.
          </div>
        )}
      </div>
    </div>
  )
}
