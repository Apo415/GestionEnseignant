// frontend/src/context/AuthContext.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Contexte global d'authentification — Provider + hook useAuth
// ─────────────────────────────────────────────────────────────────────────────

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth as authApi, getErrorMessage } from '../services/api';

const TOKEN_KEY = 'gestion_heures_token';
const parseJwtPayload = (token) => {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payload = JSON.parse(atob(parts[1]));
    return payload;
  } catch {
    return null;
  }
};

// =============================================================================
// CRÉATION DU CONTEXTE
// =============================================================================
const AuthContext = createContext(null);

// =============================================================================
// PROVIDER
// =============================================================================
export const AuthProvider = ({ children }) => {
  const navigate = useNavigate();

  const [state, setState] = useState({
    user:            null,
    token:           null,
    isLoading:       true,   // true au montage — on vérifie le token en localStorage
    isAuthenticated: false,
    error:           null,
  });

  // ── Helpers ──────────────────────────────────────────────────────────────
  const setAuthenticated = (token, user) => {
    setState({
      user,
      token,
      isLoading:       false,
      isAuthenticated: true,
      error:           null,
    });
  };

  const setUnauthenticated = (error = null) => {
    setState({
      user:            null,
      token:           null,
      isLoading:       false,
      isAuthenticated: false,
      error,
    });
  };

  // ── Restauration de session au montage ────────────────────────────────────
  useEffect(() => {
    const restaurerSession = async () => {
      const tokenStocke = localStorage.getItem(TOKEN_KEY);

      if (!tokenStocke) {
        setUnauthenticated();
        return;
      }

      try {
        // Vérifier que le token est toujours valide côté serveur
        const response = await authApi.getMe();
        const { user }  = response.data;
        setAuthenticated(tokenStocke, user);
      } catch (error) {
        const status = error?.response?.status;
        // Token réellement invalide/expiré -> logout silencieux
        if (status === 401 || status === 403) {
          localStorage.removeItem(TOKEN_KEY);
          setUnauthenticated();
          return;
        }

        // Erreurs temporaires (429/5xx/offline) -> conserver la session locale
        const payload = parseJwtPayload(tokenStocke);
        if (payload?.id && payload?.role) {
          setAuthenticated(tokenStocke, {
            id: payload.id,
            role: payload.role,
            nom_complet: payload.nom_complet || 'Utilisateur',
            login: '',
            email: '',
            actif: true,
          });
          return;
        }
        setUnauthenticated(getErrorMessage(error));
      }
    };

    restaurerSession();
  }, []);

  // ── login ─────────────────────────────────────────────────────────────────
  const login = useCallback(async (credentials) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const response = await authApi.login(credentials);
      const { token, user } = response.data;

      // Persister le token
      localStorage.setItem(TOKEN_KEY, token);
      setAuthenticated(token, user);

      // Redirection selon le rôle
      switch (user.role) {
        case 'admin':
        case 'rh':
          navigate('/dashboard');
          break;
        case 'enseignant':
          navigate('/mon-profil');
          break;
        default:
          navigate('/dashboard');
      }

      return { success: true, user };

    } catch (error) {
      const message = getErrorMessage(error);
      setState(prev => ({ ...prev, isLoading: false, error: message }));
      return { success: false, message };
    }
  }, [navigate]);

  // ── logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUnauthenticated();
    navigate('/login');
  }, [navigate]);

  // ── changePassword ────────────────────────────────────────────────────────
  const changePassword = useCallback(async (data) => {
    try {
      await authApi.changePassword(data);
      // Forcer la reconnexion après changement de mot de passe
      logout();
      return { success: true };
    } catch (error) {
      return { success: false, message: getErrorMessage(error) };
    }
  }, [logout]);

  // ── clearError ────────────────────────────────────────────────────────────
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // ── Helpers de rôle ───────────────────────────────────────────────────────
  const isAdmin      = state.user?.role === 'admin';
  const isRH         = state.user?.role === 'rh';
  const isEnseignant = state.user?.role === 'enseignant';
  const hasRole      = (...roles) => roles.includes(state.user?.role);

  // ── Valeur du contexte ────────────────────────────────────────────────────
  const contextValue = {
    // State
    user:            state.user,
    token:           state.token,
    isLoading:       state.isLoading,
    isAuthenticated: state.isAuthenticated,
    error:           state.error,

    // Actions
    login,
    logout,
    changePassword,
    clearError,

    // Helpers rôle
    isAdmin,
    isRH,
    isEnseignant,
    hasRole,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// =============================================================================
// HOOK useAuth
// =============================================================================
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé à l\'intérieur d\'un <AuthProvider>');
  }
  return context;
};

export default AuthContext;
