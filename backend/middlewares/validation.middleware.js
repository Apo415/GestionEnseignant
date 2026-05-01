// backend/middlewares/validation.middleware.js
// ─────────────────────────────────────────────────────────────────────────────
// Règles de validation express-validator pour chaque ressource
// ─────────────────────────────────────────────────────────────────────────────

const { body, param, query, validationResult } = require('express-validator');

// =============================================================================
// CONSTANTES MÉTIER
// =============================================================================

const GRADES = [
  'Assistant',
  'Attaché de Recherche',
  'Maître-Assistant',
  'Maître de Conférences',
  'Professeur',
];

const STATUTS      = ['permanent', 'vacataire'];
const TYPES_HEURE  = ['CM', 'TD', 'TP'];
const NIVEAUX      = ['L1', 'L2', 'L3', 'M1', 'M2'];
const ROLES        = ['admin', 'rh', 'enseignant'];

// Date plancher : le système ne doit pas accepter des séances antérieures à 2020
const DATE_PLANCHER = new Date('2020-01-01');

// =============================================================================
// HELPER : handleValidationErrors
// Middleware terminal qui intercepte les erreurs express-validator
// Renvoie 422 avec { success: false, errors: [{ field, message, value? }] }
// =============================================================================

const handleValidationErrors = (req, res, next) => {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    const errors = result.array().map(err => ({
      field:   err.path || err.param || 'inconnu',
      message: err.msg,
      ...(process.env.NODE_ENV === 'development' && { value: err.value }),
    }));

    // Dédupliquer les erreurs par champ (garder le premier message par champ)
    const seen = new Set();
    const deduplicated = errors.filter(e => {
      if (seen.has(e.field)) return false;
      seen.add(e.field);
      return true;
    });

    return res.status(422).json({
      success: false,
      message: `${deduplicated.length} erreur(s) de validation.`,
      errors:  deduplicated,
    });
  }

  next();
};

// =============================================================================
// HELPER INTERNE : validateur de durée (multiple de 0.5)
// =============================================================================
const isDureeValide = (value) => {
  const n = parseFloat(value);
  if (isNaN(n)) return false;
  // Vérifie que n est un multiple de 0.5 (n * 2 est un entier)
  return Number.isInteger(n * 2);
};

// =============================================================================
// HELPER INTERNE : validateur de date (pas dans le futur, pas avant plancher)
// =============================================================================
const isDateCoursValide = (value) => {
  const date = new Date(value);
  if (isNaN(date.getTime())) throw new Error('Date invalide.');

  const now = new Date();
  now.setHours(23, 59, 59, 999); // tolérance fin de journée
  if (date > now) throw new Error('La date du cours ne peut pas être dans le futur.');
  if (date < DATE_PLANCHER) throw new Error('La date du cours ne peut pas être antérieure à 2020.');

  return true;
};

// =============================================================================
// 1. validateLogin
// POST /api/v1/auth/login
// =============================================================================

const validateLogin = [
  body('login')
    .trim()
    .notEmpty()
    .withMessage('Le login est obligatoire.')
    .isLength({ min: 3, max: 50 })
    .withMessage('Le login doit contenir entre 3 et 50 caractères.')
    .matches(/^[a-zA-Z0-9._\-@]+$/)
    .withMessage('Le login ne peut contenir que des lettres, chiffres, points, tirets, underscores et @.'),

  body('mot_de_passe')
    .notEmpty()
    .withMessage('Le mot de passe est obligatoire.')
    .isLength({ min: 6 })
    .withMessage('Le mot de passe doit contenir au moins 6 caractères.'),
];

// =============================================================================
// 2. validateChangePassword
// PUT /api/v1/auth/change-password
// =============================================================================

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
// 3. validateEnseignant (création)
// POST /api/v1/enseignants
// =============================================================================

