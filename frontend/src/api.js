import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true
});

API.interceptors.request.use(config => {
  const token = localStorage.getItem('fc_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  res => res,
  err => {
    // Only clear a session that was actually sent; a failed login attempt is not an expired session.
    if (err.response?.status === 401 && err.config?.headers?.Authorization) {
      localStorage.removeItem('fc_token');
      localStorage.removeItem('fc_user');
      window.dispatchEvent(new Event('fc-session-expired'));
    }
    return Promise.reject(err);
  }
);

// Auth
export const authAPI = {
  demo: () => API.post('/auth/demo', {}),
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
  getOne: (id) => API.get(`/products/${id}`),
  addReview: (id, data) => API.post(`/products/${id}/reviews`, data),
};

// Orders
export const orderAPI = {
  quote: (data) => API.post('/orders/quote', data),
  checkout: (data) => API.post('/orders/checkout', data),
  verifyPayment: (data) => API.post('/orders/verify', data),
  mine: () => API.get('/orders/mine'),
  get: (id) => API.get(`/orders/${id}`),
  cancel: (id, reason) => API.post(`/orders/${id}/cancel`, { reason }),
};

export default API;
