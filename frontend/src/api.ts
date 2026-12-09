import axios from 'axios';

const api = axios.create({ baseURL: 'http://localhost:5000/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export interface User {
  id: number; nom: string; email: string;
  role: 'super_admin' | 'admin' | 'employe';
  tenantId: number | null;
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<{ token: string; user: User }>('/auth/login', { email, password }),
  register: (data: {
    email: string;
    password: string;
    nom: string;
    boulangerie_nom: string;
    boulangerie_adresse?: string;
  }) => api.post<{ token: string; user: User }>('/auth/register', data),
  forgotPassword: (email: string) =>
    api.post<{ message: string }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) =>
    api.post<{ message: string }>('/auth/reset-password', { token, password }),
};

export const stockApi = {
  list: () => api.get('/stocks'),
  create: (data: any) => api.post('/stocks', data),
  update: (id: number, data: any) => api.put(`/stocks/${id}`, data),
  remove: (id: number) => api.delete(`/stocks/${id}`),
};

export const recetteApi = {
  list: () => api.get('/recettes'),
  detail: (id: number) => api.get(`/recettes/${id}`),
  create: (data: any) => api.post('/recettes', data),
};

export const venteApi = {
  list: (date?: string) => api.get('/ventes', { params: { date } }),
  create: (data: any) => api.post('/ventes', data),
};

export const dashboardApi = {
  boutique: () => api.get('/dashboard/boutique'),
  global: () => api.get('/dashboard/global'),
};

export const tenantApi = {
  list: () => api.get('/tenants'),
  create: (data: any) => api.post('/tenants', data),
  update: (id: number, data: any) => api.put(`/tenants/${id}`, data),
  remove: (id: number) => api.delete(`/tenants/${id}`),
};

export const userApi = {
  list: () => api.get('/users'),
  create: (data: any) => api.post('/users', data),
  update: (id: number, data: any) => api.put(`/users/${id}`, data),
  resetPassword: (id: number, password: string) =>
    api.put(`/users/${id}/password`, { password }),
  remove: (id: number) => api.delete(`/users/${id}`),
};

export default api;