const validateEnseignant = [
  body('nom')
    .trim()
    .notEmpty()
    .withMessage('Le nom est obligatoire.')
    .isLength({ min: 2, max: 80 })
    .withMessage('Le nom doit contenir entre 2 et 80 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le nom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('prenom')
    .trim()
    .notEmpty()
    .withMessage('Le prénom est obligatoire.')
    .isLength({ min: 2, max: 80 })
    .withMessage('Le prénom doit contenir entre 2 et 80 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le prénom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('grade')
    .optional()
    .isIn(GRADES)
    .withMessage(`Grade invalide. Valeurs acceptées : ${GRADES.join(', ')}.`),

  body('statut')
    .optional()
    .isIn(STATUTS)
    .withMessage(`Statut invalide. Valeurs acceptées : ${STATUTS.join(', ')}.`),

  body('taux_horaire')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Le taux horaire doit être un nombre positif ou nul.')
    .custom(val => {
      if (parseFloat(val) > 1_000_000) throw new Error('Le taux horaire semble trop élevé (max 1 000 000).');
      return true;
    })
    .toFloat(),

  body('heures_contrat')
    .optional()
    .isInt({ min: 0, max: 1000 })
    .withMessage('Les heures de contrat doivent être un entier entre 0 et 1000.')
    .toInt(),

  body('telephone')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 20 })
    .withMessage('Le numéro de téléphone ne doit pas dépasser 20 caractères.')
    .matches(/^[+\d\s\-().]+$/)
    .withMessage('Format de numéro de téléphone invalide.'),

  body('id_departement')
    .notEmpty()
    .withMessage('L\'identifiant du département est obligatoire.')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant du département doit être un entier positif.')
    .toInt(),

  body('id_utilisateur')
    .optional({ nullable: true, checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage('L\'identifiant utilisateur doit être un entier positif.')
    .toInt(),
];

// =============================================================================
// 4. validateEnseignantUpdate (modification partielle)
// PUT /api/v1/enseignants/:id
// =============================================================================

const validateEnseignantUpdate = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('L\'ID doit être un entier positif.')
    .toInt(),

  body('nom')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Le nom doit contenir entre 2 et 80 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le nom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('prenom')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Le prénom doit contenir entre 2 et 80 caractères.')
    .matches(/^[a-zA-ZÀ-ÿ\s\-']+$/)
    .withMessage('Le prénom ne peut contenir que des lettres, espaces, tirets et apostrophes.'),

  body('grade')
    .optional()
    .isIn(GRADES)
    .withMessage(`Grade invalide. Valeurs acceptées : ${GRADES.join(', ')}.`),

  body('statut')
    .optional()
    .isIn(STATUTS)
    .withMessage(`Statut invalide. Valeurs acceptées : ${STATUTS.join(', ')}.`),

  body('taux_horaire')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Le taux horaire doit être un nombre positif ou nul.')
    .toFloat(),

  body('heures_contrat')
    .optional()
    .isInt({ min: 0, max: 1000 })
    .withMessage('Les heures de contrat doivent être un entier entre 0 et 1000.')
    .toInt(),

  body('id_departement')
    .optional()
    .isInt({ min: 1 })
    .withMessage('L\'identifiant du département doit être un entier positif.')
    .toInt(),
];

// =============================================================================
// 5. validateHeure (création)
// POST /api/v1/heures
// =============================================================================

const validateHeure = [
  body('date_cours')
    .notEmpty()
    .withMessage('La date du cours est obligatoire.')
    .isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .withMessage('Format de date invalide. Attendu : AAAA-MM-JJ.')
    .custom(isDateCoursValide),

  body('type_heure')
    .notEmpty()
    .withMessage('Le type d\'heure est obligatoire.')
    .isIn(TYPES_HEURE)
    .withMessage(`Type d'heure invalide. Valeurs acceptées : ${TYPES_HEURE.join(', ')}.`)
    .toUpperCase(),

  body('duree')
    .notEmpty()
    .withMessage('La durée est obligatoire.')
    .isFloat({ min: 0.5, max: 8 })
    .withMessage('La durée doit être comprise entre 0.5h et 8h.')
    .custom(val => {
      if (!isDureeValide(val)) {
        throw new Error('La durée doit être un multiple de 0.5 (ex: 0.5, 1, 1.5, 2…).');
      }
      return true;
    })
    .toFloat(),

  body('id_enseignant')
    .notEmpty()
    .withMessage('L\'identifiant de l\'enseignant est obligatoire.')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant de l\'enseignant doit être un entier positif.')
    .toInt(),

  body('id_matiere')
    .notEmpty()
    .withMessage('L\'identifiant de la matière est obligatoire.')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant de la matière doit être un entier positif.')
    .toInt(),

  body('salle')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 50 })
    .withMessage('La salle ne doit pas dépasser 50 caractères.'),

  body('observations')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Les observations ne doivent pas dépasser 1000 caractères.'),
];

