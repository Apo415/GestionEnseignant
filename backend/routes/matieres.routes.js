// routes/matieres.routes.js

const express               = require('express');
const { body, param }       = require('express-validator');
const ctrl                  = require('../controllers/matieres.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();
router.use(authenticateToken);

const rulesCreate = [
  body('intitule_cours')
    .trim().notEmpty().withMessage('L\'intitulé du cours est obligatoire.')
    .isLength({ min: 3, max: 200 }).withMessage('L\'intitulé doit contenir entre 3 et 200 caractères.'),
  body('filiere')
    .trim().notEmpty().withMessage('La filière est obligatoire.')
    .isLength({ max: 100 }).withMessage('La filière ne doit pas dépasser 100 caractères.'),
  body('niveau')
    .trim().notEmpty().withMessage('Le niveau est obligatoire.')
    .isLength({ min: 1, max: 30 }).withMessage('Le niveau doit contenir entre 1 et 30 caractères.'),
  body('volume_horaire_prevu')
    .notEmpty().withMessage('Le volume horaire prévu est obligatoire.')
    .isFloat({ min: 0.5 }).withMessage('Le volume horaire prévu doit être supérieur à 0.')
    .toFloat(),
  body('id_departement')
    .notEmpty().withMessage('L\'identifiant du département est obligatoire.')
    .isInt({ min: 1 }).withMessage('L\'identifiant du département doit être un entier positif.')
    .toInt(),
  body('id_annee')
    .notEmpty().withMessage('L\'identifiant de l\'année académique est obligatoire.')
    .isInt({ min: 1 }).withMessage('L\'identifiant de l\'année doit être un entier positif.')
    .toInt(),
];

const rulesUpdate = [
  body('intitule_cours').optional().trim()
    .isLength({ min: 3, max: 200 }).withMessage('L\'intitulé doit contenir entre 3 et 200 caractères.'),
  body('filiere').optional().trim()
    .isLength({ max: 100 }).withMessage('La filière ne doit pas dépasser 100 caractères.'),
  body('niveau').optional().trim()
    .isLength({ min: 1, max: 30 }).withMessage('Le niveau doit contenir entre 1 et 30 caractères.'),
  body('volume_horaire_prevu').optional()
    .isFloat({ min: 0.5 }).withMessage('Le volume horaire prévu doit être supérieur à 0.')
    .toFloat(),
  body('id_departement').optional()
    .isInt({ min: 1 }).withMessage('L\'identifiant du département doit être un entier positif.').toInt(),
  body('id_annee').optional()
    .isInt({ min: 1 }).withMessage('L\'identifiant de l\'année doit être un entier positif.').toInt(),
];

const validateId = [param('id').isInt({ min: 1 }).withMessage('ID invalide.').toInt()];

// GET /api/v1/matieres  — admin, rh, enseignant (lecture)
router.get('/', requireRole('admin', 'rh', 'enseignant'), ctrl.getAll);

// GET /api/v1/matieres/:id
router.get('/:id', validateId, requireRole('admin', 'rh', 'enseignant'), ctrl.getById);

// POST /api/v1/matieres
router.post('/', requireRole('admin', 'rh'), rulesCreate, ctrl.create);

// PUT /api/v1/matieres/:id
router.put('/:id', requireRole('admin', 'rh'), validateId, rulesUpdate, ctrl.update);

// DELETE /api/v1/matieres/:id
router.delete('/:id', requireRole('admin'), validateId, ctrl.delete);

// POST /api/v1/matieres/:id/enseignants — affecter un enseignant
router.post(
  '/:id/enseignants',
  requireRole('admin', 'rh'),
  validateId,
  [body('id_enseignant').notEmpty().isInt({ min: 1 }).withMessage('id_enseignant requis.').toInt()],
  ctrl.assignerEnseignant
);

// DELETE /api/v1/matieres/:id/enseignants/:enseignantId — retirer un enseignant
router.delete(
  '/:id/enseignants/:enseignantId',
  requireRole('admin', 'rh'),
  [
    param('id').isInt({ min: 1 }).toInt(),
    param('enseignantId').isInt({ min: 1 }).withMessage('ID enseignant invalide.').toInt(),
  ],
  ctrl.retirerEnseignant
);

module.exports = router;