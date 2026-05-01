// routes/stats.routes.js
// Routes pour le dashboard et les états de paiement

const express               = require('express');
const { query: qv }         = require('express-validator');
const ctrl                  = require('../controllers/stats.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();
router.use(authenticateToken);

// Validation des query params communs
const validateAnnee = [
  qv('annee')
    .optional()
    .isInt({ min: 1 }).withMessage('Le paramètre annee doit être un entier positif.')
    .toInt(),
];

const validateDept = [
  qv('departement')
    .optional()
    .isInt({ min: 1 }).withMessage('Le paramètre departement doit être un entier positif.')
    .toInt(),
];

/**
 * GET /api/v1/stats/dashboard
 * Toutes les métriques du tableau de bord en une seule réponse.
 * Accès : admin, rh
 */
router.get(
  '/dashboard',
  requireRole('admin', 'rh'),
  ctrl.getDashboard
);

/**
 * GET /api/v1/stats/etat-paiement?annee=X&departement=Y
 * État de paiement complet (tableau de toutes les lignes enseignants).
 * Filtrable par année et/ou département.
 * Accès : admin, rh
 */
router.get(
  '/etat-paiement',
  requireRole('admin', 'rh'),
  [...validateAnnee, ...validateDept],
  ctrl.getEtatPaiement
);

module.exports = router;