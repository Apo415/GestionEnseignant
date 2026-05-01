// middlewares/auth.middleware.js
// Vérifie la validité du JWT transmis dans le header Authorization

const jwt = require('jsonwebtoken');
require('dotenv').config();

/**
 * Middleware : authenticateToken
 *
 * Extrait le Bearer token du header Authorization,
 * le vérifie avec la clé secrète JWT, puis attache
 * req.user = { id, role, nom_complet } pour les middlewares suivants.
 *
 * Réponses possibles :
 *   401 — Token absent ou format invalide
 *   401 — Token expiré
 *   403 — Token malformé / signature invalide
 */
const authenticateToken = (req, res, next) => {
  // 1. Récupération du header
  const authHeader = req.headers['authorization'];

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'Accès refusé : aucun token fourni.',
      code:    'TOKEN_MISSING',
    });
  }

  // 2. Vérification du format "Bearer <token>"
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return res.status(401).json({
      success: false,
      message: 'Format du token invalide. Attendu : Bearer <token>',
      code:    'TOKEN_FORMAT_INVALID',
    });
  }

  const token = parts[1];

  // 3. Vérification et décodage du token
  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      // Token expiré
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success:   false,
          message:   'Session expirée. Veuillez vous reconnecter.',
          code:      'TOKEN_EXPIRED',
          expiredAt: err.expiredAt,
        });
      }

      // Token invalide (signature corrompue, mauvaise clé, etc.)
      if (err.name === 'JsonWebTokenError') {
        return res.status(403).json({
          success: false,
          message: 'Token invalide ou corrompu.',
          code:    'TOKEN_INVALID',
        });
      }

      // Autres erreurs JWT (NotBeforeError, etc.)
      return res.status(403).json({
        success: false,
        message: 'Erreur d\'authentification.',
        code:    'TOKEN_ERROR',
      });
    }

    // 4. Token valide : on attache le payload décodé à req.user
    req.user = {
      id:          decoded.id,
      role:        decoded.role,
      nom_complet: decoded.nom_complet,
    };

    next();
  });
};

module.exports = { authenticateToken };