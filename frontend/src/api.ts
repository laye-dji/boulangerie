import axios from 'axios';

// Adresse du backend (VITE_API_URL en production), sans slash final
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const api = axios.create({ baseURL: `${API_URL}/api` });

// Logs actifs en développement uniquement, sans le corps des requêtes (mots de passe)
const DEBUG = import.meta.env.DEV;
if (DEBUG) console.log('🔌 [API] Backend :', API_URL);

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (DEBUG) console.log('➡️ [API]', config.method?.toUpperCase(), config.url, config.params ?? '');
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (DEBUG) console.log('✅ [API]', response.status, response.config.method?.toUpperCase(), response.config.url);
    return response;
  },
  (error) => {
    if (DEBUG) {
      const route = `${error.config?.method?.toUpperCase()} ${error.config?.url}`;
      if (error.response) {
        console.error('❌ [API]', error.response.status, route, error.response.data?.message ?? '');
      } else {
        console.error(`❌ [API] Aucune réponse de ${API_URL} pour ${route} (${error.code}) : backend arrêté, mauvais port ou CORS`);
      }
    }
    return Promise.reject(error);
  }
);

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
  // Liste des matières premières avec statut
  list: () => api.get('/stocks'),
  // Uniquement les matières en alerte ou rupture
  alertes: () => api.get('/stocks/alertes'),
  // Historique des déductions
  mouvements: (limit?: number) => api.get('/stocks/mouvements', { params: { limit } }),
  // CRUD
  create: (data: any) => api.post('/stocks', data),
  update: (id: number, data: any) => api.put(`/stocks/${id}`, data),
  remove: (id: number) => api.delete(`/stocks/${id}`),
  // Ajuster manuellement
  ajuster: (id: number, delta: number, note?: string) =>
    api.patch(`/stocks/${id}/ajuster`, { delta, note }),
};

export const recetteApi = {
  list: () => api.get('/recettes'),
  detail: (id: number) => api.get(`/recettes/${id}`),
  consommation: (id: number) => api.get(`/recettes/${id}/consommation`),
  create: (data: any) => api.post('/recettes', data),
  remove: (id: number) => api.delete(`/recettes/${id}`),  // ✅ nouveau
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

// export const productionApi = {
//   list: (date?: string) => api.get('/productions', { params: { date } }),
//   create: (data: { recette_id: number; quantite: number; date_production: string }) =>
//     api.post('/productions', data),
//   remove: (id: number) => api.delete(`/productions/${id}`),
// };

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

// export const bilanApi = {
//   list: (date?: string) => api.get('/bilans', { params: { date } }),
//   save: (data: {
//     produit_id: number;
//     date_bilan: string;
//     quantite_produite: number;
//     quantite_vendue: number;
//     quantite_invendue: number;
//     ca_jour?: number;
//   }) => api.post('/bilans', data),
//   saveBulk: (date_bilan: string, items: any[]) =>
//     api.post('/bilans/bulk', { date_bilan, items }),

// };

export const bilanApi = {
  list: (date?: string) => api.get('/bilans', { params: { date } }),
  save: (data: any) => api.post('/bilans', data),
  saveBulk: (date_bilan: string, items: any[]) =>
    api.post('/bilans/bulk', { date_bilan, items }),
  // ✅ Nouveaux
  previewStock: (items: any[]) =>
    api.post('/bilans/preview-stock', { items }),
  rendements: (days: number = 30) =>
    api.get('/bilans/rendements', { params: { days } }),

  envoyerEmail: (mode: 'jour' | 'semaine' | 'mois', date?: string, email?: string) =>
    api.post('/bilans/envoyer-email', { mode, date, email }),
};

export const demandeSuiviApi = {
  // User
  create: (action: 'activer' | 'desactiver', motif?: string) =>
    api.post('/demandes-suivi', { action, motif }),
  mesDemandes: () => api.get('/demandes-suivi/mes-demandes'),
  statut: () => api.get('/demandes-suivi/statut'),
  // Admin
  toutes: () => api.get('/demandes-suivi/admin/toutes'),
  traiter: (id: number, decision: 'approuvee' | 'refusee') =>
    api.post(`/demandes-suivi/admin/${id}/traiter`, { decision }),
  toggleTenant: (id: number, suivi: boolean) =>
    api.post(`/demandes-suivi/admin/tenant/${id}`, { suivi }),
};

export const positionApi = {
  get: () => api.get('/ma-position/me'),
  update: (data: { latitude: number | null; longitude: number | null; adresse?: string }) =>
    api.put('/ma-position/me', data),
};

export const logoApi = {
  upload: (file: File) => {
    const fd = new FormData();
    fd.append('logo', file);
    return api.post('/logo', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  remove: () => api.delete('/logo'),
};

export const productionApi = {
  list: (date?: string) => api.get('/productions', { params: { date } }),
  valider: (data: { items: Array<{ produit_id: number; quantite: number }>; date_production: string }) =>
    api.post('/productions/valider', data),
};

export default api;