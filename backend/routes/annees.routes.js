// routes/annees.routes.js

const express               = require('express');
const { body, param }       = require('express-validator');
const ctrl                  = require('../controllers/annees.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();
router.use(authenticateToken);

const rulesCreate = [
  body('libelle')
    .trim().notEmpty().withMessage('Le libellé est obligatoire.')
    .matches(/^\d{4}-\d{4}$/).withMessage('Format attendu : AAAA-AAAA (ex : 2025-2026)')
    .custom((val) => {
      const [debut, fin] = val.split('-').map(Number);
      if (fin !== debut + 1) throw new Error('L\'année de fin doit être l\'année de début + 1 (ex : 2025-2026).');
      return true;
    }),
  body('date_debut')
    .notEmpty().withMessage('La date de début est obligatoire.')
    .isDate().withMessage('Format de date invalide (AAAA-MM-JJ).'),
  body('date_fin')
    .notEmpty().withMessage('La date de fin est obligatoire.')
    .isDate().withMessage('Format de date invalide (AAAA-MM-JJ).')
    .custom((fin, { req }) => {
      if (new Date(fin) <= new Date(req.body.date_debut)) {
        throw new Error('La date de fin doit être postérieure à la date de début.');
      }
      return true;
    }),
  body('active')
    .optional()
    .isBoolean().withMessage('active doit être un booléen.')
    .toBoolean(),
];

const validateId = [param('id').isInt({ min: 1 }).withMessage('ID invalide.').toInt()];

// GET /api/v1/annees — tous les rôles authentifiés
router.get('/', requireRole('admin', 'rh', 'enseignant'), ctrl.getAll);

// GET /api/v1/annees/active — année en cours (AVANT /:id pour éviter le conflit de route)
router.get('/active', requireRole('admin', 'rh', 'enseignant'), ctrl.getActive);

// GET /api/v1/annees/:id
router.get('/:id', validateId, requireRole('admin', 'rh', 'enseignant'), ctrl.getById);

// POST /api/v1/annees — admin seulement
router.post('/', requireRole('admin'), rulesCreate, ctrl.create);

// PATCH /api/v1/annees/:id/set-active — admin seulement, transaction garantie
router.patch('/:id/set-active', requireRole('admin'), validateId, ctrl.setActive);

module.exports = router;