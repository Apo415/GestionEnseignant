// controllers/utilisateurs.controller.js
// ─────────────────────────────────────────────────────────────────────────────
// Gestion des comptes utilisateurs — accès admin uniquement
// ─────────────────────────────────────────────────────────────────────────────

const bcrypt               = require('bcrypt');
const { validationResult } = require('express-validator');
const { query, beginTransaction } = require('../config/db');
const { logAction }        = require('../middlewares/logger.middleware');

const SALT_ROUNDS = 10;

// =============================================================================
// HELPER PRIVÉ : générateur de mot de passe temporaire
// =============================================================================
const genererMotDePasseTemp = () => {
  const chars    = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#!';
  const longueur = 12;
  let mdp        = '';

  // Garantir au moins 1 majuscule, 1 chiffre, 1 spécial
  mdp += 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)];
  mdp += '23456789'[Math.floor(Math.random() * 8)];
  mdp += '@#!'[Math.floor(Math.random() * 3)];

  for (let i = 3; i < longueur; i++) {
    mdp += chars[Math.floor(Math.random() * chars.length)];
  }

  // Mélanger pour éviter que les caractères obligatoires soient toujours en tête
  return mdp.split('').sort(() => Math.random() - 0.5).join('');
};

/** Formate un utilisateur sans son mot de passe */
const formatUser = (u) => ({
  id:          u.id,
  login:       u.login,
  role:        u.role,
  nom_complet: u.nom_complet,
  email:       u.email,
  actif:       Boolean(u.actif),
  created_at:  u.created_at,
  updated_at:  u.updated_at,
});

// =============================================================================
// GET /api/v1/utilisateurs
// Query : role, actif, search, created_from, created_to (AAAA-MM-JJ, filtrent DATE(created_at))
// =============================================================================
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const parseCreatedBoundary = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return { ok: true, value: null };
  const s = String(v).trim();
  if (!ISO_DATE.test(s)) return { ok: false, message: 'created_from / created_to : format AAAA-MM-JJ attendu.' };
  return { ok: true, value: s };
};

