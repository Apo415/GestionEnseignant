// frontend/src/hooks/useApi.js
// ─────────────────────────────────────────────────────────────────────────────
// Hook générique pour gérer les états d'un appel API
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from 'react';
import { getErrorMessage } from '../services/api';

/**
 * useApi
 *
 * @param {Function|null} apiFn   Fonction qui retourne une Promise (ex: () => api.getAll())
 *                                Passer null pour ne pas déclencher au montage.
 * @param {Array}         deps    Dépendances qui déclenchent un re-fetch (comme useEffect)
 *
 * @returns {{
 *   data:    any,
 *   loading: boolean,
 *   error:   string|null,
 *   refetch: Function,   // Relance l'appel manuellement
 *   setData: Function,   // Permet une mise à jour optimiste
 *   reset:   Function,   // Remet à l'état initial
 * }}
 *
 * @example
 *   const { data, loading, error, refetch } = useApi(
 *     () => enseignantsApi.getAll({ statut: 'permanent' }),
 *     [statut]   // re-fetch si statut change
 *   );
 */
const useApi = (apiFn, deps = []) => {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(Boolean(apiFn));
  const [error,   setError]   = useState(null);

  // Ref pour éviter les mises à jour de state après démontage
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Ref pour la fonction afin d'éviter des dépendances instables
  const apiFnRef = useRef(apiFn);
  useEffect(() => { apiFnRef.current = apiFn; }, [apiFn]);

  const execute = useCallback(async (overrideFn) => {
    const fn = overrideFn || apiFnRef.current;
    if (!fn) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fn();
      if (!mountedRef.current) return;

      // Gestion flexible : réponse Axios (response.data) ou données brutes
      const result = response?.data !== undefined ? response.data : response;
      setData(result);
      return result;
    } catch (err) {
      if (!mountedRef.current) return;
      const message = getErrorMessage(err);
      setError(message);
      return null;
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  // Déclenchement automatique
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (apiFnRef.current) execute();
  }, deps);

  const reset = useCallback(() => {
    setData(null);
    setLoading(false);
    setError(null);
  }, []);

  return {
    data,
    loading,
    error,
    refetch: execute,
    setData,
    reset,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// useDebounce — utilitaire complémentaire
// ─────────────────────────────────────────────────────────────────────────────
export const useDebounce = (value, delay = 300) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
};

// ─────────────────────────────────────────────────────────────────────────────
// useToast — gestion des notifications
// ─────────────────────────────────────────────────────────────────────────────
export const useToast = (duration = 3500) => {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type });
    timerRef.current = setTimeout(() => setToast(null), duration);
  }, [duration]);

  const hideToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return { toast, showToast, hideToast };
};

// ─────────────────────────────────────────────────────────────────────────────
// useLocalStorage — persistance légère
// ─────────────────────────────────────────────────────────────────────────────
export const useLocalStorage = (key, initialValue) => {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored !== null ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setStoredValue = useCallback((newValue) => {
    try {
      setValue(newValue);
      localStorage.setItem(key, JSON.stringify(newValue));
    } catch { /* silencieux */ }
  }, [key]);

  return [value, setStoredValue];
};

export default useApi;