// routes/validations.routes.js
// Routes pour le workflow de validation des heures par la RH

const express               = require('express');
const { body, param, query } = require('express-validator');
const ctrl                  = require('../controllers/validations.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();

// ── Toutes les routes nécessitent un token valide et rôle RH/Admin ─────────────
router.use(authenticateToken);
router.use(requireRole('admin', 'rh'));

// =============================================================================
// RÈGLES DE VALIDATION
// =============================================================================

const rulesValidate = [
  body('statut')
    .notEmpty().withMessage('Le statut est obligatoire.')
    .isIn(['validé', 'rejeté']).withMessage('Statut invalide. Valeurs acceptées : validé, rejeté.'),

  body('motif_rejet')
    .if((value, { req }) => req.body.statut === 'rejeté')
    .notEmpty().withMessage('Le motif du rejet est obligatoire si le statut est "rejeté".')
    .trim()
    .isLength({ min: 5, max: 1000 }).withMessage('Le motif doit avoir entre 5 et 1000 caractères.'),
];

const validateId = [
  param('id').isInt({ min: 1 }).withMessage('ID invalide.').toInt(),
];

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /api/v1/validations
 * Liste paginée des heures en attente de validation.
 * Query params: ?enseignant=X&annee=Y&page=1&limit=20
 * Accès : admin, rh
 */
router.get(
  '/',
  ctrl.getHeuresEnAttente
);

/**
 * GET /api/v1/validations/stats/synthese
 * Synthèse RH : heures validées, rejetées, en attente et statut paiement par enseignant.
 * Query params: ?annee=X
 * Accès : admin, rh
 */
router.get(
  '/stats/synthese',
  ctrl.getSynthese
);

/**
 * PUT /api/v1/validations/:id
 * Valider ou rejeter une séance d'heure.
 * Body: { statut: 'validé'|'rejeté', motif_rejet?: 'raison du rejet si applicable' }
 * Accès : admin, rh
 */
router.put(
  '/:id',
  validateId,
  rulesValidate,
  ctrl.validateHeure
);

module.exports = router;