const getAll = async (req, res) => {
  try {
    const { role, actif, search, created_from, created_to } = req.query;

    const conditions = [];
    const params     = [];

    const fromP = parseCreatedBoundary(created_from);
    if (!fromP.ok) return res.status(400).json({ success: false, message: fromP.message });
    const toP = parseCreatedBoundary(created_to);
    if (!toP.ok) return res.status(400).json({ success: false, message: toP.message });

    if (role) {
      if (!['admin', 'rh', 'enseignant'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Rôle invalide.' });
      }
      conditions.push('u.role = ?');
      params.push(role);
    }

    if (actif !== undefined) {
      conditions.push('u.actif = ?');
      params.push(actif === 'true' || actif === '1' ? 1 : 0);
    }

    if (search) {
      conditions.push('(u.nom_complet LIKE ? OR u.login LIKE ? OR u.email LIKE ?)');
      const t = `%${search.trim()}%`;
      params.push(t, t, t);
    }

    if (fromP.value) {
      conditions.push('DATE(u.created_at) >= ?');
      params.push(fromP.value);
    }
    if (toP.value) {
      conditions.push('DATE(u.created_at) <= ?');
      params.push(toP.value);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const utilisateurs = await query(
      `SELECT
         u.id, u.login, u.role, u.nom_complet, u.email, u.actif,
         u.created_at, u.updated_at,
         -- Profil enseignant lié (si rôle enseignant)
         e.id          AS enseignant_id,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         d.nom_departement
       FROM      utilisateurs u
       LEFT JOIN enseignants  e ON e.id_utilisateur = u.id
       LEFT JOIN departements d ON d.id = e.id_departement
       ${where}
       ORDER BY u.role ASC, u.nom_complet ASC`,
      params
    );

    return res.status(200).json({
      success: true,
      count:   utilisateurs.length,
      data:    utilisateurs.map(u => ({
        ...formatUser(u),
        enseignant: u.enseignant_id
          ? { id: u.enseignant_id, nom: u.enseignant_nom, departement: u.nom_departement }
          : null,
      })),
    });

  } catch (error) {
    console.error('❌  utilisateurs.getAll :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/utilisateurs/:id
// =============================================================================
const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

    const rows = await query(
      `SELECT
         u.id, u.login, u.role, u.nom_complet, u.email, u.actif,
         u.created_at, u.updated_at,
         e.id AS enseignant_id, e.nom, e.prenom, e.grade, e.statut,
         d.nom_departement
       FROM      utilisateurs u
       LEFT JOIN enseignants  e ON e.id_utilisateur = u.id
       LEFT JOIN departements d ON d.id = e.id_departement
       WHERE u.id = ? LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Utilisateur introuvable (ID : ${id}).` });
    }

    const u = rows[0];
    return res.status(200).json({
      success: true,
      data: {
        ...formatUser(u),
        enseignant: u.enseignant_id
          ? { id: u.enseignant_id, nom: u.nom, prenom: u.prenom, grade: u.grade, statut: u.statut, departement: u.nom_departement }
          : null,
      },
    });

  } catch (error) {
    console.error('❌  utilisateurs.getById :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/utilisateurs
// =============================================================================
const create = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const { login, mot_de_passe, role, nom_complet, email, id_enseignant } = req.body;

  const connection = await beginTransaction();

  try {
    // 1. Unicité login + email
    const doublon = await query(
      'SELECT id, login, email FROM utilisateurs WHERE login = ? OR email = ? LIMIT 1',
      [login.trim(), email.trim()]
    );
    if (doublon.length > 0) {
      await connection.rollback(); connection.release();
      const champ = doublon[0].login === login.trim() ? 'login' : 'email';
      return res.status(409).json({
        success: false,
        message: `Ce ${champ} est déjà utilisé.`,
        code:    'DUPLICATE_' + champ.toUpperCase(),
      });
    }

    // 2. Si rôle enseignant, vérifier id_enseignant
    if (role === 'enseignant') {
      if (!id_enseignant) {
        await connection.rollback(); connection.release();
        return res.status(400).json({
          success: false,
          message: 'Un id_enseignant est obligatoire pour le rôle "enseignant".',
          code:    'ENSEIGNANT_ID_REQUIRED',
        });
      }

      const ensRows = await query(
        'SELECT id, id_utilisateur FROM enseignants WHERE id = ? LIMIT 1',
        [parseInt(id_enseignant, 10)]
      );
      if (ensRows.length === 0) {
        await connection.rollback(); connection.release();
        return res.status(400).json({ success: false, message: `Enseignant ID ${id_enseignant} introuvable.` });
      }
      if (ensRows[0].id_utilisateur) {
        await connection.rollback(); connection.release();
        return res.status(409).json({
          success: false,
          message: 'Cet enseignant a déjà un compte utilisateur associé.',
          code:    'ENSEIGNANT_ALREADY_LINKED',
        });
      }
    }

    // 3. Hachage du mot de passe
    const hash = await bcrypt.hash(mot_de_passe, SALT_ROUNDS);

    // 4. Création de l'utilisateur
    const [result] = await connection.execute(
      `INSERT INTO utilisateurs (login, mot_de_passe, role, nom_complet, email, actif)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [login.trim(), hash, role, nom_complet.trim(), email.trim()]
    );
    const newUserId = result.insertId;
    const { sendNewUser } = require('../utils/emailNotification');
    await sendNewUser(email, login, mot_de_passe, role, nom_complet);

    // 5. Si rôle enseignant, lier l'enseignant
    if (role === 'enseignant' && id_enseignant) {
      await connection.execute(
        'UPDATE enseignants SET id_utilisateur = ? WHERE id = ?',
        [newUserId, parseInt(id_enseignant, 10)]
      );
    }

    await connection.commit();
    connection.release();

    // 6. Log de l'action
    await logAction(
      req.user.id, 'CREATE_USER', 'utilisateurs', newUserId,
      { login, role, nom_complet, id_enseignant: id_enseignant || null },
      req.ip
    );

    // 7. Récupérer l'utilisateur créé
    const created = await query(
      `SELECT u.*, e.id AS eid FROM utilisateurs u
       LEFT JOIN enseignants e ON e.id_utilisateur = u.id
       WHERE u.id = ? LIMIT 1`,
      [newUserId]
    );

    return res.status(201).json({
      success: true,
      message: `Compte utilisateur créé pour ${nom_complet}.`,
      data:    formatUser(created[0]),
    });

  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('❌  utilisateurs.create :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/utilisateurs/:id
// Modifie : role, nom_complet, email, actif (pas le mot de passe)
// =============================================================================
const update = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    const existing = await query('SELECT id, role FROM utilisateurs WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: `Utilisateur introuvable (ID : ${id}).` });
    }

    // Empêcher un admin de se désactiver lui-même
    if (req.user.id === id && req.body.actif === false) {
      return res.status(400).json({
        success: false,
        message: 'Vous ne pouvez pas désactiver votre propre compte.',
        code:    'SELF_DEACTIVATION',
      });
    }

    const allowedFields = ['role', 'nom_complet', 'email', 'actif'];
    const setClauses    = [];
    const params        = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        setClauses.push(`${field} = ?`);
        params.push(field === 'actif' ? (req.body[field] ? 1 : 0) : req.body[field]);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucun champ valide fourni.' });
    }

    params.push(id);
    await query(
      `UPDATE utilisateurs SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      params
    );

    await logAction(
      req.user.id, 'UPDATE_USER', 'utilisateurs', id,
      { champs_modifies: Object.keys(req.body).filter(k => allowedFields.includes(k)) },
      req.ip
    );

    const updated = await query('SELECT * FROM utilisateurs WHERE id = ? LIMIT 1', [id]);
    return res.status(200).json({
      success: true,
      message: 'Utilisateur mis à jour avec succès.',
      data:    formatUser(updated[0]),
    });

  } catch (error) {
    console.error('❌  utilisateurs.update :', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Cet email est déjà utilisé par un autre compte.' });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/utilisateurs/:id/reset-password
// Génère un mot de passe temporaire, retourné en clair UNE SEULE FOIS
// =============================================================================
const resetPassword = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    const rows = await query(
      'SELECT id, login, nom_complet FROM utilisateurs WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Utilisateur introuvable (ID : ${id}).` });
    }

    const user    = rows[0];
    const mdpTemp = genererMotDePasseTemp();
    const hash    = await bcrypt.hash(mdpTemp, SALT_ROUNDS);

    await query(
      'UPDATE utilisateurs SET mot_de_passe = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hash, id]
    );

    await logAction(
      req.user.id, 'RESET_PASSWORD', 'utilisateurs', id,
      { cible_login: user.login },
      req.ip
    );

    console.log(`🔑  Reset password — ${user.nom_complet} (ID: ${id}) — Par: ${req.user.nom_complet}`);

    // Le mot de passe est retourné EN CLAIR une seule fois — à communiquer à l'utilisateur
    return res.status(200).json({
      success: true,
      message: `Mot de passe réinitialisé pour ${user.nom_complet}. Communiquez-le de façon sécurisée.`,
      data: {
        id:              user.id,
        login:           user.login,
        nom_complet:     user.nom_complet,
        mot_de_passe_temp: mdpTemp,   // Retourné EN CLAIR une seule fois
        avertissement:   'Ce mot de passe ne sera plus affiché. L\'utilisateur devra le changer à sa prochaine connexion.',
      },
    });

  } catch (error) {
    console.error('❌  utilisateurs.resetPassword :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// DELETE /api/v1/utilisateurs/:id
// Désactivation logique (actif = false) — pas de suppression physique
// =============================================================================
const deleteUtilisateur = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    // Protection : un admin ne peut pas se désactiver lui-même
    if (req.user.id === id) {
      return res.status(400).json({
        success: false,
        message: 'Vous ne pouvez pas désactiver votre propre compte.',
        code:    'SELF_DEACTIVATION',
      });
    }

    const rows = await query(
      'SELECT id, login, nom_complet, actif FROM utilisateurs WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Utilisateur introuvable (ID : ${id}).` });
    }

    if (!rows[0].actif) {
      return res.status(400).json({
        success: false,
        message: `Le compte de ${rows[0].nom_complet} est déjà désactivé.`,
        code:    'ALREADY_INACTIVE',
      });
    }

    // Désactivation logique uniquement (pas de DELETE FROM)
    await query(
      'UPDATE utilisateurs SET actif = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [id]
    );

    await logAction(
      req.user.id, 'DEACTIVATE_USER', 'utilisateurs', id,
      { login: rows[0].login, nom_complet: rows[0].nom_complet },
      req.ip
    );

    console.log(`🚫  Compte désactivé — ${rows[0].nom_complet} (${rows[0].login}) — Par: ${req.user.nom_complet}`);

    return res.status(200).json({
      success: true,
      message: `Le compte de ${rows[0].nom_complet} a été désactivé. Les données sont conservées.`,
    });

  } catch (error) {
    console.error('❌  utilisateurs.delete :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/utilisateurs/logs — consultation des logs d'actions
// =============================================================================
const getLogs = async (req, res) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1',  10));
    const limit  = Math.min(100, parseInt(req.query.limit || '50', 10));
    const offset = (page - 1) * limit;

    const { action, ressource, utilisateur } = req.query;

    const conditions = [];
    const params     = [];

    if (action) { conditions.push('l.action = ?'); params.push(action.toUpperCase()); }
    if (ressource) { conditions.push('l.ressource = ?'); params.push(ressource); }
    if (utilisateur) {
      const uid = parseInt(utilisateur, 10);
      if (!isNaN(uid)) { conditions.push('l.utilisateur_id = ?'); params.push(uid); }
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows = await query(`SELECT COUNT(*) AS total FROM logs_actions l ${where}`, params);
    const total     = countRows[0].total;

    const logs = await query(
      `SELECT
         l.id, l.action, l.ressource, l.ressource_id,
         l.details, l.ip_address, l.created_at,
         u.nom_complet AS utilisateur_nom,
         u.login       AS utilisateur_login,
         u.role        AS utilisateur_role
       FROM      logs_actions l
       LEFT JOIN utilisateurs u ON u.id = l.utilisateur_id
       ${where}
       ORDER BY l.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.status(200).json({
      success: true,
      data:    logs,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });

  } catch (error) {
    console.error('❌  utilisateurs.getLogs :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

module.exports = { getAll, getById, create, update, resetPassword, delete: deleteUtilisateur, getLogs };