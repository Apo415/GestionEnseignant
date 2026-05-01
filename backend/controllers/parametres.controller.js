// controllers/parametres.controller.js
// Gestion des coefficients d'équivalence CM/TD/TP par année académique

const { validationResult } = require('express-validator');
const { query } = require('../config/db');

const TYPES_VALIDES = ['CM', 'TD', 'TP'];

// =============================================================================
// GET /api/v1/annees/:anneeId/parametres
// Retourne les 3 coefficients d'équivalence pour une année donnée
// =============================================================================
const getByAnnee = async (req, res) => {
  try {
    const anneeId = parseInt(req.params.anneeId, 10);
    if (isNaN(anneeId)) return res.status(400).json({ success: false, message: 'ID année invalide.' });

    // Vérification existence de l'année
    const anneeRows = await query(
      'SELECT id, libelle, active FROM annees_academiques WHERE id = ? LIMIT 1',
      [anneeId]
    );
    if (anneeRows.length === 0) {
      return res.status(404).json({ success: false, message: `Année académique introuvable (ID : ${anneeId}).` });
    }

    const coefficients = await query(
      `SELECT
         id,
         type_heure,
         coefficient,
         id_annee,
         created_at,
         updated_at
       FROM   parametres_equivalence
       WHERE  id_annee = ?
       ORDER BY FIELD(type_heure, 'CM', 'TD', 'TP')`,
      [anneeId]
    );

    // Construire un objet clé/valeur pour faciliter l'usage côté front
    const map = {};
    TYPES_VALIDES.forEach(type => { map[type] = null; });
    coefficients.forEach(c => { map[c.type_heure] = Number(c.coefficient); });

    return res.status(200).json({
      success: true,
      data: {
        annee:        anneeRows[0],
        coefficients,
        map,               // { CM: 1.5, TD: 1.0, TP: 0.75 }
        tous_definis: coefficients.length === 3,
      },
    });

  } catch (error) {
    console.error('❌  parametres.getByAnnee :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/annees/:anneeId/parametres
// INSERT ... ON DUPLICATE KEY UPDATE — crée ou met à jour un coefficient
// Accepte un tableau de coefficients ou un seul objet
// Corps : { type_heure, coefficient } OU [{ type_heure, coefficient }, ...]
// =============================================================================
const upsert = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const anneeId = parseInt(req.params.anneeId, 10);
  if (isNaN(anneeId)) return res.status(400).json({ success: false, message: 'ID année invalide.' });

  try {
    // Vérification existence de l'année
    const anneeRows = await query(
      'SELECT id, libelle FROM annees_academiques WHERE id = ? LIMIT 1',
      [anneeId]
    );
    if (anneeRows.length === 0) {
      return res.status(404).json({ success: false, message: `Année académique introuvable (ID : ${anneeId}).` });
    }

    // Normalisation : accepter un objet unique ou un tableau
    const items = Array.isArray(req.body) ? req.body : [req.body];

    if (items.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucun coefficient fourni.' });
    }

    // Validation de chaque item
    const erreurs = [];
    items.forEach((item, idx) => {
      if (!item.type_heure || !TYPES_VALIDES.includes(item.type_heure)) {
        erreurs.push(`Item ${idx + 1} : type_heure invalide (valeurs : CM, TD, TP).`);
      }
      if (item.coefficient === undefined || isNaN(parseFloat(item.coefficient)) || parseFloat(item.coefficient) <= 0) {
        erreurs.push(`Item ${idx + 1} : coefficient doit être un nombre positif.`);
      }
    });

    if (erreurs.length > 0) {
      return res.status(400).json({ success: false, message: 'Données invalides.', errors: erreurs });
    }

    // Upsert de chaque coefficient via INSERT ... ON DUPLICATE KEY UPDATE
    // La contrainte UNIQUE KEY uk_type_annee (type_heure, id_annee) gère les doublons
    const resultats = [];
    for (const item of items) {
      await query(
        `INSERT INTO parametres_equivalence (type_heure, coefficient, id_annee)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           coefficient = VALUES(coefficient),
           updated_at  = CURRENT_TIMESTAMP`,
        [item.type_heure, parseFloat(item.coefficient), anneeId]
      );

      // Récupérer la valeur mise à jour
      const updated = await query(
        `SELECT id, type_heure, coefficient, id_annee, updated_at
         FROM   parametres_equivalence
         WHERE  type_heure = ? AND id_annee = ?
         LIMIT 1`,
        [item.type_heure, anneeId]
      );
      if (updated[0]) resultats.push(updated[0]);
    }

    return res.status(200).json({
      success: true,
      message: `${resultats.length} coefficient(s) mis à jour pour l'année "${anneeRows[0].libelle}".`,
      data:    resultats,
    });

  } catch (error) {
    console.error('❌  parametres.upsert :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

module.exports = { getByAnnee, upsert };