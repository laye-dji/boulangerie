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
  suivi?: boolean;
  latitude?: number | null;
  longitude?: number | null;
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

export const productionApi = {
  list: (date?: string) => api.get('/productions', { params: { date } }),
  create: (data: { recette_id: number; quantite: number; date_production: string }) =>
    api.post('/productions', data),
  remove: (id: number) => api.delete(`/productions/${id}`),
};

export const suiviApi = {
  boutiques: () => api.get('/suivi/boutiques'),
  detail: (id: number, date?: string) =>
    api.get(`/suivi/boutiques/${id}`, { params: { date } }),
};

export const employeeApi = {
  list: () => api.get('/employees'),
  create: (data: { email: string; password: string; nom: string }) =>
    api.post('/employees', data),
  remove: (id: number) => api.delete(`/employees/${id}`),
};


export const produitApi = {
  list: () => api.get('/produits'),
  create: (data: any) => api.post('/produits', data),
  update: (id: number, data: any) => api.put(`/produits/${id}`, data),
  remove: (id: number) => api.delete(`/produits/${id}`),
};

export const chargeApi = {
  list: () => api.get('/charges'),
  create: (data: any) => api.post('/charges', data),
  update: (id: number, data: any) => api.put(`/charges/${id}`, data),
  remove: (id: number) => api.delete(`/charges/${id}`),
};

export const planApi = {
  list: (date: string) => api.get('/plan', { params: { date } }),
  save: (data: { date_production: string; items: any[] }) => api.post('/plan', data),
};
export const invenduApi = {
  list: (date?: string) => api.get('/invendus', { params: { date } }),
  save: (data: { produit_id: number; quantite: number; date_invendu: string }) =>
    api.post('/invendus', data),
};

export const bilanApi = {
  list: (date?: string) => api.get('/bilans', { params: { date } }),
  save: (data: {
    produit_id: number;
    date_bilan: string;
    quantite_produite: number;
    quantite_vendue: number;
    quantite_invendue: number;
    ca_jour?: number;
  }) => api.post('/bilans', data),
  saveBulk: (date_bilan: string, items: any[]) =>
    api.post('/bilans/bulk', { date_bilan, items }),
};

export default api;