// controllers/matieres.controller.js
// CRUD complet pour la ressource Matières

const { validationResult } = require('express-validator');
const { query, beginTransaction } = require('../config/db');

// =============================================================================
// GET /api/v1/matieres
// =============================================================================
const getAll = async (req, res) => {
  try {
    const { filiere, niveau, annee, departement } = req.query;

    const conditions = [];
    const params     = [];

    if (filiere) {
      conditions.push('m.filiere LIKE ?');
      params.push(`%${filiere.trim()}%`);
    }
    if (niveau) {
      conditions.push('m.niveau = ?');
      params.push(niveau);
    }
    if (annee) {
      const anneeId = parseInt(annee, 10);
      if (isNaN(anneeId)) {
        return res.status(400).json({ success: false, message: 'Le paramètre annee doit être un entier.' });
      }
      conditions.push('m.id_annee = ?');
      params.push(anneeId);
    }
    if (departement) {
      const deptId = parseInt(departement, 10);
      if (isNaN(deptId)) {
        return res.status(400).json({ success: false, message: 'Le paramètre departement doit être un entier.' });
      }
      conditions.push('m.id_departement = ?');
      params.push(deptId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const matieres = await query(
      `SELECT
         m.id,
         m.intitule_cours,
         m.filiere,
         m.niveau,
         m.volume_horaire_prevu,
         m.id_departement,
         m.id_annee,
         d.nom_departement,
         d.code_departement,
         a.libelle        AS annee_libelle,
         a.active         AS annee_active,
         (
           SELECT COUNT(*)
           FROM   enseignant_matiere em
           WHERE  em.id_matiere = m.id
         )                AS nb_enseignants,
         (
           SELECT COALESCE(SUM(h.duree), 0)
           FROM   heures_effectuees h
           WHERE  h.id_matiere = m.id
         )                AS heures_realisees
       FROM  matieres           m
       JOIN  departements       d ON d.id = m.id_departement
       JOIN  annees_academiques a ON a.id = m.id_annee
       ${whereClause}
       ORDER BY a.active DESC, m.niveau ASC, m.intitule_cours ASC`,
      params
    );

    return res.status(200).json({
      success: true,
      count:   matieres.length,
      data:    matieres,
    });

  } catch (error) {
    console.error('❌  matieres.getAll :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/matieres/:id
// =============================================================================
const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

    // 1. Matière avec département et année
    const rows = await query(
      `SELECT
         m.id,
         m.intitule_cours,
         m.filiere,
         m.niveau,
         m.volume_horaire_prevu,
         m.id_departement,
         m.id_annee,
         d.nom_departement,
         d.code_departement,
         a.libelle  AS annee_libelle,
         a.active   AS annee_active,
         m.created_at,
         m.updated_at
       FROM  matieres           m
       JOIN  departements       d ON d.id = m.id_departement
       JOIN  annees_academiques a ON a.id = m.id_annee
       WHERE m.id = ?
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Matière introuvable (ID : ${id}).` });
    }

    // 2. Enseignants affectés à cette matière
    const enseignants = await query(
      `SELECT
         e.id,
         e.nom,
         e.prenom,
         CONCAT(e.prenom, ' ', e.nom) AS nom_complet,
         e.grade,
         e.statut,
         d.nom_departement
       FROM   enseignant_matiere em
       JOIN   enseignants        e  ON e.id = em.id_enseignant
       JOIN   departements       d  ON d.id = e.id_departement
       WHERE  em.id_matiere = ?
       ORDER BY e.nom ASC, e.prenom ASC`,
      [id]
    );

    // 3. Statistiques des heures effectuées pour cette matière
    const statsRows = await query(
      `SELECT
         COUNT(*)                                                        AS nb_seances,
         COALESCE(SUM(duree), 0)                                        AS total_heures,
         COALESCE(SUM(CASE WHEN type_heure='CM' THEN duree ELSE 0 END), 0) AS cm,
         COALESCE(SUM(CASE WHEN type_heure='TD' THEN duree ELSE 0 END), 0) AS td,
         COALESCE(SUM(CASE WHEN type_heure='TP' THEN duree ELSE 0 END), 0) AS tp
       FROM heures_effectuees
       WHERE id_matiere = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...rows[0],
        enseignants,
        stats_heures: statsRows[0],
      },
    });

  } catch (error) {
    console.error('❌  matieres.getById :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/matieres
// =============================================================================
const create = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const { intitule_cours, filiere, niveau, volume_horaire_prevu, id_departement, id_annee } = req.body;

  try {
    // Vérifications d'existence FK
    const dept = await query('SELECT id FROM departements WHERE id = ? LIMIT 1', [id_departement]);
    if (dept.length === 0) {
      return res.status(400).json({ success: false, message: `Département ID ${id_departement} introuvable.` });
    }

    const annee = await query('SELECT id FROM annees_academiques WHERE id = ? LIMIT 1', [id_annee]);
    if (annee.length === 0) {
      return res.status(400).json({ success: false, message: `Année académique ID ${id_annee} introuvable.` });
    }

    const result = await query(
      `INSERT INTO matieres (intitule_cours, filiere, niveau, volume_horaire_prevu, id_departement, id_annee)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [intitule_cours.trim(), filiere.trim(), niveau, volume_horaire_prevu, id_departement, id_annee]
    );

    const created = await query(
      `SELECT m.*, d.nom_departement, a.libelle AS annee_libelle
       FROM matieres m
       JOIN departements d ON d.id = m.id_departement
       JOIN annees_academiques a ON a.id = m.id_annee
       WHERE m.id = ? LIMIT 1`,
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Matière créée avec succès.',
      data:    created[0],
    });

  } catch (error) {
    console.error('❌  matieres.create :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/matieres/:id
// =============================================================================
const update = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    const existing = await query('SELECT id FROM matieres WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: `Matière introuvable (ID : ${id}).` });
    }

    const allowedFields = ['intitule_cours', 'filiere', 'niveau', 'volume_horaire_prevu', 'id_departement', 'id_annee'];
    const setClauses = [];
    const params     = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        setClauses.push(`${field} = ?`);
        params.push(req.body[field]);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucun champ valide fourni pour la mise à jour.' });
    }

    params.push(id);
    await query(
      `UPDATE matieres SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      params
    );

    const updated = await query(
      `SELECT m.*, d.nom_departement, a.libelle AS annee_libelle
       FROM matieres m
       JOIN departements d ON d.id = m.id_departement
       JOIN annees_academiques a ON a.id = m.id_annee
       WHERE m.id = ? LIMIT 1`,
      [id]
    );

    return res.status(200).json({ success: true, message: 'Matière mise à jour avec succès.', data: updated[0] });

  } catch (error) {
    console.error('❌  matieres.update :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// DELETE /api/v1/matieres/:id
// =============================================================================
const deleteMatiere = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    const existing = await query('SELECT id, intitule_cours FROM matieres WHERE id = ? LIMIT 1', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: `Matière introuvable (ID : ${id}).` });
    }

    // Vérification : aucune heure liée
    const heuresRows = await query(
      'SELECT COUNT(*) AS nb FROM heures_effectuees WHERE id_matiere = ?',
      [id]
    );
    if (heuresRows[0].nb > 0) {
      return res.status(409).json({
        success: false,
        message: `Impossible de supprimer : ${heuresRows[0].nb} heure(s) enregistrée(s) pour cette matière.`,
        code:    'HAS_HEURES',
        detail:  { nb_heures: heuresRows[0].nb },
      });
    }

    // Suppression des affectations enseignants
    await query('DELETE FROM enseignant_matiere WHERE id_matiere = ?', [id]);
    await query('DELETE FROM matieres WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Matière "${existing[0].intitule_cours}" supprimée avec succès.`,
    });

  } catch (error) {
    console.error('❌  matieres.delete :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/matieres/:id/enseignants
// =============================================================================
const assignerEnseignant = async (req, res) => {
  const id_matiere = parseInt(req.params.id, 10);
  const { id_enseignant } = req.body;

  if (isNaN(id_matiere)) return res.status(400).json({ success: false, message: 'ID matière invalide.' });
  if (!id_enseignant || isNaN(parseInt(id_enseignant, 10))) {
    return res.status(400).json({ success: false, message: 'id_enseignant est requis et doit être un entier.' });
  }

  const enseignantId = parseInt(id_enseignant, 10);

  try {
    // Vérifications d'existence
    const matiere = await query('SELECT id FROM matieres WHERE id = ? LIMIT 1', [id_matiere]);
    if (matiere.length === 0) {
      return res.status(404).json({ success: false, message: `Matière introuvable (ID : ${id_matiere}).` });
    }

    const enseignant = await query('SELECT id FROM enseignants WHERE id = ? LIMIT 1', [enseignantId]);
    if (enseignant.length === 0) {
      return res.status(404).json({ success: false, message: `Enseignant introuvable (ID : ${enseignantId}).` });
    }

    // Vérification doublon
    const doublon = await query(
      'SELECT 1 FROM enseignant_matiere WHERE id_enseignant = ? AND id_matiere = ? LIMIT 1',
      [enseignantId, id_matiere]
    );
    if (doublon.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cet enseignant est déjà affecté à cette matière.',
        code:    'ALREADY_ASSIGNED',
      });
    }

    await query(
      'INSERT INTO enseignant_matiere (id_enseignant, id_matiere) VALUES (?, ?)',
      [enseignantId, id_matiere]
    );

    return res.status(201).json({
      success: true,
      message: 'Enseignant affecté à la matière avec succès.',
      data:    { id_enseignant: enseignantId, id_matiere },
    });

  } catch (error) {
    console.error('❌  matieres.assignerEnseignant :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// DELETE /api/v1/matieres/:id/enseignants/:enseignantId
// =============================================================================
const retirerEnseignant = async (req, res) => {
  const id_matiere   = parseInt(req.params.id, 10);
  const id_enseignant = parseInt(req.params.enseignantId, 10);

  if (isNaN(id_matiere) || isNaN(id_enseignant)) {
    return res.status(400).json({ success: false, message: 'IDs invalides.' });
  }

  try {
    const affectation = await query(
      'SELECT 1 FROM enseignant_matiere WHERE id_enseignant = ? AND id_matiere = ? LIMIT 1',
      [id_enseignant, id_matiere]
    );
    if (affectation.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Affectation introuvable pour cet enseignant et cette matière.',
      });
    }

    await query(
      'DELETE FROM enseignant_matiere WHERE id_enseignant = ? AND id_matiere = ?',
      [id_enseignant, id_matiere]
    );

    return res.status(200).json({
      success: true,
      message: 'Enseignant retiré de la matière avec succès.',
    });

  } catch (error) {
    console.error('❌  matieres.retirerEnseignant :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

module.exports = { getAll, getById, create, update, delete: deleteMatiere, assignerEnseignant, retirerEnseignant };