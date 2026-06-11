import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getSummary = () => api.get('/summary').then(r => r.data)
export const getStockByDivision = () => api.get('/stock-by-division').then(r => r.data)
export const getStockByCategory = () => api.get('/stock-by-category').then(r => r.data)
export const getMrpVsCost = () => api.get('/mrp-vs-cost').then(r => r.data)
export const getTopItems = (by = 'amount', n = 20) => api.get(`/top-items?by=${by}&n=${n}`).then(r => r.data)
export const getFilters = () => api.get('/filters').then(r => r.data)
export const getItems = (params) => api.get('/items', { params }).then(r => r.data)
export const getMargins = () => api.get('/analytics/margins').then(r => r.data)
export const getTaxBreakdown = () => api.get('/analytics/tax-breakdown').then(r => r.data)
export const getNegativeStock = () => api.get('/analytics/negative-stock').then(r => r.data)
export const getVendorAnalysis = () => api.get('/analytics/vendor-analysis').then(r => r.data)
export const uploadFile = (file) => {
  const fd = new FormData()
  fd.append('file', file)
  return api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data)
}
export const getUploadHistory = () => api.get('/upload-history').then(r => r.data)
