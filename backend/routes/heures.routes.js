// routes/heures.routes.js
// Routes pour les heures effectuées — ressource centrale du système

const express               = require('express');
const { body, param, query } = require('express-validator');
const ctrl                  = require('../controllers/heures.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');

const router = express.Router();

// ── Toutes les routes nécessitent un token valide ─────────────────────────────
router.use(authenticateToken);

// =============================================================================
// RÈGLES DE VALIDATION
// =============================================================================

const rulesCreate = [
  body('date_cours')
    .notEmpty().withMessage('La date du cours est obligatoire.')
    .isDate({ format: 'YYYY-MM-DD' }).withMessage('Format de date invalide. Attendu : AAAA-MM-JJ.')
    .custom((val) => {
      const date = new Date(val);
      const now  = new Date();
      // Pas de date dans le futur (tolérance de 1 jour pour les fuseaux horaires)
      now.setDate(now.getDate() + 1);
      if (date > now) throw new Error('La date du cours ne peut pas être dans le futur.');
      // Pas de date trop ancienne (3 ans max)
      const limite = new Date();
      limite.setFullYear(limite.getFullYear() - 3);
      if (date < limite) throw new Error('La date du cours est trop ancienne (limite : 3 ans).');
      return true;
    }),

  body('type_heure')
    .notEmpty().withMessage('Le type d\'heure est obligatoire.')
    .isIn(['CM', 'TD', 'TP']).withMessage('Type invalide. Valeurs acceptées : CM, TD, TP.'),

  body('duree')
    .optional()
    .isFloat({ min: 0.1, max: 12 })
    .withMessage('La durée doit être comprise entre 0.1 et 12 heures.')
    .toFloat(),
  body('heure_debut')
    .optional({ nullable: true })
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('heure_debut invalide. Format attendu : HH:mm'),
  body('heure_fin')
    .optional({ nullable: true })
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('heure_fin invalide. Format attendu : HH:mm'),
  body().custom((value, { req }) => {
    const hasDuree = req.body.duree !== undefined && req.body.duree !== null && req.body.duree !== '';
    const hasStart = !!req.body.heure_debut;
    const hasEnd = !!req.body.heure_fin;
    if (!hasDuree && !(hasStart && hasEnd)) {
      throw new Error('Renseignez soit la durée, soit l\'heure de début et l\'heure de fin.');
    }
    if (hasStart !== hasEnd) {
      throw new Error('heure_debut et heure_fin doivent être renseignées ensemble.');
    }
    return true;
  }),

  body('salle')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 50 }).withMessage('La salle ne doit pas dépasser 50 caractères.'),

  body('observations')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 1000 }).withMessage('Les observations ne doivent pas dépasser 1000 caractères.'),

  body('id_enseignant')
    .notEmpty().withMessage('L\'identifiant de l\'enseignant est obligatoire.')
    .isInt({ min: 1 }).withMessage('L\'identifiant de l\'enseignant doit être un entier positif.')
    .toInt(),

  body('id_matiere')
    .notEmpty().withMessage('L\'identifiant de la matière est obligatoire.')
    .isInt({ min: 1 }).withMessage('L\'identifiant de la matière doit être un entier positif.')
    .toInt(),
];

const rulesUpdate = [
  body('date_cours')
    .optional()
    .isDate({ format: 'YYYY-MM-DD' }).withMessage('Format de date invalide. Attendu : AAAA-MM-JJ.'),

  body('type_heure')
    .optional()
    .isIn(['CM', 'TD', 'TP']).withMessage('Type invalide. Valeurs acceptées : CM, TD, TP.'),

  body('duree')
    .optional()
    .isFloat({ min: 0.1, max: 12 }).withMessage('La durée doit être comprise entre 0.1 et 12 heures.')
    .toFloat(),
  body('heure_debut')
    .optional({ nullable: true })
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('heure_debut invalide. Format attendu : HH:mm'),
  body('heure_fin')
    .optional({ nullable: true })
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('heure_fin invalide. Format attendu : HH:mm'),

  body('salle')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 50 }).withMessage('La salle ne doit pas dépasser 50 caractères.'),

  body('observations')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 1000 }).withMessage('Les observations ne doivent pas dépasser 1000 caractères.'),

  body('raison')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 500 }).withMessage('La raison ne doit pas dépasser 500 caractères.'),
];

const validateId = [
  param('id').isInt({ min: 1 }).withMessage('ID invalide.').toInt(),
];

// =============================================================================
// ROUTES STATS — déclarées AVANT /:id pour éviter les conflits Express
// =============================================================================

/**
 * GET /api/v1/heures/stats/enseignants?annee=X
 * Résumé par enseignant depuis la vue vue_heures_enseignant.
 * Accès : admin, rh (tous enseignants) | enseignant (le sien seulement)
 */
router.get(
  '/stats/enseignants',
  requireRole('admin', 'rh', 'enseignant'),
  ctrl.getStatsByEnseignant
);

/**
 * GET /api/v1/heures/stats/departements?annee=X
 * Statistiques agrégées par département.
 * Accès : admin, rh
 */
router.get(
  '/stats/departements',
  requireRole('admin', 'rh'),
  ctrl.getStatsByDepartement
);

/**
 * GET /api/v1/heures/stats/mois?annee=X&enseignant=Y
 * Répartition mensuelle — données pour graphiques.
 * Accès : admin, rh (tous) | enseignant (le sien)
 */
router.get(
  '/stats/mois',
  requireRole('admin', 'rh', 'enseignant'),
  ctrl.getStatsByMois
);

// =============================================================================
// ROUTES CRUD
// =============================================================================

/**
 * GET /api/v1/heures
 * Liste paginée avec filtres.
 * - admin, rh  : toutes les heures + filtres libres
 * - enseignant : uniquement les siennes (filtre forcé côté contrôleur)
 * Query : ?enseignant= &annee= &type= &dateDebut= &dateFin= &page= &limit=
 */
router.get(
  '/',
  requireRole('admin', 'rh', 'enseignant'),
  ctrl.getAll
);

/**
 * GET /api/v1/heures/:id
 * Détail d'une séance.
 * Accès : admin, rh (toutes) | enseignant (la sienne seulement, vérifié en contrôleur)
 */
router.get(
  '/:id',
  validateId,
  requireRole('admin', 'rh', 'enseignant'),
  ctrl.getById
);

/**
 * POST /api/v1/heures
 * Saisie d'une nouvelle séance.
 * - id_annee  : forcé à l'année active (contrôleur)
 * - saisie_par: forcé à req.user.id (contrôleur)
 * Accès : admin, rh
 */
router.post(
  '/',
  requireRole('admin', 'rh'),
  rulesCreate,
  ctrl.create
);

/**
 * PUT /api/v1/heures/:id
 * Modification d'une séance.
 * Règle : seulement si saisie < 30 jours (admin peut outrepasser).
 * Accès : admin, rh
 */
router.put(
  '/:id',
  requireRole('admin', 'rh'),
  validateId,
  rulesUpdate,
  ctrl.update
);

/**
 * DELETE /api/v1/heures/:id
 * Suppression avec log automatique dans heures_supprimees_log.
 * Body optionnel : { raison: "..." }
 * Accès : admin seulement
 */
router.delete(
  '/:id',
  requireRole('admin'),
  validateId,
  [body('raison').optional({ nullable: true }).trim().isLength({ max: 500 })],
  ctrl.delete
);

module.exports = router;