import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true
});

API.interceptors.response.use(res=>res,err=>{
  if (err.response?.status===401 && !/\/auth\/(?:login|register|google|demo)$/.test(err.config?.url||'')) {
    sessionStorage.removeItem('fc_user');
    window.dispatchEvent(new Event('fc-session-expired'));
  }
  return Promise.reject(err);
});

// Auth
export const authAPI = {
  demo: () => API.post('/auth/demo', {}),
  logout:()=>API.post('/auth/logout',{}),
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  google: (credential) => API.post('/auth/google', { credential }),
  getProfile: () => API.get('/auth/profile'),
  updateProfile: (data) => API.put('/auth/profile', data),
  changePassword: (data) => API.put('/auth/password', data)
};

// Products
export const productsAPI = {
  getAll: (params, config) => API.get('/products', { ...config, params }),
  getOne: (id,config) => API.get(`/products/${id}`,config),
  addReview: (id, data) => API.post(`/products/${id}/reviews`, data),
};

// Orders
export const orderAPI = {
  quote: (data) => API.post('/orders/quote', data),
  checkout: (data) => API.post('/orders/checkout', data),
  verifyPayment: (data) => API.post('/orders/verify', data),
  mine: (before) => API.get('/orders/mine',{params:{before}}),
  get: (id) => API.get(`/orders/${id}`),
  cancel: (id, reason) => API.post(`/orders/${id}/cancel`, { reason }),
};

export default API;
