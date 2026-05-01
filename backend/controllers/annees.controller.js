// controllers/annees.controller.js
// Gestion des années académiques

const { validationResult } = require('express-validator');
const { query, beginTransaction } = require('../config/db');

// =============================================================================
// GET /api/v1/annees
// =============================================================================
const getAll = async (req, res) => {
  try {
    const annees = await query(
      `SELECT
         a.id,
         a.libelle,
         a.date_debut,
         a.date_fin,
         a.active,
         COUNT(DISTINCT m.id)  AS nb_matieres,
         COUNT(DISTINCT h.id)  AS nb_seances,
         COALESCE(SUM(h.duree), 0) AS total_heures_saisies
       FROM      annees_academiques a
       LEFT JOIN matieres           m ON m.id_annee = a.id
       LEFT JOIN heures_effectuees  h ON h.id_annee = a.id
       GROUP BY a.id, a.libelle, a.date_debut, a.date_fin, a.active
       ORDER BY a.date_debut DESC`
    );

    return res.status(200).json({
      success: true,
      count:   annees.length,
      data:    annees,
    });

  } catch (error) {
    console.error('❌  annees.getAll :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/annees/active
// =============================================================================
const getActive = async (req, res) => {
  try {
    const rows = await query(
      `SELECT
         a.id,
         a.libelle,
         a.date_debut,
         a.date_fin,
         a.active
       FROM annees_academiques a
       WHERE a.active = 1
       LIMIT 1`
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Aucune année académique active trouvée.',
        code:    'NO_ACTIVE_YEAR',
      });
    }

    const annee = rows[0];
    const coefficientsRows = await query(
      `SELECT type_heure, coefficient
       FROM parametres_equivalence
       WHERE id_annee = ?
       ORDER BY FIELD(type_heure, 'CM', 'TD', 'TP')`,
      [annee.id]
    );
    annee.coefficients = coefficientsRows.map((row) => ({
      type_heure: row.type_heure,
      coefficient: Number(row.coefficient),
    }));

    return res.status(200).json({
      success: true,
      data:    annee,
    });

  } catch (error) {
    console.error('❌  annees.getActive :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/annees/:id
// =============================================================================
const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

    const rows = await query(
      `SELECT
         a.id,
         a.libelle,
         a.date_debut,
         a.date_fin,
         a.active,
         COUNT(DISTINCT m.id)     AS nb_matieres,
         COUNT(DISTINCT h.id)     AS nb_seances,
         COALESCE(SUM(h.duree), 0) AS total_heures_saisies
       FROM      annees_academiques a
       LEFT JOIN matieres          m ON m.id_annee = a.id
       LEFT JOIN heures_effectuees h ON h.id_annee = a.id
       WHERE a.id = ?
       GROUP BY a.id, a.libelle, a.date_debut, a.date_fin, a.active
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Année académique introuvable (ID : ${id}).` });
    }

    // Coefficients d'équivalence associés
    const coefficients = await query(
      `SELECT type_heure, coefficient
       FROM   parametres_equivalence
       WHERE  id_annee = ?
       ORDER BY FIELD(type_heure, 'CM', 'TD', 'TP')`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...rows[0],
        coefficients,
      },
    });

  } catch (error) {
    console.error('❌  annees.getById :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/annees
// =============================================================================
const create = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const { libelle, date_debut, date_fin, active = false } = req.body;

  try {
    // Vérification unicité du libellé
    const libelleExiste = await query(
      'SELECT id FROM annees_academiques WHERE libelle = ? LIMIT 1',
      [libelle.trim()]
    );
    if (libelleExiste.length > 0) {
      return res.status(409).json({
        success: false,
        message: `L'année académique "${libelle}" existe déjà.`,
        code:    'LABEL_DUPLICATE',
      });
    }

    // Si on crée l'année comme active, désactiver les autres via transaction
    if (active) {
      const connection = await beginTransaction();
      try {
        await connection.execute('UPDATE annees_academiques SET active = 0', []);
        const [result] = await connection.execute(
          `INSERT INTO annees_academiques (libelle, date_debut, date_fin, active) VALUES (?, ?, ?, 1)`,
          [libelle.trim(), date_debut, date_fin]
        );
        await connection.commit();
        connection.release();

        const created = await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [result.insertId]);
        return res.status(201).json({ success: true, message: 'Année académique créée et activée.', data: created[0] });

      } catch (err) {
        await connection.rollback();
        connection.release();
        throw err;
      }
    }

    // Création simple sans activation
    const result = await query(
      `INSERT INTO annees_academiques (libelle, date_debut, date_fin, active) VALUES (?, ?, ?, 0)`,
      [libelle.trim(), date_debut, date_fin]
    );

    const created = await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Année académique créée avec succès.',
      data:    created[0],
    });

  } catch (error) {
    console.error('❌  annees.create :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PATCH /api/v1/annees/:id/set-active
// Transaction MySQL garantissant qu'une seule année est active à tout moment
// =============================================================================
const setActive = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  // Ouverture de la transaction
  const connection = await beginTransaction();

  try {
    // 1. Vérification existence de l'année cible
    const [rows] = await connection.execute(
      'SELECT id, libelle, active FROM annees_academiques WHERE id = ? LIMIT 1',
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ success: false, message: `Année académique introuvable (ID : ${id}).` });
    }

    const annee = rows[0];

    if (annee.active) {
      await connection.rollback();
      connection.release();
      return res.status(400).json({
        success: false,
        message: `L'année "${annee.libelle}" est déjà l'année active.`,
        code:    'ALREADY_ACTIVE',
      });
    }

    // 2. Désactiver TOUTES les années (atomique)
    await connection.execute(
      'UPDATE annees_academiques SET active = 0 WHERE active = 1',
      []
    );

    // 3. Activer l'année cible
    await connection.execute(
      'UPDATE annees_academiques SET active = 1 WHERE id = ?',
      [id]
    );

    // 4. Valider la transaction
    await connection.commit();
    connection.release();

    console.log(`📅  Année active changée → "${annee.libelle}" (ID : ${id}) par utilisateur ID ${req.user.id}`);

    // 5. Récupérer l'année mise à jour pour la réponse
    const updated = await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [id]);

    return res.status(200).json({
      success: true,
      message: `L'année "${annee.libelle}" est maintenant l'année active.`,
      data:    updated[0],
    });

  } catch (error) {
    // Annulation de la transaction en cas d'erreur
    await connection.rollback();
    connection.release();
    console.error('❌  annees.setActive :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

module.exports = { getAll, getActive, getById, create, setActive };