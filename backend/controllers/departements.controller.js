// controllers/departements.controller.js
// CRUD complet pour la ressource Départements

const { validationResult } = require('express-validator');
const { query } = require('../config/db');

// =============================================================================
// GET /api/v1/departements
// =============================================================================
const getAll = async (req, res) => {
  try {
    const departements = await query(
      `SELECT
         d.id,
         d.nom_departement,
         d.code_departement,
         d.responsable,
         d.created_at,
         d.updated_at,
         COUNT(DISTINCT e.id)  AS nb_enseignants,
         COUNT(DISTINCT m.id)  AS nb_matieres
       FROM      departements d
       LEFT JOIN enseignants  e ON e.id_departement = d.id
       LEFT JOIN matieres     m ON m.id_departement = d.id
       GROUP BY d.id, d.nom_departement, d.code_departement, d.responsable, d.created_at, d.updated_at
       ORDER BY d.nom_departement ASC`
    );

    return res.status(200).json({
      success: true,
      count:   departements.length,
      data:    departements,
    });

  } catch (error) {
    console.error('❌  departements.getAll :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/departements/:id
// =============================================================================
const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

    // 1. Département
    const rows = await query(
      `SELECT id, nom_departement, code_departement, responsable, created_at, updated_at
       FROM departements WHERE id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Département introuvable (ID : ${id}).` });
    }

    // 2. Enseignants du département
    const enseignants = await query(
      `SELECT
         e.id,
         e.nom,
         e.prenom,
         CONCAT(e.prenom, ' ', e.nom) AS nom_complet,
         e.grade,
         e.statut,
         e.taux_horaire,
         e.heures_contrat
       FROM enseignants e
       WHERE e.id_departement = ?
       ORDER BY e.nom ASC, e.prenom ASC`,
      [id]
    );

    // 3. Matières du département (année active)
    const matieres = await query(
      `SELECT
         m.id,
         m.intitule_cours,
         m.filiere,
         m.niveau,
         m.volume_horaire_prevu,
         a.libelle AS annee_libelle,
         a.active  AS annee_active
       FROM   matieres           m
       JOIN   annees_academiques a ON a.id = m.id_annee
       WHERE  m.id_departement = ?
       ORDER BY a.active DESC, m.niveau ASC, m.intitule_cours ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...rows[0],
        nb_enseignants: enseignants.length,
        nb_matieres:    matieres.length,
        enseignants,
        matieres,
      },
    });

  } catch (error) {
    console.error('❌  departements.getById :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/departements
// =============================================================================
const create = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const { nom_departement, code_departement, responsable } = req.body;

  try {
    // Unicité du code
    const codeExiste = await query(
      'SELECT id FROM departements WHERE code_departement = ? LIMIT 1',
      [code_departement.trim().toUpperCase()]
    );
    if (codeExiste.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Le code département "${code_departement}" est déjà utilisé.`,
        code:    'CODE_DUPLICATE',
      });
    }

    const result = await query(
      `INSERT INTO departements (nom_departement, code_departement, responsable)
       VALUES (?, ?, ?)`,
      [nom_departement.trim(), code_departement.trim().toUpperCase(), responsable || null]
    );

    const created = await query(
      'SELECT * FROM departements WHERE id = ? LIMIT 1',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Département créé avec succès.',
      data:    created[0],
    });

  } catch (error) {
    console.error('❌  departements.create :', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Ce code département existe déjà.' });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/departements/:id
// =============================================================================
const update = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    const existing = await query('SELECT id FROM departements WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: `Département introuvable (ID : ${id}).` });
    }

    const allowedFields = ['nom_departement', 'code_departement', 'responsable'];
    const setClauses = [];
    const params     = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        let val = req.body[field];
        if (field === 'code_departement') val = val.trim().toUpperCase();
        setClauses.push(`${field} = ?`);
        params.push(val);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucun champ valide fourni pour la mise à jour.' });
    }

    params.push(id);
    await query(
      `UPDATE departements SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      params
    );

    const updated = await query('SELECT * FROM departements WHERE id = ? LIMIT 1', [id]);

    return res.status(200).json({ success: true, message: 'Département mis à jour avec succès.', data: updated[0] });

  } catch (error) {
    console.error('❌  departements.update :', error.message);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Ce code département existe déjà.' });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// DELETE /api/v1/departements/:id
// =============================================================================
const deleteDepartement = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    const existing = await query(
      'SELECT id, nom_departement FROM departements WHERE id = ? LIMIT 1',
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: `Département introuvable (ID : ${id}).` });
    }

    // Blocage si des enseignants ou matières sont rattachés
    const ensRows = await query('SELECT COUNT(*) AS nb FROM enseignants WHERE id_departement = ?', [id]);
    if (ensRows[0].nb > 0) {
      return res.status(409).json({
        success: false,
        message: `Impossible de supprimer : ${ensRows[0].nb} enseignant(s) rattaché(s) à ce département.`,
        code:    'HAS_ENSEIGNANTS',
      });
    }

    const matRows = await query('SELECT COUNT(*) AS nb FROM matieres WHERE id_departement = ?', [id]);
    if (matRows[0].nb > 0) {
      return res.status(409).json({
        success: false,
        message: `Impossible de supprimer : ${matRows[0].nb} matière(s) rattachée(s) à ce département.`,
        code:    'HAS_MATIERES',
      });
    }

    await query('DELETE FROM departements WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Département "${existing[0].nom_departement}" supprimé avec succès.`,
    });

  } catch (error) {
    console.error('❌  departements.delete :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

module.exports = { getAll, getById, create, update, delete: deleteDepartement };