// =============================================================================
// 6. validateHeureUpdate (modification partielle)
// PUT /api/v1/heures/:id
// =============================================================================

const validateHeureUpdate = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('L\'ID doit être un entier positif.')
    .toInt(),

  body('date_cours')
    .optional()
    .isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .withMessage('Format de date invalide. Attendu : AAAA-MM-JJ.')
    .custom(isDateCoursValide),

  body('type_heure')
    .optional()
    .isIn(TYPES_HEURE)
    .withMessage(`Type d'heure invalide. Valeurs acceptées : ${TYPES_HEURE.join(', ')}.`)
    .toUpperCase(),

  body('duree')
    .optional()
    .isFloat({ min: 0.5, max: 8 })
    .withMessage('La durée doit être comprise entre 0.5h et 8h.')
    .custom(val => {
      if (!isDureeValide(val)) throw new Error('La durée doit être un multiple de 0.5.');
      return true;
    })
    .toFloat(),

  body('salle')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 50 })
    .withMessage('La salle ne doit pas dépasser 50 caractères.'),
];

// =============================================================================
// 7. validateMatiere
// =============================================================================

const validateMatiere = [
  body('intitule_cours')
    .trim()
    .notEmpty()
    .withMessage('L\'intitulé du cours est obligatoire.')
    .isLength({ min: 3, max: 200 })
    .withMessage('L\'intitulé doit contenir entre 3 et 200 caractères.'),

  body('filiere')
    .trim()
    .notEmpty()
    .withMessage('La filière est obligatoire.')
    .isLength({ max: 100 })
    .withMessage('La filière ne doit pas dépasser 100 caractères.'),

  body('niveau')
    .notEmpty()
    .withMessage('Le niveau est obligatoire.')
    .isIn(NIVEAUX)
    .withMessage(`Niveau invalide. Valeurs acceptées : ${NIVEAUX.join(', ')}.`),

  body('volume_horaire_prevu')
    .notEmpty()
    .withMessage('Le volume horaire prévu est obligatoire.')
    .isFloat({ min: 0.5 })
    .withMessage('Le volume horaire prévu doit être supérieur à 0.')
    .custom(val => {
      if (parseFloat(val) > 2000) throw new Error('Volume horaire trop élevé (max 2000h).');
      return true;
    })
    .toFloat(),

  body('id_departement')
    .notEmpty()
    .withMessage('L\'identifiant du département est obligatoire.')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant du département doit être un entier positif.')
    .toInt(),

  body('id_annee')
    .notEmpty()
    .withMessage('L\'identifiant de l\'année académique est obligatoire.')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant de l\'année doit être un entier positif.')
    .toInt(),
];

// =============================================================================
// 8. validateDepartement
// =============================================================================

const validateDepartement = [
  body('nom_departement')
    .trim()
    .notEmpty()
    .withMessage('Le nom du département est obligatoire.')
    .isLength({ min: 2, max: 150 })
    .withMessage('Le nom doit contenir entre 2 et 150 caractères.'),

  body('code_departement')
    .trim()
    .notEmpty()
    .withMessage('Le code département est obligatoire.')
    .isLength({ min: 2, max: 20 })
    .withMessage('Le code doit contenir entre 2 et 20 caractères.')
    .matches(/^[A-Za-z0-9_\-]+$/)
    .withMessage('Le code ne peut contenir que des lettres, chiffres, tirets et underscores.')
    .toUpperCase(),

  body('responsable')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Le nom du responsable ne doit pas dépasser 150 caractères.'),
];

