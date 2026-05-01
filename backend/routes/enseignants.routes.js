// routes/enseignants.routes.js
// Routes CRUD pour la ressource Enseignants

const express                       = require('express');
const { body, param, query }        = require('express-validator');
const ctrl                          = require('../controllers/enseignants.controller');
const { authenticateToken }         = require('../middlewares/auth.middleware');
const { requireRole, isSelf }       = require('../middlewares/role.middleware');

const router = express.Router();

// ─── Toutes les routes nécessitent un token valide ────────────────────────────
router.use(authenticateToken);

// =============================================================================
// RÈGLES DE VALIDATION
// =============================================================================

/**
 * Validation communes à create et update
 * Utilisées séparément pour permettre la mise à jour partielle
 */
const rulesCreate = [
  body('nom')
    .trim()
    .notEmpty()
    .withMessage('Le nom est obligatoire.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Le nom doit contenir entre 2 et 100 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le nom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('prenom')
    .trim()
    .notEmpty()
    .withMessage('Le prénom est obligatoire.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Le prénom doit contenir entre 2 et 100 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le prénom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('grade')
    .optional()
    .isIn(['Assistant', 'Attaché de Recherche', 'Maître-Assistant', 'Maître de Conférences', 'Professeur'])
    .withMessage('Grade invalide.'),

  body('statut')
    .optional()
    .isIn(['permanent', 'vacataire'])
    .withMessage('Statut invalide. Valeurs acceptées : permanent, vacataire.'),

  body('taux_horaire')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Le taux horaire doit être un nombre positif ou nul.')
    .toFloat(),

  body('heures_contrat')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Les heures de contrat doivent être un nombre positif ou nul.')
    .toFloat(),

  body('telephone')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 20 })
    .withMessage('Le téléphone ne doit pas dépasser 20 caractères.'),

  body('id_departement')
    .notEmpty()
    .withMessage('L\'identifiant du département est obligatoire.')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant du département doit être un entier positif.')
    .toInt(),

  body('id_utilisateur')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('L\'identifiant utilisateur doit être un entier positif.')
    .toInt(),
];

const rulesUpdate = [
  body('nom')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Le nom doit contenir entre 2 et 100 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le nom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('prenom')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Le prénom doit contenir entre 2 et 100 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le prénom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('grade')
    .optional()
    .isIn(['Assistant', 'Attaché de Recherche', 'Maître-Assistant', 'Maître de Conférences', 'Professeur'])
    .withMessage('Grade invalide.'),

  body('statut')
    .optional()
    .isIn(['permanent', 'vacataire'])
    .withMessage('Statut invalide. Valeurs acceptées : permanent, vacataire.'),

  body('taux_horaire')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Le taux horaire doit être un nombre positif ou nul.')
    .toFloat(),

  body('heures_contrat')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Les heures de contrat doivent être un nombre positif ou nul.')
    .toFloat(),

  body('telephone')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 20 })
    .withMessage('Le téléphone ne doit pas dépasser 20 caractères.'),

  body('id_departement')
    .optional()
    .isInt({ min: 1 })
    .withMessage('L\'identifiant du département doit être un entier positif.')
    .toInt(),

  body('id_utilisateur')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('L\'identifiant utilisateur doit être un entier positif.')
    .toInt(),
];

// Validation de l'ID de route
const validateId = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('L\'ID doit être un entier positif.')
    .toInt(),
];

// =============================================================================
// ROUTES
// =============================================================================

/**
 * GET /api/v1/enseignants
 * Liste tous les enseignants avec filtres optionnels.
 * Accès : admin, rh
 * Query params : ?departement=ID &statut=permanent|vacataire &search=texte
 */
router.get(
  '/',
  requireRole('admin', 'rh'),
  ctrl.getAll
);

/**
 * GET /api/v1/enseignants/:id
 * Détail d'un enseignant avec ses matières.
 * Accès :
 *   - admin, rh  → n'importe quel enseignant
 *   - enseignant → uniquement ses propres données (isSelf vérifie req.user.id === params.id)
 *
 * Note : isSelf compare req.user.id (id utilisateur) avec params.id (id enseignant).
 * Pour un enseignant, on résout cela en route : si le rôle est 'enseignant',
 * on vérifie que l'id de l'URL correspond à SON id enseignant (via id_utilisateur).
 * Le contrôleur getById retourne 403 si l'enseignant tente d'accéder à un autre profil.
 */
router.get(
  '/:id',
  validateId,
  requireRole('admin', 'rh', 'enseignant'),
  // Contrôle fin : un enseignant ne peut voir que son propre profil
  (req, res, next) => {
    if (req.user.role === 'enseignant') {
      // L'enseignant doit passer par sa propre route — vérification dans le contrôleur
      // On attache un flag pour que le contrôleur puisse filtrer si nécessaire
      req.restrictToSelf = true;
    }
    next();
  },
  ctrl.getById
);

/**
 * POST /api/v1/enseignants
 * Crée un nouvel enseignant.
 * Accès : admin uniquement
 */
router.post(
  '/',
  requireRole('admin'),
  rulesCreate,
  ctrl.create
);

/**
 * PUT /api/v1/enseignants/:id
 * Met à jour partiellement un enseignant.
 * Accès : admin uniquement
 */
router.put(
  '/:id',
  requireRole('admin'),
  validateId,
  rulesUpdate,
  ctrl.update
);

/**
 * DELETE /api/v1/enseignants/:id
 * Supprime un enseignant (interdit si heures existantes).
 * Accès : admin uniquement
 */
router.delete(
  '/:id',
  requireRole('admin'),
  validateId,
  ctrl.delete
);

/**
 * GET /api/v1/enseignants/:id/heures-resume
 * Résumé des heures (vue métier) pour un enseignant et l'année active.
 * Accès :
 *   - admin, rh  → pour n'importe quel enseignant
 *   - enseignant → uniquement les siennes
 * Query params : ?annee=ID (optionnel — défaut : année active)
 */
router.get(
  '/:id/heures-resume',
  validateId,
  requireRole('admin', 'rh', 'enseignant'),
  // Un enseignant ne peut consulter que son propre résumé
  async (req, res, next) => {
    if (req.user.role !== 'enseignant') return next();

    try {
      // Résoudre l'id enseignant depuis l'id_utilisateur du token
      const { query: dbQuery } = require('../config/db');
      const rows = await dbQuery(
        'SELECT id FROM enseignants WHERE id_utilisateur = ? LIMIT 1',
        [req.user.id]
      );

      if (rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'Aucun profil enseignant associé à votre compte.',
          code:    'NO_ENSEIGNANT_PROFILE',
        });
      }

      const enseignantId = rows[0].id;
      const requestedId  = parseInt(req.params.id, 10);

      if (enseignantId !== requestedId) {
        return res.status(403).json({
          success: false,
          message: 'Accès refusé : vous ne pouvez consulter que vos propres heures.',
          code:    'FORBIDDEN',
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  },
  ctrl.getHeuresResume
);

module.exports = router;