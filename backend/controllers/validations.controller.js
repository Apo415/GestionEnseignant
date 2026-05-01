// controllers/validations.controller.js
// ─────────────────────────────────────────────────────────────────────────────
// Workflow de validation des heures par la RH
// Endpoints pour valider/rejeter les séances et gérer le statut de paiement
// ─────────────────────────────────────────────────────────────────────────────

const { validationResult } = require('express-validator');
const { query, beginTransaction } = require('../config/db');
const { logAction, ACTIONS } = require('../middlewares/logger.middleware');

// =============================================================================
// HELPER PRIVÉ : Calculer et mettre à jour le statut de paiement
// Appelé après chaque validation/rejet d'heure
// =============================================================================
const updatePaymentStatus = async (idEnseignant, idAnnee) => {
  try {
    // 1. Récupérer enseignant et ses paramètres
    const ensRows = await query(
      'SELECT heures_contrat, taux_horaire FROM enseignants WHERE id = ? LIMIT 1',
      [idEnseignant]
    );
    if (ensRows.length === 0) return;
    const ens = ensRows[0];

    // 2. Calculer heures validées avec coefficients
    const statsValidees = await query(
      `SELECT
         COUNT(DISTINCT h.id) as nb_seances,
         COALESCE(SUM(
           h.duree * (
             SELECT pe.coefficient
             FROM parametres_equivalence pe
             WHERE pe.type_heure = h.type_heure AND pe.id_annee = h.id_annee
             LIMIT 1
           )
         ), 0) as total_equiv_validees
       FROM heures_effectuees h
       WHERE h.id_enseignant = ? AND h.id_annee = ? AND h.statut_validation = 'validé'`,
      [idEnseignant, idAnnee]
    );

    const nbSeances = statsValidees[0]?.nb_seances || 0;
    const totalEquivValidees = Number(statsValidees[0]?.total_equiv_validees) || 0;

    // 3. Calculer heures complémentaires = MAX(0, validées - contrat)
    const heuresCompl = Math.max(0, totalEquivValidees - Number(ens.heures_contrat));

    // 4. Calculer montant = heures_compl × taux_horaire
    const montantTotal = heuresCompl * Number(ens.taux_horaire);

    // 5. UPSERT dans table paiements avec status 'en_attente' (reste RH à valider)
    await query(
      `INSERT INTO paiements
         (id_enseignant, id_annee, statut, montant_total, heures_complementaires, nombre_seances_validees)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         montant_total = ?,
         heures_complementaires = ?,
         nombre_seances_validees = ?,
         updated_at = CURRENT_TIMESTAMP`,
      [
        idEnseignant,
        idAnnee,
        'en_attente',
        montantTotal,
        heuresCompl,
        nbSeances,
        montantTotal,
        heuresCompl,
        nbSeances,
      ]
    );

  } catch (error) {
    console.error('❌ updatePaymentStatus:', error.message);
    throw error;
  }
};

