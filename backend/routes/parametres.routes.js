// routes/parametres.routes.js
// Routes imbriquées sous /api/v1/annees/:anneeId/parametres

const express               = require('express');
const { body, param }       = require('express-validator');
const ctrl                  = require('../controllers/parametres.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router({ mergeParams: true }); // mergeParams pour accéder à :anneeId
router.use(authenticateToken);

const validateAnneeId = [
  param('anneeId').isInt({ min: 1 }).withMessage('ID année invalide.').toInt(),
];

const rulesUpsert = [
  // Accepte un objet unique ou un tableau — validation partielle ici,
  // le contrôleur fait la validation complète item par item
  body()
    .custom((body) => {
      const items = Array.isArray(body) ? body : [body];
      if (items.length === 0) throw new Error('Au moins un coefficient est requis.');
      if (items.length > 3)  throw new Error('Maximum 3 coefficients (CM, TD, TP).');
      return true;
    }),
];

// GET /api/v1/annees/:anneeId/parametres
// Lecture : admin, rh (les enseignants n'ont pas besoin de voir les coefficients bruts)
router.get('/', validateAnneeId, requireRole('admin', 'rh'), ctrl.getByAnnee);

// PUT /api/v1/annees/:anneeId/parametres
// Mise à jour : admin seulement
router.put('/', validateAnneeId, requireRole('admin'), rulesUpsert, ctrl.upsert);

module.exports = router;