// =============================================================================
// 9. validateAnnee
// =============================================================================

const validateAnnee = [
  body('libelle')
    .trim()
    .notEmpty()
    .withMessage('Le libellé est obligatoire.')
    .matches(/^\d{4}-\d{4}$/)
    .withMessage('Format attendu : AAAA-AAAA (ex : 2025-2026).')
    .custom(val => {
      const [debut, fin] = val.split('-').map(Number);
      if (fin !== debut + 1) {
        throw new Error('L\'année de fin doit être égale à l\'année de début + 1 (ex : 2025-2026).');
      }
      if (debut < 2000 || debut > 2100) {
        throw new Error('Année de début invalide (plage 2000–2100).');
      }
      return true;
    }),

  body('date_debut')
    .notEmpty()
    .withMessage('La date de début est obligatoire.')
    .isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .withMessage('Format de date invalide (AAAA-MM-JJ).'),

  body('date_fin')
    .notEmpty()
    .withMessage('La date de fin est obligatoire.')
    .isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .withMessage('Format de date invalide (AAAA-MM-JJ).')
    .custom((fin, { req }) => {
      if (new Date(fin) <= new Date(req.body.date_debut)) {
        throw new Error('La date de fin doit être postérieure à la date de début.');
      }
      return true;
    }),

  body('active')
    .optional()
    .isBoolean()
    .withMessage('Le champ "active" doit être un booléen.')
    .toBoolean(),
];

// =============================================================================
// 10. validateUtilisateur
// =============================================================================

const validateUtilisateur = [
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
    .isLength({ min: 8 })
    .withMessage('Le mot de passe doit contenir au moins 8 caractères.')
    .matches(/[A-Z]/)
    .withMessage('Le mot de passe doit contenir au moins une lettre majuscule.')
    .matches(/[0-9]/)
    .withMessage('Le mot de passe doit contenir au moins un chiffre.'),

  body('role')
    .notEmpty()
    .withMessage('Le rôle est obligatoire.')
    .isIn(ROLES)
    .withMessage(`Rôle invalide. Valeurs acceptées : ${ROLES.join(', ')}.`),

  body('nom_complet')
    .trim()
    .notEmpty()
    .withMessage('Le nom complet est obligatoire.')
    .isLength({ min: 3, max: 150 })
    .withMessage('Le nom complet doit contenir entre 3 et 150 caractères.'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('L\'email est obligatoire.')
    .isEmail()
    .withMessage('Format d\'email invalide.')
    .normalizeEmail()
    .isLength({ max: 150 })
    .withMessage('L\'email ne doit pas dépasser 150 caractères.'),

  body('id_enseignant')
    .optional({ nullable: true, checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage('L\'identifiant enseignant doit être un entier positif.')
    .toInt(),
];

// =============================================================================
// 11. validateParametreEquivalence
// =============================================================================

const validateParametreEquivalence = [
  body()
    .custom(body => {
      const items = Array.isArray(body) ? body : [body];
      if (items.length === 0) throw new Error('Au moins un coefficient est requis.');
      if (items.length > 3)   throw new Error('Maximum 3 coefficients (CM, TD, TP).');
      return true;
    }),
];

// =============================================================================
// 12. validateId — validation d'un :id dans les paramètres d'URL
// =============================================================================

const validateId = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('L\'identifiant doit être un entier positif.')
    .toInt(),
];

// =============================================================================
// Exports
// =============================================================================

module.exports = {
  // Gestionnaire d'erreurs terminal
  handleValidationErrors,

  // Règles par ressource
  validateLogin,
  validateChangePassword,
  validateEnseignant,
  validateEnseignantUpdate,
  validateHeure,
  validateHeureUpdate,
  validateMatiere,
  validateDepartement,
  validateAnnee,
  validateUtilisateur,
  validateParametreEquivalence,
  validateId,

  // Constantes exportées pour réutilisation
  GRADES,
  STATUTS,
  TYPES_HEURE,
  NIVEAUX,
  ROLES,
};