// =============================================================================
// GET /api/v1/validations
// Liste paginée des heures en attente de validation (RH/Admin)
// =============================================================================
const getHeuresEnAttente = async (req, res) => {
  try {
    const { enseignant, annee, page = '1', limit = '20' } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ["h.statut_validation = 'en_attente'"];
    const params = [];

    // Filtres optionnels
    if (enseignant) {
      const ensId = parseInt(enseignant, 10);
      if (!isNaN(ensId)) {
        conditions.push('h.id_enseignant = ?');
        params.push(ensId);
      }
    }

    if (annee) {
      const anneeId = parseInt(annee, 10);
      if (!isNaN(anneeId)) {
        conditions.push('h.id_annee = ?');
        params.push(anneeId);
      }
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    // Pagination
    const countRows = await query(
      `SELECT COUNT(*) AS total FROM heures_effectuees h ${whereClause}`,
      params
    );
    const total = countRows[0].total;
    const totalPages = Math.ceil(total / limitNum);

    // Données paginées
    const data = await query(
      `SELECT
         h.id,
         h.date_cours,
         h.heure_debut,
         h.heure_fin,
         h.type_heure,
         h.duree,
         h.salle,
         h.observations,
         h.date_saisie,
         h.statut_validation,
         h.id_enseignant,
         h.id_matiere,
         h.id_annee,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         e.grade,
         e.statut,
         m.intitule_cours,
         m.niveau,
         a.libelle AS annee_libelle,
         u.nom_complet AS saisie_par_nom
       FROM heures_effectuees h
       JOIN enseignants e ON e.id = h.id_enseignant
       JOIN matieres m ON m.id = h.id_matiere
       JOIN annees_academiques a ON a.id = h.id_annee
       JOIN utilisateurs u ON u.id = h.saisie_par
       ${whereClause}
       ORDER BY h.date_cours DESC, h.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.status(200).json({
      success: true,
      data,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
    });

  } catch (error) {
    console.error('❌ getHeuresEnAttente:', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/validations/:id
// Valider ou rejeter une heure (RH/Admin)
// Body: { statut: 'validé'|'rejeté', motif_rejet?: '...' }
// =============================================================================
const validateHeure = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  const { statut, motif_rejet } = req.body;

  try {
    // 1. Récupérer la séance existante
    const heuRes = await query(
      `SELECT h.*, CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom
       FROM heures_effectuees h
       JOIN enseignants e ON e.id = h.id_enseignant
       WHERE h.id = ? LIMIT 1`,
      [id]
    );

    if (heuRes.length === 0) {
      return res.status(404).json({ success: false, message: `Séance introuvable (ID: ${id}).` });
    }

    const heure = heuRes[0];

    // 2. Vérifier que la séance est bien en attente
    if (heure.statut_validation !== 'en_attente') {
      return res.status(409).json({
        success: false,
        message: `Cette séance a déjà été traitée (statut: ${heure.statut_validation}).`,
        code: 'ALREADY_PROCESSED',
        current_statut: heure.statut_validation,
      });
    }

    // 3. Validation métier : si rejeté, motif_rejet obligatoire
    if (statut === 'rejeté' && (!motif_rejet || motif_rejet.trim() === '')) {
      return res.status(400).json({
        success: false,
        message: 'Le motif du rejet est obligatoire.',
        code: 'MISSING_REJET_MOTIF',
      });
    }

    // 4. Mettre à jour la séance
    const motifValue = statut === 'rejeté' ? (motif_rejet || null) : null;

    await query(
      `UPDATE heures_effectuees
       SET statut_validation = ?,
           validé_par = ?,
           date_validation = CURRENT_TIMESTAMP,
           motif_rejet = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [statut, req.user.id, motifValue, id]
    );

    // 5. Log l'action
    const actionType = statut === 'validé' ? ACTIONS.VALIDATE_HEURE : ACTIONS.REJECT_HEURE;
    await logAction(
      req.user.id,
      actionType,
      'heures_effectuees',
      id,
      { statut_ancien: heure.statut_validation, statut_nouveau: statut, motif_rejet: motifValue },
      req.ip
    );

    // 6. Mettre à jour statut paiement
    await updatePaymentStatus(heure.id_enseignant, heure.id_annee);

    // 7. Récupérer la séance mise à jour avec données complètes
    const updated = await query(
      `SELECT
         h.*,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         m.intitule_cours,
         a.libelle AS annee_libelle
       FROM heures_effectuees h
       JOIN enseignants e ON e.id = h.id_enseignant
       JOIN matieres m ON m.id = h.id_matiere
       JOIN annees_academiques a ON a.id = h.id_annee
       WHERE h.id = ? LIMIT 1`,
      [id]
    );

    // 8. Récupérer le résumé de paiement mis à jour
    const resumePaiement = await query(
      `SELECT * FROM paiements WHERE id_enseignant = ? AND id_annee = ? LIMIT 1`,
      [heure.id_enseignant, heure.id_annee]
    );

    return res.status(200).json({
      success: true,
      message: `Séance ${statut} avec succès.`,
      data: updated[0],
      paiement_statut: resumePaiement.length > 0 ? resumePaiement[0] : null,
    });

  } catch (error) {
    console.error('❌ validateHeure:', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/validations/stats/synthese
// Synthèse RH : heures en attente, validées, rejetées et statut de paiement
// Query: ?annee=X
// =============================================================================
const getSynthese = async (req, res) => {
  try {
    const { annee } = req.query;

    // Récupérer l'année active si pas spécifiée
    let idAnnee = annee ? parseInt(annee, 10) : null;
    if (!idAnnee) {
      const anneeRows = await query('SELECT id FROM annees_academiques WHERE active = 1 LIMIT 1');
      if (anneeRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Aucune année active.', code: 'NO_ACTIVE_YEAR' });
      }
      idAnnee = anneeRows[0].id;
    }

    // Récupérer synthèse par enseignant
    const synthese = await query(
      `SELECT
         e.id AS id_enseignant,
         CONCAT(MAX(e.prenom), ' ', MAX(e.nom)) AS enseignant_nom,
         MAX(e.taux_horaire) AS taux_horaire,
         MAX(d.nom_departement) AS nom_departement,

         -- Heures en attente
         COALESCE(SUM(CASE WHEN h.statut_validation = 'en_attente' THEN 1 ELSE 0 END), 0) AS nb_en_attente,
         COALESCE(SUM(CASE WHEN h.statut_validation = 'en_attente' THEN h.duree ELSE 0 END), 0) AS heures_en_attente,

         -- Heures validées
         COALESCE(SUM(CASE WHEN h.statut_validation = 'validé' THEN 1 ELSE 0 END), 0) AS nb_validees,
         COALESCE(SUM(CASE WHEN h.statut_validation = 'validé' THEN h.duree ELSE 0 END), 0) AS heures_validees,

         -- Heures rejetées
         COALESCE(SUM(CASE WHEN h.statut_validation = 'rejeté' THEN 1 ELSE 0 END), 0) AS nb_rejetees,
         COALESCE(SUM(CASE WHEN h.statut_validation = 'rejeté' THEN h.duree ELSE 0 END), 0) AS heures_rejetees,
         COALESCE(COUNT(h.id), 0) AS nb_total_seances,
         COALESCE(
           ROUND(
             (SUM(CASE WHEN h.statut_validation = 'validé' THEN 1 ELSE 0 END) / NULLIF(COUNT(h.id), 0)) * 100,
             1
           ),
           0
         ) AS taux_validation,

         -- Statut paiement (agrégé pour compatibilité SQL stricte)
         MAX(p.statut) AS paiement_statut,
         COALESCE(MAX(p.montant_total), 0) AS montant_total,
         COALESCE(MAX(p.heures_complementaires), 0) AS heures_complementaires,
         COALESCE(MAX(p.nombre_seances_validees), 0) AS nombre_seances_validees,
         CASE
           WHEN MAX(p.statut) = 'payé' THEN 100
           WHEN MAX(p.statut) = 'approuvé' THEN 80
           WHEN MAX(p.statut) = 'annulé' THEN 0
           ELSE COALESCE(
             ROUND(
               (SUM(CASE WHEN h.statut_validation = 'validé' THEN 1 ELSE 0 END) / NULLIF(COUNT(h.id), 0)) * 100,
               1
             ),
             0
           )
         END AS paiement_avancement_pct
       FROM enseignants e
       JOIN departements d ON d.id = e.id_departement
       LEFT JOIN heures_effectuees h ON h.id_enseignant = e.id AND h.id_annee = ?
       LEFT JOIN paiements p ON p.id_enseignant = e.id AND p.id_annee = ?
       GROUP BY e.id
       ORDER BY nb_en_attente DESC, montant_total DESC`,
      [idAnnee, idAnnee]
    );

    // Totaux agrégés
    const totaux = {
      total_en_attente: synthese.reduce((s, r) => s + (parseInt(r.nb_en_attente) || 0), 0),
      total_validees: synthese.reduce((s, r) => s + (parseInt(r.nb_validees) || 0), 0),
      total_rejetees: synthese.reduce((s, r) => s + (parseInt(r.nb_rejetees) || 0), 0),
      montant_total_paiement: synthese.reduce((s, r) => s + (Number(r.montant_total) || 0), 0),
    };

    return res.status(200).json({
      success: true,
      id_annee: idAnnee,
      synthese,
      totaux,
    });

  } catch (error) {
    console.error('❌ getSynthese:', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// Exports
// =============================================================================
module.exports = {
  getHeuresEnAttente,
  validateHeure,
  getSynthese,
};
