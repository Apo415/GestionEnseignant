// controllers/auth.controller.js
// Gestion de l'authentification : login, profil, changement de mot de passe

const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const { query } = require('../config/db');

// ─── Constantes ───────────────────────────────────────────────────────────────
const SALT_ROUNDS  = 12;
const JWT_SECRET   = process.env.JWT_SECRET;
const JWT_EXPIRES  = process.env.JWT_EXPIRES || '8h';

// ─── Helpers privés ───────────────────────────────────────────────────────────

/**
 * Génère un JWT signé pour l'utilisateur donné.
 * @param   {Object} user - Objet utilisateur issu de la BDD
 * @returns {string}        Token JWT signé
 */
const generateToken = (user) => {
  const payload = {
    id:          user.id,
    role:        user.role,
    nom_complet: user.nom_complet,
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
};

/**
 * Formate la réponse utilisateur publique (sans le mot de passe).
 * @param   {Object} user - Ligne BDD complète
 * @returns {Object}        Données sûres à exposer au client
 */
const formatUser = (user) => ({
  id:          user.id,
  login:       user.login,
  role:        user.role,
  nom_complet: user.nom_complet,
  email:       user.email,
  actif:       Boolean(user.actif),
  created_at:  user.created_at,
});

// =============================================================================
// POST /api/v1/auth/login
// =============================================================================

/**
 * login
 *
 * Corps attendu : { login, mot_de_passe }
 * Réponses :
 *   200 — { success, token, user }
 *   400 — Erreurs de validation
 *   401 — Identifiants incorrects ou compte inactif
 *   500 — Erreur serveur
 */
const login = async (req, res) => {
  // 1. Validation express-validator
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides.',
      errors:  errors.array(),
    });
  }

  const { login: loginInput, mot_de_passe } = req.body;

  try {
    // 2. Recherche de l'utilisateur par son login
    const rows = await query(
      `SELECT id, login, mot_de_passe, role, nom_complet, email, actif
       FROM   utilisateurs
       WHERE  login = ?
       LIMIT  1`,
      [loginInput.trim()]
    );

    const user = rows[0];

    // 3. Utilisateur introuvable → même message que mot de passe incorrect
    //    (évite l'énumération de comptes)
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects.',
        code:    'INVALID_CREDENTIALS',
      });
    }

    // 4. Compte désactivé
    if (!user.actif) {
      return res.status(401).json({
        success: false,
        message: 'Ce compte a été désactivé. Contactez l\'administrateur.',
        code:    'ACCOUNT_DISABLED',
      });
    }

    // 5. Comparaison bcrypt du mot de passe
    const passwordMatch = await bcrypt.compare(mot_de_passe, user.mot_de_passe);
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects.',
        code:    'INVALID_CREDENTIALS',
      });
    }

    // 6. Génération du JWT
    const token = generateToken(user);

    // 7. Log de connexion en développement
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔐  Login réussi : ${user.nom_complet} (${user.role}) — ${new Date().toISOString()}`);
    }

    // 8. Réponse succès
    return res.status(200).json({
      success: true,
      message: `Bienvenue, ${user.nom_complet} !`,
      token,
      user: formatUser(user),
    });

  } catch (error) {
    console.error('❌  Erreur login :', error.message);
    return res.status(500).json({
      success: false,
      message: 'Erreur interne du serveur.',
    });
  }
};

// =============================================================================
// GET /api/v1/auth/me
// =============================================================================

/**
 * getMe
 *
 * Retourne le profil complet de l'utilisateur connecté depuis la BDD.
 * Si l'utilisateur est un enseignant, retourne aussi ses informations enseignant.
 *
 * Réponses :
 *   200 — { success, user, enseignant? }
 *   404 — Compte introuvable (supprimé après émission du token)
 *   500 — Erreur serveur
 */
const getMe = async (req, res) => {
  try {
    // 1. Récupération du profil utilisateur
    const rows = await query(
      `SELECT id, login, role, nom_complet, email, actif, created_at, updated_at
       FROM   utilisateurs
       WHERE  id = ?
       LIMIT  1`,
      [req.user.id]
    );

    const user = rows[0];

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Compte utilisateur introuvable.',
        code:    'USER_NOT_FOUND',
      });
    }

    // 2. Si enseignant, récupérer aussi le profil enseignant lié
    let enseignant = null;
    if (user.role === 'enseignant') {
      const ensRows = await query(
        `SELECT
           e.id, e.nom, e.prenom, e.grade, e.statut,
           e.taux_horaire, e.heures_contrat, e.telephone,
           d.nom_departement, d.code_departement
         FROM   enseignants e
         JOIN   departements d ON d.id = e.id_departement
         WHERE  e.id_utilisateur = ?
         LIMIT  1`,
        [user.id]
      );
      enseignant = ensRows[0] || null;
    }

    // 3. Réponse
    return res.status(200).json({
      success: true,
      user:    formatUser(user),
      ...(enseignant && { enseignant }),
    });

  } catch (error) {
    console.error('❌  Erreur getMe :', error.message);
    return res.status(500).json({
      success: false,
      message: 'Erreur interne du serveur.',
    });
  }
};

// =============================================================================
// PUT /api/v1/auth/change-password
// =============================================================================

/**
 * changePassword
 *
 * Corps attendu : { ancien_mot_de_passe, nouveau_mot_de_passe }
 * Règles :
 *   - L'ancien mot de passe doit être correct (bcrypt.compare)
 *   - Le nouveau doit faire au moins 8 caractères
 *   - Le nouveau ne peut pas être identique à l'ancien
 *
 * Réponses :
 *   200 — Mot de passe mis à jour
 *   400 — Erreurs de validation / mots de passe identiques
 *   401 — Ancien mot de passe incorrect
 *   500 — Erreur serveur
 */
const changePassword = async (req, res) => {
  // 1. Validation express-validator
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides.',
      errors:  errors.array(),
    });
  }

  const { ancien_mot_de_passe, nouveau_mot_de_passe } = req.body;

  try {
    // 2. Récupération du hash actuel en BDD
    const rows = await query(
      `SELECT id, mot_de_passe FROM utilisateurs WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    const user = rows[0];
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Compte introuvable.',
      });
    }

    // 3. Vérification de l'ancien mot de passe
    const ancienValide = await bcrypt.compare(ancien_mot_de_passe, user.mot_de_passe);
    if (!ancienValide) {
      return res.status(401).json({
        success: false,
        message: 'L\'ancien mot de passe est incorrect.',
        code:    'WRONG_OLD_PASSWORD',
      });
    }

    // 4. S'assurer que le nouveau mot de passe est différent
    const memeMotDePasse = await bcrypt.compare(nouveau_mot_de_passe, user.mot_de_passe);
    if (memeMotDePasse) {
      return res.status(400).json({
        success: false,
        message: 'Le nouveau mot de passe doit être différent de l\'ancien.',
        code:    'SAME_PASSWORD',
      });
    }

    // 5. Hachage du nouveau mot de passe
    const nouveauHash = await bcrypt.hash(nouveau_mot_de_passe, SALT_ROUNDS);

    // 6. Mise à jour en base
    await query(
      `UPDATE utilisateurs
       SET    mot_de_passe = ?,
              updated_at   = CURRENT_TIMESTAMP
       WHERE  id = ?`,
      [nouveauHash, req.user.id]
    );

    if (process.env.NODE_ENV === 'development') {
      console.log(`🔑  Mot de passe changé : utilisateur ID ${req.user.id} — ${new Date().toISOString()}`);
    }

    // 7. Réponse succès (sans nouveau token — le client doit se reconnecter)
    return res.status(200).json({
      success: true,
      message: 'Mot de passe modifié avec succès. Veuillez vous reconnecter.',
    });

  } catch (error) {
    console.error('❌  Erreur changePassword :', error.message);
    return res.status(500).json({
      success: false,
      message: 'Erreur interne du serveur.',
    });
  }
};
// =============================================================================
// Exports
// =============================================================================

module.exports = {
  login,
  getMe,
  changePassword,
};