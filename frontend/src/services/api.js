// frontend/src/services/api.js
// ─────────────────────────────────────────────────────────────────────────────
// Instance Axios centralisée + fonctions nommées pour chaque endpoint
// ─────────────────────────────────────────────────────────────────────────────

import axios from 'axios';

const TOKEN_KEY = 'gestion_heures_token';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/+$/, '');

// =============================================================================
// INSTANCE AXIOS
// =============================================================================
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// ── Intercepteur REQUEST : injecte le JWT ─────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Intercepteur RESPONSE : gère les 401 ─────────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      // Redirection vers /login sans dépendance à React Router
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// =============================================================================
// AUTH
// =============================================================================
export const auth = {
  login:          (credentials)    => api.post('/auth/login', credentials),
  getMe:          ()               => api.get('/auth/me'),
  changePassword: (data)           => api.put('/auth/change-password', data),
};

// =============================================================================
// ENSEIGNANTS
// =============================================================================
export const enseignants = {
  getAll:          (params)        => api.get('/enseignants', { params }),
  getById:         (id)            => api.get(`/enseignants/${id}`),
  create:          (data)          => api.post('/enseignants', data),
  update:          (id, data)      => api.put(`/enseignants/${id}`, data),
  delete:          (id)            => api.delete(`/enseignants/${id}`),
  getHeuresResume: (id, params)    => api.get(`/enseignants/${id}/heures-resume`, { params }),
};

// =============================================================================
// MATIÈRES
// =============================================================================
export const matieres = {
  getAll:            (params)           => api.get('/matieres', { params }),
  getById:           (id)               => api.get(`/matieres/${id}`),
  create:            (data)             => api.post('/matieres', data),
  update:            (id, data)         => api.put(`/matieres/${id}`, data),
  delete:            (id)               => api.delete(`/matieres/${id}`),
  assignerEnseignant:(id, data)         => api.post(`/matieres/${id}/enseignants`, data),
  retirerEnseignant: (id, enseignantId) => api.delete(`/matieres/${id}/enseignants/${enseignantId}`),
};

// =============================================================================
// DÉPARTEMENTS
// =============================================================================
export const departements = {
  getAll:  (params)      => api.get('/departements', { params }),
  getById: (id)          => api.get(`/departements/${id}`),
  create:  (data)        => api.post('/departements', data),
  update:  (id, data)    => api.put(`/departements/${id}`, data),
  delete:  (id)          => api.delete(`/departements/${id}`),
};

// =============================================================================
// ANNÉES ACADÉMIQUES
// =============================================================================
export const annees = {
  getAll:    (params)    => api.get('/annees', { params }),
  getActive: ()          => api.get('/annees/active'),
  getById:   (id)        => api.get(`/annees/${id}`),
  create:    (data)      => api.post('/annees', data),
  setActive: (id)        => api.patch(`/annees/${id}/set-active`),
};

// =============================================================================
// PARAMÈTRES ÉQUIVALENCE
// =============================================================================
export const parametres = {
  getByAnnee: (anneeId)        => api.get(`/annees/${anneeId}/parametres`),
  upsert:     (anneeId, data)  => api.put(`/annees/${anneeId}/parametres`, data),
};

// =============================================================================
// HEURES EFFECTUÉES
// =============================================================================
export const heures = {
  getAll:               (params)      => api.get('/heures', { params }),
  getById:              (id)          => api.get(`/heures/${id}`),
  create:               (data)        => api.post('/heures', data),
  update:               (id, data)    => api.put(`/heures/${id}`, data),
  delete:               (id, data)    => api.delete(`/heures/${id}`, { data }),
  getStatsByEnseignant: (params)      => api.get('/heures/stats/enseignants', { params }),
  getStatsByDepartement:(params)      => api.get('/heures/stats/departements', { params }),
  getStatsByMois:       (params)      => api.get('/heures/stats/mois', { params }),
};

// =============================================================================
// VALIDATIONS DES HEURES (RH / ADMIN)
// =============================================================================
export const validations = {
  getEnAttente: (params)      => api.get('/validations', { params }),
  validerOuRejeter: (id, data) => api.put(`/validations/${id}`, data),
  getSynthese: (params)       => api.get('/validations/stats/synthese', { params }),
};

// =============================================================================
// STATISTIQUES / DASHBOARD
// =============================================================================
export const stats = {
  getDashboard:    (params)  => api.get('/stats/dashboard', { params }),
  getEtatPaiement: (params)  => api.get('/stats/etat-paiement', { params }),
};

// =============================================================================
// UTILISATEURS
// =============================================================================
export const utilisateurs = {
  getAll:        (params)    => api.get('/utilisateurs', { params }),
  getById:       (id)        => api.get(`/utilisateurs/${id}`),
  create:        (data)      => api.post('/utilisateurs', data),
  update:        (id, data)  => api.put(`/utilisateurs/${id}`, data),
  delete:        (id)        => api.delete(`/utilisateurs/${id}`),
  resetPassword: (id)        => api.post(`/utilisateurs/${id}/reset-password`),
  getLogs:       (params)    => api.get('/utilisateurs/logs', { params }),
};

// =============================================================================
// NOTIFICATIONS
// =============================================================================
export const notifications = {
  getAll: (params) => api.get('/notifications', { params }),
};

// =============================================================================
// EXPORTS — déclenchent un téléchargement de fichier
// =============================================================================

/**
 * Helper générique : déclenche le téléchargement d'un blob depuis l'API
 * @param {string} url           URL de l'endpoint export
 * @param {string} nomFichier    Nom suggéré du fichier téléchargé
 * @param {string} mimeType      Type MIME
 * @param {Object} params        Query params optionnels
 */
const telechargerFichier = async (url, nomFichier, mimeType, params = {}) => {
  const response = await api.get(url, {
    params,
    responseType: 'blob',
    timeout:      60000, // exports peuvent prendre plus de temps
  });

  const blob    = new Blob([response.data], { type: mimeType });
  const href    = URL.createObjectURL(blob);
  const link    = document.createElement('a');
  link.href     = href;
  link.download = nomFichier;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(href);
};

export const exports_ = {
  /**
   * Fiche individuelle PDF pour un enseignant
   * @param {number} enseignantId
   * @param {Object} params        { annee?: number }
   */
  fichePDF: (enseignantId, params = {}) =>
    telechargerFichier(
      `/exports/fiche/${enseignantId}`,
      `fiche_enseignant_${enseignantId}.pdf`,
      'application/pdf',
      params
    ),

  /**
   * État global Excel (tous les enseignants)
   * @param {Object} params  { annee?: number, departement?: number }
   */
  etatExcel: (params = {}) =>
    telechargerFichier(
      '/exports/etat-global',
      `etat_paiement_${new Date().getFullYear()}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      params
    ),

  /**
   * État comptabilité PDF
   * @param {Object} params  { annee?: number, departement?: number }
   */
  comptabilitePDF: (params = {}) =>
    telechargerFichier(
      '/exports/comptabilite',
      `etat_comptabilite_${new Date().getFullYear()}.pdf`,
      'application/pdf',
      params
    ),
};

// Helper pour extraire le message d'erreur API de façon uniforme
export const getErrorMessage = (error) => {
  if (error?.code === 'ECONNABORTED') {
    return 'La requete a expire. Verifiez votre connexion et reessayez.';
  }
  if (error && !error.response) {
    return 'Impossible de contacter le serveur. Verifiez que le backend est demarre.';
  }
  return (
    error?.response?.data?.message ||
    error?.message ||
    'Une erreur inattendue est survenue.'
  );
};