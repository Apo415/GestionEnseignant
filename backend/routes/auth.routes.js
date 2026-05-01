// routes/auth.routes.js
// Définition des routes d'authentification avec validation des entrées

const express                        = require('express');
const { body }                       = require('express-validator');
const { login, getMe, changePassword } = require('../controllers/auth.controller');
const { authenticateToken }          = require('../middlewares/auth.middleware');

const router = express.Router();

// ─── Règles de validation réutilisables ───────────────────────────────────────

/**
 * Validation pour POST /login
 */
const validateLogin = [
  body('login')
    .trim()
    .notEmpty()
    .withMessage('Le login est obligatoire.')
    .isLength({ min: 3, max: 50 })
    .withMessage('Le login doit contenir entre 3 et 50 caractères.')
    .matches(/^[a-zA-Z0-9._\-]+$/)
    .withMessage('Le login ne peut contenir que des lettres, chiffres, points, tirets et underscores.'),

  body('mot_de_passe')
    .notEmpty()
    .withMessage('Le mot de passe est obligatoire.')
    .isLength({ min: 4 })
    .withMessage('Le mot de passe doit contenir au moins 4 caractères.'),
];

/**
 * Validation pour PUT /change-password
 */
const validateChangePassword = [
  body('ancien_mot_de_passe')
    .notEmpty()
    .withMessage('L\'ancien mot de passe est obligatoire.'),

  body('nouveau_mot_de_passe')
    .notEmpty()
    .withMessage('Le nouveau mot de passe est obligatoire.')
    .isLength({ min: 8 })
    .withMessage('Le nouveau mot de passe doit contenir au moins 8 caractères.')
    .matches(/[A-Z]/)
    .withMessage('Le mot de passe doit contenir au moins une lettre majuscule.')
    .matches(/[0-9]/)
    .withMessage('Le mot de passe doit contenir au moins un chiffre.'),

  body('confirmation_mot_de_passe')
    .notEmpty()
    .withMessage('La confirmation du mot de passe est obligatoire.')
    .custom((value, { req }) => {
      if (value !== req.body.nouveau_mot_de_passe) {
        throw new Error('La confirmation ne correspond pas au nouveau mot de passe.');
      }
      return true;
    }),
];

// =============================================================================
// ROUTES
// =============================================================================

/**
 * POST /api/v1/auth/login
 * Accès : PUBLIC
 * Corps : { login, mot_de_passe }
 * Retour : { success, token, user }
 */
router.post(
  '/login',
  validateLogin,
  login
);

/**
 * GET /api/v1/auth/me
 * Accès : AUTHENTIFIÉ (tous rôles)
 * Header : Authorization: Bearer <token>
 * Retour : { success, user, enseignant? }
 */
router.get(
  '/me',
  authenticateToken,
  getMe
);

/**
 * PUT /api/v1/auth/change-password
 * Accès : AUTHENTIFIÉ (tous rôles)
 * Corps : { ancien_mot_de_passe, nouveau_mot_de_passe, confirmation_mot_de_passe }
 * Retour : { success, message }
 */
router.put(
  '/change-password',
  authenticateToken,
  validateChangePassword,
  changePassword
);

module.exports = router;