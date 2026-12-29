import axios from 'axios';

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true
});

API.interceptors.request.use(config=>{
  if(!config.headers['X-FC-Account']){
    try{const id=JSON.parse(sessionStorage.getItem('fc_user'))?.id;if(id)config.headers['X-FC-Account']=id;}catch{}
  }
  return config;
});
API.interceptors.response.use(res=>res,err=>{
  if (err.response?.status===401 && !/\/auth\/(?:login|register|google|demo|shopper\/(?:login|register|recover))$/.test(err.config?.url||'')) {
    sessionStorage.removeItem('fc_user');
    window.dispatchEvent(new Event('fc-session-expired'));
  }
  if(err.response?.data?.code==='ACCOUNT_CHANGED')window.dispatchEvent(new Event('fc-session-changed'));
  return Promise.reject(err);
});

// Auth
export const authAPI = {
  demo: () => API.post('/auth/demo', {}),
  registerShopper: (password) => API.post('/auth/shopper/register', {password}),
  loginShopper: (handle,password) => API.post('/auth/shopper/login', {handle,password}),
  recoverShopper: (handle,recoveryCode,newPassword) => API.post('/auth/shopper/recover', {handle,recoveryCode,newPassword}),
  newRecoveryCode: (currentPassword) => API.post('/auth/shopper/recovery-code', {currentPassword}),
  startShopperGoogle: () => API.post('/auth/shopper/google/start', {}),
  logout:(account)=>API.post('/auth/logout',{},account?{headers:{'X-FC-Account':account}}:{}),
  register: (data) => API.post('/auth/register', data),
  requestAccountCode:(email,purpose)=>API.post('/auth/request-account-code',{email,purpose}),
  resetPassword:(email,accountCode,newPassword)=>API.post('/auth/reset-password',{email,accountCode,newPassword}),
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
  quote: (data,account) => API.post('/orders/quote', data,{headers:{'X-FC-Account':account}}),
  checkout: (data,account) => API.post('/orders/checkout', data,{headers:{'X-FC-Account':account}}),
  verifyPayment: (data,account) => API.post('/orders/verify', data,{headers:{'X-FC-Account':account}}),
  mine: (before,account) => API.get('/orders/mine',{params:{before},headers:{'X-FC-Account':account}}),
  get: (id) => API.get(`/orders/${id}`),
  cancel: (id, reason,account) => API.post(`/orders/${id}/cancel`, { reason },{headers:{'X-FC-Account':account}}),
};

export default API;
