// routes/departements.routes.js

const express               = require('express');
const { body, param }       = require('express-validator');
const ctrl                  = require('../controllers/departements.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();
router.use(authenticateToken);

const rulesCreate = [
  body('nom_departement')
    .trim().notEmpty().withMessage('Le nom du département est obligatoire.')
    .isLength({ min: 2, max: 150 }).withMessage('Le nom doit contenir entre 2 et 150 caractères.'),
  body('code_departement')
    .trim().notEmpty().withMessage('Le code département est obligatoire.')
    .isLength({ min: 2, max: 20 }).withMessage('Le code doit contenir entre 2 et 20 caractères.')
    .matches(/^[A-Za-z0-9_\-]+$/).withMessage('Le code ne peut contenir que des lettres, chiffres, tirets et underscores.'),
  body('responsable')
    .optional({ nullable: true }).trim()
    .isLength({ max: 150 }).withMessage('Le responsable ne doit pas dépasser 150 caractères.'),
];

const rulesUpdate = [
  body('nom_departement').optional().trim()
    .isLength({ min: 2, max: 150 }).withMessage('Le nom doit contenir entre 2 et 150 caractères.'),
  body('code_departement').optional().trim()
    .isLength({ min: 2, max: 20 }).withMessage('Le code doit contenir entre 2 et 20 caractères.')
    .matches(/^[A-Za-z0-9_\-]+$/).withMessage('Code invalide.'),
  body('responsable').optional({ nullable: true }).trim()
    .isLength({ max: 150 }).withMessage('Le responsable ne doit pas dépasser 150 caractères.'),
];

const validateId = [param('id').isInt({ min: 1 }).withMessage('ID invalide.').toInt()];

// GET /api/v1/departements — tous les rôles
router.get('/', requireRole('admin', 'rh', 'enseignant'), ctrl.getAll);

// GET /api/v1/departements/:id
router.get('/:id', validateId, requireRole('admin', 'rh', 'enseignant'), ctrl.getById);

// POST /api/v1/departements — admin seulement
router.post('/', requireRole('admin'), rulesCreate, ctrl.create);

// PUT /api/v1/departements/:id — admin seulement
router.put('/:id', requireRole('admin'), validateId, rulesUpdate, ctrl.update);

// DELETE /api/v1/departements/:id — admin seulement
router.delete('/:id', requireRole('admin'), validateId, ctrl.delete);

module.exports = router;