import API from './api';

export const adminAPI = {
  stats: () => API.get('/admin/stats'),
  orders: (params) => API.get('/admin/orders', { params }),
  order: (id) => API.get(`/admin/orders/${id}`),
  updateOrder: (id, data) => API.patch(`/admin/orders/${id}`, data),
  products: (params) => API.get('/admin/products', { params }),
  product: (id) => API.get(`/admin/products/${id}`),
  createProduct: (data) => API.post('/admin/products', data),
  updateProduct: (id, data) => API.put(`/admin/products/${id}`, data),
  patchProduct: (id, data) => API.patch(`/admin/products/${id}`, data),
  deleteProduct: (id,expectedRevision) => API.delete(`/admin/products/${id}`,{params:{expectedRevision}}),
  upload: (formData) => API.post('/admin/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const errMsg = (e, fallback = 'Something went wrong') => e?.response?.data?.message || e?.message || fallback;
