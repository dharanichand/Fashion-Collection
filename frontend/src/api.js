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
    if (err.response?.status === 401) {
      localStorage.removeItem('fc_token');
      localStorage.removeItem('fc_user');
    }
    return Promise.reject(err);
  }
);

// Auth
export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  google: (credential) => API.post('/auth/google', { credential }),
  getProfile: () => API.get('/auth/profile'),
  updateProfile: (data) => API.put('/auth/profile', data),
  toggleWishlist: (id) => API.post(`/auth/wishlist/${id}`)
};

// Products
export const productsAPI = {
  getAll: (params) => API.get('/products', { params }),
  getOne: (id) => API.get(`/products/${id}`),
  addReview: (id, data) => API.post(`/products/${id}/reviews`, data),
  seed: () => API.get('/products/seed/sample'),
  create: (data) => API.post('/products', data),
  update: (id, data) => API.put(`/products/${id}`, data),
  delete: (id) => API.delete(`/products/${id}`)
};

// Payment
export const paymentAPI = {
  createOrder: (data) => API.post('/payment/create-order', data),
  verifyPayment: (data) => API.post('/payment/verify', data),
  getMyOrders: () => API.get('/payment/my-orders'),
  getOrder: (id) => API.get(`/payment/order/${id}`)
};

export default API;