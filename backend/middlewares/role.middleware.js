// middlewares/role.middleware.js
// Factory de middleware pour le contrôle d'accès basé sur les rôles (RBAC)

/**
 * requireRole(...roles)
 *
 * Middleware factory : génère un middleware Express qui autorise uniquement
 * les utilisateurs dont le rôle est inclus dans la liste `roles`.
 *
 * Doit être utilisé APRÈS authenticateToken (req.user doit exister).
 *
 * @param  {...string} roles - Rôles autorisés : 'admin', 'rh', 'enseignant'
 * @returns {Function}       Middleware Express (req, res, next)
 *
 * Exemples d'utilisation :
 *   router.get('/stats',   authenticateToken, requireRole('admin', 'rh'),   ctrl)
 *   router.delete('/user', authenticateToken, requireRole('admin'),          ctrl)
 *   router.get('/me',      authenticateToken, requireRole('admin','rh','enseignant'), ctrl)
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    // Sécurité défensive : s'assurer que authenticateToken a bien été appelé avant
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Non authentifié. Veuillez vous connecter.',
        code:    'NOT_AUTHENTICATED',
      });
    }

    const { role, nom_complet } = req.user;

    // Vérification du rôle
    if (!roles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: 'Accès refusé : vous n\'avez pas les droits nécessaires pour cette action.',
        code:    'FORBIDDEN',
        detail: {
          required: roles,
          current:  role,
        },
      });
    }

    // Rôle autorisé → on passe au middleware / contrôleur suivant
    next();
  };
};

/**
 * isSelf(paramName)
 *
 * Middleware factory complémentaire : vérifie que l'utilisateur connecté
 * accède à SES PROPRES données (ex: un enseignant ne peut voir que son profil).
 * Un admin peut toujours accéder à tout.
 *
 * @param {string} paramName - Nom du paramètre d'URL contenant l'ID (défaut : 'id')
 *
 * Exemple : router.get('/enseignants/:id/heures', authenticateToken, isSelf('id'), ctrl)
 */
const isSelf = (paramName = 'id') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Non authentifié.',
        code:    'NOT_AUTHENTICATED',
      });
    }

    // Les admins et RH ont accès à toutes les ressources
    if (req.user.role === 'admin' || req.user.role === 'rh') {
      return next();
    }

    // Pour un enseignant : l'ID de l'URL doit correspondre à son propre ID
    const resourceId = parseInt(req.params[paramName], 10);
    if (req.user.id !== resourceId) {
      return res.status(403).json({
        success: false,
        message: 'Accès refusé : vous ne pouvez accéder qu\'à vos propres données.',
        code:    'SELF_ONLY',
      });
    }

    next();
  };
};

module.exports = { requireRole, isSelf };