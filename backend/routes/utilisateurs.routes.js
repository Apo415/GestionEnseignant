// routes/utilisateurs.routes.js

const express               = require('express');
const { body, param }       = require('express-validator');
const ctrl                  = require('../controllers/utilisateurs.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();

// Toutes les routes utilisateurs → admin uniquement
router.use(authenticateToken);
router.use(requireRole('admin'));

// ── Validation ──────────────────────────────────────────────────────────────

const rulesCreate = [
  body('login')
    .trim().notEmpty().withMessage('Le login est obligatoire.')
    .isLength({ min: 3, max: 50 }).withMessage('Login : 3 à 50 caractères.')
    .matches(/^[a-zA-Z0-9._\-]+$/).withMessage('Login : lettres, chiffres, points, tirets, underscores uniquement.'),

  body('mot_de_passe')
    .notEmpty().withMessage('Le mot de passe est obligatoire.')
    .isLength({ min: 8 }).withMessage('Mot de passe : 8 caractères minimum.')
    .matches(/[A-Z]/).withMessage('Mot de passe : au moins une majuscule.')
    .matches(/[0-9]/).withMessage('Mot de passe : au moins un chiffre.'),

  body('role')
    .notEmpty().withMessage('Le rôle est obligatoire.')
    .isIn(['admin', 'rh', 'enseignant']).withMessage('Rôle invalide. Valeurs : admin, rh, enseignant.'),

  body('nom_complet')
    .trim().notEmpty().withMessage('Le nom complet est obligatoire.')
    .isLength({ min: 3, max: 150 }).withMessage('Nom complet : 3 à 150 caractères.'),

  body('email')
    .trim().notEmpty().withMessage('L\'email est obligatoire.')
    .isEmail().withMessage('Email invalide.')
    .normalizeEmail(),

  body('id_enseignant')
    .optional({ nullable: true })
    .isInt({ min: 1 }).withMessage('id_enseignant doit être un entier positif.')
    .toInt(),
];

const rulesUpdate = [
  body('role')
    .optional()
    .isIn(['admin', 'rh', 'enseignant']).withMessage('Rôle invalide.'),

  body('nom_complet')
    .optional().trim()
    .isLength({ min: 3, max: 150 }).withMessage('Nom complet : 3 à 150 caractères.'),

  body('email')
    .optional().trim()
    .isEmail().withMessage('Email invalide.')
    .normalizeEmail(),

  body('actif')
    .optional()
    .isBoolean().withMessage('actif doit être un booléen.')
    .toBoolean(),
];

const validateId = [
  param('id').isInt({ min: 1 }).withMessage('ID invalide.').toInt(),
];

// ── Routes ───────────────────────────────────────────────────────────────────

// GET  /api/v1/utilisateurs — liste tous les utilisateurs
router.get('/',    ctrl.getAll);

// GET  /api/v1/utilisateurs/logs — journal des actions
router.get('/logs', ctrl.getLogs);

// GET  /api/v1/utilisateurs/:id
router.get('/:id', validateId, ctrl.getById);

// POST /api/v1/utilisateurs — créer un compte
router.post('/', rulesCreate, ctrl.create);

// PUT  /api/v1/utilisateurs/:id — modifier rôle/email/actif
router.put('/:id', validateId, rulesUpdate, ctrl.update);

// POST /api/v1/utilisateurs/:id/reset-password
router.post(
  '/:id/reset-password',
  validateId,
  ctrl.resetPassword
);

// DELETE /api/v1/utilisateurs/:id — désactivation logique
router.delete('/:id', validateId, ctrl.delete);

module.exports = router;