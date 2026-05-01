export const parseApiError = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  'Erreur inconnue';

export const showError = (error) => ({
  type: 'error',
  message: parseApiError(error),
  title: 'Erreur',
});

export default {
  parseApiError,
  showError,
};
