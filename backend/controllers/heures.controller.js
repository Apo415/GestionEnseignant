// controllers/heures.controller.js
// ─────────────────────────────────────────────────────────────────────────────
// Cœur du système : saisie, consultation et statistiques des heures effectuées
// ─────────────────────────────────────────────────────────────────────────────

const { validationResult } = require('express-validator');
const { query, beginTransaction } = require('../config/db');
const { logAction, ACTIONS } = require('../middlewares/logger.middleware');

const calculerDureeDepuisCreneau = (heureDebut, heureFin) => {
  if (!heureDebut || !heureFin) return null;
  const [h1, m1] = heureDebut.split(':').map(Number);
  const [h2, m2] = heureFin.split(':').map(Number);
  if ([h1, m1, h2, m2].some(Number.isNaN)) return null;
  const debutMinutes = (h1 * 60) + m1;
  const finMinutes = (h2 * 60) + m2;
  const diff = finMinutes - debutMinutes;
  if (diff <= 0) return null;
  return Number((diff / 60).toFixed(2));
};

// =============================================================================
// HELPER PRIVÉ : résoudre l'id_enseignant depuis l'id_utilisateur du token
// Utilisé pour restreindre les enseignants à leurs propres données
// =============================================================================
const resolveEnseignantId = async (userId) => {
  const rows = await query(
    'SELECT id FROM enseignants WHERE id_utilisateur = ? LIMIT 1',
    [userId]
  );
  return rows.length > 0 ? rows[0].id : null;
};

// =============================================================================
// HELPER PRIVÉ : récupérer le résumé mis à jour depuis la vue
// Retourné après chaque insert pour un feedback immédiat au front
// =============================================================================
const getResumeEnseignant = async (idEnseignant, idAnnee) => {
  const rows = await query(
    `SELECT
       total_heures_brut,
       heures_cm,
       heures_td,
       heures_tp,
       total_heures_equiv,
       heures_contrat,
       heures_normales,
       heures_complementaires,
       taux_horaire,
       montant_complementaires
     FROM vue_heures_enseignant
     WHERE id_enseignant = ? AND id_annee = ?
     LIMIT 1`,
    [idEnseignant, idAnnee]
  );
  if (!rows[0]) return null;
  // Forcer les types numériques (MySQL retourne des strings pour DECIMAL)
  const r = rows[0];
  return {
    total_heures_brut:       Number(r.total_heures_brut),
    heures_cm:               Number(r.heures_cm),
    heures_td:               Number(r.heures_td),
    heures_tp:               Number(r.heures_tp),
    total_heures_equiv:      Number(r.total_heures_equiv),
    heures_contrat:          Number(r.heures_contrat),
    heures_normales:         Number(r.heures_normales),
    heures_complementaires:  Number(r.heures_complementaires),
    taux_horaire:            Number(r.taux_horaire),
    montant_complementaires: Number(r.montant_complementaires),
  };
};

// =============================================================================
// GET /api/v1/heures
// Liste paginée avec filtres et restriction automatique pour le rôle enseignant
// =============================================================================
const getAll = async (req, res) => {
  try {
    const { enseignant, annee, type, dateDebut, dateFin } = req.query;

    // Pagination
    const page  = Math.max(1, parseInt(req.query.page  || '1',  10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const conditions = [];
    const params     = [];

    // ── Restriction rôle enseignant ──────────────────────────────────────────
    if (req.user.role === 'enseignant') {
      const idEns = await resolveEnseignantId(req.user.id);
      if (!idEns) {
        return res.status(403).json({
          success: false,
          message: 'Aucun profil enseignant associé à votre compte.',
          code:    'NO_ENSEIGNANT_PROFILE',
        });
      }
      // On force le filtre, ignorant tout ?enseignant= passé en query
      conditions.push('h.id_enseignant = ?');
      params.push(idEns);
    } else if (enseignant) {
      const ensId = parseInt(enseignant, 10);
      if (isNaN(ensId)) {
        return res.status(400).json({ success: false, message: 'Le paramètre enseignant doit être un entier.' });
      }
      conditions.push('h.id_enseignant = ?');
      params.push(ensId);
    }

    // ── Filtres optionnels ───────────────────────────────────────────────────
    if (annee) {
      const anneeId = parseInt(annee, 10);
      if (isNaN(anneeId)) {
        return res.status(400).json({ success: false, message: 'Le paramètre annee doit être un entier.' });
      }
      conditions.push('h.id_annee = ?');
      params.push(anneeId);
    }

    if (type) {
      if (!['CM', 'TD', 'TP'].includes(type.toUpperCase())) {
        return res.status(400).json({ success: false, message: 'Type invalide. Valeurs : CM, TD, TP.' });
      }
      conditions.push('h.type_heure = ?');
      params.push(type.toUpperCase());
    }

    if (dateDebut) {
      if (isNaN(Date.parse(dateDebut))) {
        return res.status(400).json({ success: false, message: 'Format dateDebut invalide (AAAA-MM-JJ).' });
      }
      conditions.push('h.date_cours >= ?');
      params.push(dateDebut);
    }

    if (dateFin) {
      if (isNaN(Date.parse(dateFin))) {
        return res.status(400).json({ success: false, message: 'Format dateFin invalide (AAAA-MM-JJ).' });
      }
      conditions.push('h.date_cours <= ?');
      params.push(dateFin);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // ── Requête COUNT pour la pagination ─────────────────────────────────────
    const countRows = await query(
      `SELECT COUNT(*) AS total
       FROM   heures_effectuees h
       ${whereClause}`,
      params
    );
    const total      = countRows[0].total;
    const totalPages = Math.ceil(total / limit);

    // ── Requête données paginées ──────────────────────────────────────────────
    const data = await query(
      `SELECT
         h.*,
         CONCAT(e.prenom, ' ', e.nom)  AS enseignant_nom,
         e.grade                        AS enseignant_grade,
         e.statut                       AS enseignant_statut,
         m.intitule_cours               AS matiere_intitule,
         m.filiere,
         m.niveau,
         a.libelle                      AS annee_libelle,
         u.nom_complet                  AS saisie_par_nom
       FROM      heures_effectuees h
       JOIN      enseignants        e ON e.id = h.id_enseignant
       JOIN      matieres           m ON m.id = h.id_matiere
       JOIN      annees_academiques a ON a.id = h.id_annee
       JOIN      utilisateurs       u ON u.id = h.saisie_par
       ${whereClause}
       ORDER BY h.date_cours DESC, h.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return res.status(200).json({
      success: true,
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });

  } catch (error) {
    console.error('❌  heures.getAll :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/heures/:id
// =============================================================================
const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

    const rows = await query(
      `SELECT
         h.*,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         e.grade, e.statut,
         m.intitule_cours, m.filiere, m.niveau,
         a.libelle AS annee_libelle,
         u.nom_complet AS saisie_par_nom
       FROM      heures_effectuees h
       JOIN      enseignants        e ON e.id = h.id_enseignant
       JOIN      matieres           m ON m.id = h.id_matiere
       JOIN      annees_academiques a ON a.id = h.id_annee
       JOIN      utilisateurs       u ON u.id = h.saisie_par
       WHERE h.id = ?
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Séance introuvable (ID : ${id}).` });
    }

    // Restriction enseignant : ne peut voir que ses propres séances
    if (req.user.role === 'enseignant') {
      const idEns = await resolveEnseignantId(req.user.id);
      if (rows[0].id_enseignant !== idEns) {
        return res.status(403).json({
          success: false,
          message: 'Accès refusé : cette séance ne vous appartient pas.',
          code:    'FORBIDDEN',
        });
      }
    }

    return res.status(200).json({ success: true, data: rows[0] });

  } catch (error) {
    console.error('❌  heures.getById :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/heures
// Saisie d'une nouvelle séance — cœur métier
// =============================================================================
const create = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const {
    date_cours,
    heure_debut,
    heure_fin,
    type_heure,
    duree,
    salle,
    observations,
    id_enseignant,
    id_matiere,
  } = req.body;

  try {
    // 1. Récupérer l'année académique active (obligatoire)
    const anneeRows = await query(
      'SELECT id, libelle FROM annees_academiques WHERE active = 1 LIMIT 1'
    );
    if (anneeRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucune année académique active. Contactez l\'administrateur.',
        code:    'NO_ACTIVE_YEAR',
      });
    }
    const anneeActive = anneeRows[0];

    // 2. Vérifier existence enseignant
    const ensRows = await query(
      'SELECT id, nom, prenom, heures_contrat FROM enseignants WHERE id = ? LIMIT 1',
      [id_enseignant]
    );
    if (ensRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Enseignant introuvable (ID : ${id_enseignant}).`,
      });
    }

    // 3. Vérifier existence matière
    const matRows = await query(
      'SELECT id, intitule_cours, id_annee FROM matieres WHERE id = ? LIMIT 1',
      [id_matiere]
    );
    if (matRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Matière introuvable (ID : ${id_matiere}).`,
      });
    }

    // 4. Vérifier que la matière appartient à l'année active
    if (matRows[0].id_annee !== anneeActive.id) {
      return res.status(400).json({
        success: false,
        message: `Cette matière n'appartient pas à l'année active "${anneeActive.libelle}".`,
        code:    'MATIERE_WRONG_YEAR',
      });
    }

    // 5. Vérifier que le couple enseignant/matière est affecté (optionnel, avertissement)
    const affectRows = await query(
      'SELECT 1 FROM enseignant_matiere WHERE id_enseignant = ? AND id_matiere = ? LIMIT 1',
      [id_enseignant, id_matiere]
    );
    const avertissement = affectRows.length === 0
      ? 'Attention : cet enseignant n\'est pas officiellement affecté à cette matière.'
      : null;

    // 6. Vérifier que la date_cours est dans l'intervalle de l'année active
    const anneeDetail = await query(
      'SELECT date_debut, date_fin FROM annees_academiques WHERE id = ? LIMIT 1',
      [anneeActive.id]
    );
    const dateCours = new Date(date_cours);
    const dateDebut = new Date(anneeDetail[0].date_debut);
    const dateFin   = new Date(anneeDetail[0].date_fin);

    if (dateCours < dateDebut || dateCours > dateFin) {
      return res.status(400).json({
        success: false,
        message: `La date du cours (${date_cours}) est hors de l'année académique active (${anneeDetail[0].date_debut} → ${anneeDetail[0].date_fin}).`,
        code:    'DATE_OUT_OF_RANGE',
      });
    }

    // 7. Durée finale (calculée depuis créneau si disponible)
    const dureeCalculee = calculerDureeDepuisCreneau(heure_debut, heure_fin);
    const dureeFinale = dureeCalculee ?? parseFloat(duree);
    if (!dureeFinale || Number.isNaN(dureeFinale) || dureeFinale <= 0 || dureeFinale > 12) {
      return res.status(400).json({
        success: false,
        message: 'Durée invalide. Renseignez une durée valide ou un créneau horaire cohérent.',
        code: 'INVALID_DUREE',
      });
    }

    // 8. Insertion — saisie_par = utilisateur connecté, id_annee = année active
    const result = await query(
      `INSERT INTO heures_effectuees
         (date_cours, heure_debut, heure_fin, type_heure, duree, salle, observations, id_enseignant, id_matiere, id_annee, saisie_par)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        date_cours,
        heure_debut || null,
        heure_fin || null,
        type_heure,
        dureeFinale,
        salle        || null,
        observations || null,
        id_enseignant,
        id_matiere,
        anneeActive.id,
        req.user.id,   // saisie_par = utilisateur connecté automatiquement
      ]
    );
      await logAction(
        req.user.id,
        ACTIONS.CREATE_HEURE,
        'heures_effectuees',
        result.insertId,
        { type_heure, duree, id_enseignant, id_matiere },
        req.ip
      );
    // 9. Récupérer la séance créée avec tous les JOINs
    const created = await query(
      `SELECT
         h.*,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         m.intitule_cours, m.niveau, m.filiere,
         a.libelle AS annee_libelle
       FROM      heures_effectuees h
       JOIN      enseignants        e ON e.id = h.id_enseignant
       JOIN      matieres           m ON m.id = h.id_matiere
       JOIN      annees_academiques a ON a.id = h.id_annee
       WHERE h.id = ? LIMIT 1`,
      [result.insertId]
    );

    // 10. Recalculer et retourner le résumé mis à jour de l'enseignant
    const resume = await getResumeEnseignant(id_enseignant, anneeActive.id);

    return res.status(201).json({
      success: true,
      message: 'Séance enregistrée avec succès.',
      data:    created[0],
      resume_enseignant: resume,
      ...(avertissement && { avertissement }),
    });

  } catch (error) {
    console.error('❌  heures.create :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/heures/:id
// Modification — seulement si la séance date de moins de 30 jours
// Autorisé : admin, rh uniquement
// =============================================================================
const update = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: 'Données invalides.', errors: errors.array() });
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  try {
    // 1. Récupérer la séance existante
    const rows = await query(
      'SELECT * FROM heures_effectuees WHERE id = ? LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: `Séance introuvable (ID : ${id}).` });
    }

    const seance = rows[0];

    // 2. Règle des 30 jours — calculé sur date_saisie (date de saisie, pas du cours)
    const maintenant  = new Date();
    const dateSaisie  = new Date(seance.date_saisie);
    const diffJours   = Math.floor((maintenant - dateSaisie) / (1000 * 60 * 60 * 24));

    if (diffJours > 30 && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: `Modification impossible : cette séance a été saisie il y a ${diffJours} jours (limite : 30 jours). Seul un administrateur peut modifier des séances anciennes.`,
        code:    'EDIT_WINDOW_EXPIRED',
        detail:  { jours_depuis_saisie: diffJours, limite: 30 },
      });
    }

    // 3. Construction dynamique du SET
    if ((req.body.heure_debut && !req.body.heure_fin) || (!req.body.heure_debut && req.body.heure_fin)) {
      return res.status(400).json({
        success: false,
        message: 'heure_debut et heure_fin doivent être renseignées ensemble.',
      });
    }
    if (req.body.heure_debut && req.body.heure_fin) {
      const dureeCalculee = calculerDureeDepuisCreneau(req.body.heure_debut, req.body.heure_fin);
      if (!dureeCalculee) {
        return res.status(400).json({
          success: false,
          message: 'Créneau horaire invalide (heure_fin doit être après heure_debut).',
        });
      }
      req.body.duree = dureeCalculee;
    }

    const allowedFields = ['date_cours', 'heure_debut', 'heure_fin', 'type_heure', 'duree', 'salle', 'observations'];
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
      `UPDATE heures_effectuees
       SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      params
    );

    // 4. Récupérer la séance mise à jour
    const updated = await query(
      `SELECT
         h.*,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         m.intitule_cours, a.libelle AS annee_libelle
       FROM      heures_effectuees h
       JOIN      enseignants        e ON e.id = h.id_enseignant
       JOIN      matieres           m ON m.id = h.id_matiere
       JOIN      annees_academiques a ON a.id = h.id_annee
       WHERE h.id = ? LIMIT 1`,
      [id]
    );

    // 5. Résumé mis à jour
    const resume = await getResumeEnseignant(seance.id_enseignant, seance.id_annee);

    return res.status(200).json({
      success: true,
      message: 'Séance mise à jour avec succès.',
      data:    updated[0],
      resume_enseignant: resume,
    });

  } catch (error) {
    console.error('❌  heures.update :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// DELETE /api/v1/heures/:id
// Admin seulement — avec log de suppression
// =============================================================================
const deleteHeure = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ success: false, message: 'ID invalide.' });

  const connection = await beginTransaction();

  try {
    // 1. Récupérer la séance à supprimer
    const [rows] = await connection.execute(
      `SELECT
         h.*,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         m.intitule_cours
       FROM      heures_effectuees h
       JOIN      enseignants        e ON e.id = h.id_enseignant
       JOIN      matieres           m ON m.id = h.id_matiere
       WHERE h.id = ? LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({ success: false, message: `Séance introuvable (ID : ${id}).` });
    }

    const seance = rows[0];

    // 2. Log de la suppression dans la table heures_supprimees_log
    //    (La table est créée si elle n'existe pas — auto-provisioning)
    await connection.execute(
      `CREATE TABLE IF NOT EXISTS heures_supprimees_log (
         id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
         id_heure_orig   INT UNSIGNED  NOT NULL,
         date_cours      DATE          NOT NULL,
         type_heure      ENUM('CM','TD','TP') NOT NULL,
         duree           DECIMAL(5,2)  NOT NULL,
         salle           VARCHAR(50)       NULL,
         observations    TEXT              NULL,
         id_enseignant   INT UNSIGNED  NOT NULL,
         enseignant_nom  VARCHAR(210)  NOT NULL,
         id_matiere      INT UNSIGNED  NOT NULL,
         matiere_intitule VARCHAR(200) NOT NULL,
         id_annee        INT UNSIGNED  NOT NULL,
         saisie_par_orig INT UNSIGNED  NOT NULL,
         supprime_par    INT UNSIGNED  NOT NULL,
         supprime_le     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
         raison          TEXT              NULL,
         PRIMARY KEY (id)
       ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
    );

    await connection.execute(
      `INSERT INTO heures_supprimees_log
         (id_heure_orig, date_cours, type_heure, duree, salle, observations,
          id_enseignant, enseignant_nom, id_matiere, matiere_intitule,
          id_annee, saisie_par_orig, supprime_par, raison)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seance.id,
        seance.date_cours,
        seance.type_heure,
        seance.duree,
        seance.salle,
        seance.observations,
        seance.id_enseignant,
        seance.enseignant_nom,
        seance.id_matiere,
        seance.intitule_cours,
        seance.id_annee,
        seance.saisie_par,
        req.user.id,
        req.body.raison || null,
      ]
    );

    // 3. Suppression effective
    await connection.execute(
      'DELETE FROM heures_effectuees WHERE id = ?',
      [id]
    );

    await connection.commit();
    connection.release();

    // 4. Log console
    console.log(
      `🗑️   Séance supprimée — ID: ${id} | ` +
      `${seance.enseignant_nom} | ${seance.type_heure} ${seance.duree}h | ` +
      `${seance.date_cours} | Par: ${req.user.nom_complet} (ID: ${req.user.id})`
    );

    // 5. Résumé mis à jour après suppression
    const resume = await getResumeEnseignant(seance.id_enseignant, seance.id_annee);

    return res.status(200).json({
      success: true,
      message: `Séance du ${seance.date_cours} (${seance.type_heure} — ${seance.duree}h) supprimée avec succès.`,
      resume_enseignant: resume,
    });

  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error('❌  heures.delete :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/heures/stats/enseignants?annee=X
// Résumé par enseignant depuis la vue vue_heures_enseignant
// =============================================================================
const getStatsByEnseignant = async (req, res) => {
  try {
    const anneeParam = req.query.annee ? parseInt(req.query.annee, 10) : null;

    // Si aucune année passée, utiliser l'année active
    let idAnnee = anneeParam;
    if (!idAnnee) {
      const anneeRows = await query('SELECT id FROM annees_academiques WHERE active = 1 LIMIT 1');
      if (anneeRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Aucune année active.', code: 'NO_ACTIVE_YEAR' });
      }
      idAnnee = anneeRows[0].id;
    }

    // Restriction enseignant : uniquement son propre résumé
    if (req.user.role === 'enseignant') {
      const idEns = await resolveEnseignantId(req.user.id);
      if (!idEns) {
        return res.status(403).json({ success: false, message: 'Aucun profil enseignant associé.', code: 'NO_ENSEIGNANT_PROFILE' });
      }
      const resume = await getResumeEnseignant(idEns, idAnnee);
      return res.status(200).json({ success: true, data: resume ? [resume] : [] });
    }

    // Admin / RH : tous les enseignants pour cette année
    const stats = await query(
      `SELECT
         id_enseignant,
         nom,
         prenom,
         nom_complet,
         grade,
         statut,
         nom_departement,
         code_departement,
         heures_contrat,
         taux_horaire,
         ROUND(total_heures_brut, 2)        AS total_heures_brut,
         ROUND(heures_cm, 2)                AS heures_cm,
         ROUND(heures_td, 2)                AS heures_td,
         ROUND(heures_tp, 2)                AS heures_tp,
         ROUND(total_heures_equiv, 2)       AS total_heures_equiv,
         ROUND(heures_normales, 2)          AS heures_normales,
         ROUND(heures_complementaires, 2)   AS heures_complementaires,
         ROUND(montant_complementaires, 2)  AS montant_complementaires,
         -- Taux de réalisation par rapport au contrat
         CASE
           WHEN heures_contrat > 0
           THEN ROUND((total_heures_equiv / heures_contrat) * 100, 1)
           ELSE NULL
         END AS taux_realisation_pct
       FROM vue_heures_enseignant
       WHERE id_annee = ?
       ORDER BY montant_complementaires DESC, nom ASC`,
      [idAnnee]
    );

    // Totaux agrégés pour le footer du tableau
    const totaux = {
      nb_enseignants:              stats.length,
      total_heures_equiv:          stats.reduce((s, r) => s + Number(r.total_heures_equiv), 0).toFixed(2),
      total_heures_complementaires:stats.reduce((s, r) => s + Number(r.heures_complementaires), 0).toFixed(2),
      total_montant:               stats.reduce((s, r) => s + Number(r.montant_complementaires), 0).toFixed(2),
    };

    return res.status(200).json({
      success: true,
      id_annee: idAnnee,
      count:    stats.length,
      totaux,
      data:     stats,
    });

  } catch (error) {
    console.error('❌  heures.getStatsByEnseignant :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/heures/stats/departements?annee=X
// Statistiques agrégées par département
// =============================================================================
const getStatsByDepartement = async (req, res) => {
  try {
    const anneeParam = req.query.annee ? parseInt(req.query.annee, 10) : null;

    let idAnnee = anneeParam;
    if (!idAnnee) {
      const anneeRows = await query('SELECT id FROM annees_academiques WHERE active = 1 LIMIT 1');
      if (anneeRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Aucune année active.', code: 'NO_ACTIVE_YEAR' });
      }
      idAnnee = anneeRows[0].id;
    }

    const stats = await query(
      `SELECT
         d.id                                                      AS id_departement,
         d.nom_departement,
         d.code_departement,
         d.responsable,
         COUNT(DISTINCT e.id)                                      AS nb_enseignants,
         COUNT(DISTINCT CASE WHEN e.statut='permanent'  THEN e.id END) AS nb_permanents,
         COUNT(DISTINCT CASE WHEN e.statut='vacataire'  THEN e.id END) AS nb_vacataires,
         COUNT(DISTINCT h.id)                                      AS nb_seances,
         COALESCE(ROUND(SUM(h.duree), 2), 0)                      AS total_heures_brut,
         COALESCE(ROUND(SUM(
           h.duree * (
             SELECT pe.coefficient
             FROM   parametres_equivalence pe
             WHERE  pe.type_heure = h.type_heure
             AND    pe.id_annee   = h.id_annee
             LIMIT  1
           )
         ), 2), 0)                                                 AS total_heures_equiv,
         COALESCE(ROUND(SUM(
           CASE WHEN h.type_heure = 'CM' THEN h.duree ELSE 0 END
         ), 2), 0)                                                 AS heures_cm,
         COALESCE(ROUND(SUM(
           CASE WHEN h.type_heure = 'TD' THEN h.duree ELSE 0 END
         ), 2), 0)                                                 AS heures_td,
         COALESCE(ROUND(SUM(
           CASE WHEN h.type_heure = 'TP' THEN h.duree ELSE 0 END
         ), 2), 0)                                                 AS heures_tp,
         -- Heures complémentaires agrégées depuis la vue
         COALESCE((
           SELECT ROUND(SUM(v.heures_complementaires), 2)
           FROM   vue_heures_enseignant v
           WHERE  v.nom_departement = d.nom_departement
           AND    v.id_annee = ?
         ), 0)                                                     AS total_heures_complementaires,
         -- Montant total à payer pour ce département
         COALESCE((
           SELECT ROUND(SUM(v.montant_complementaires), 2)
           FROM   vue_heures_enseignant v
           WHERE  v.nom_departement = d.nom_departement
           AND    v.id_annee = ?
         ), 0)                                                     AS total_montant_complementaires
       FROM      departements       d
       LEFT JOIN enseignants        e ON e.id_departement = d.id
       LEFT JOIN heures_effectuees  h ON h.id_enseignant  = e.id AND h.id_annee = ?
       GROUP BY d.id, d.nom_departement, d.code_departement, d.responsable
       ORDER BY total_heures_equiv DESC`,
      [idAnnee, idAnnee, idAnnee]
    );

    return res.status(200).json({
      success:  true,
      id_annee: idAnnee,
      count:    stats.length,
      data:     stats,
    });

  } catch (error) {
    console.error('❌  heures.getStatsByDepartement :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/heures/stats/mois?annee=X&enseignant=Y
// Répartition mensuelle des heures — données pour graphiques
// =============================================================================
const getStatsByMois = async (req, res) => {
  try {
    const anneeParam      = req.query.annee      ? parseInt(req.query.annee, 10)      : null;
    const enseignantParam = req.query.enseignant ? parseInt(req.query.enseignant, 10) : null;

    // Résoudre l'année
    let idAnnee = anneeParam;
    if (!idAnnee) {
      const anneeRows = await query('SELECT id FROM annees_academiques WHERE active = 1 LIMIT 1');
      if (anneeRows.length === 0) {
        return res.status(400).json({ success: false, message: 'Aucune année active.', code: 'NO_ACTIVE_YEAR' });
      }
      idAnnee = anneeRows[0].id;
    }

    const conditions = ['h.id_annee = ?'];
    const params     = [idAnnee];

    // Restriction enseignant
    if (req.user.role === 'enseignant') {
      const idEns = await resolveEnseignantId(req.user.id);
      if (!idEns) {
        return res.status(403).json({ success: false, message: 'Aucun profil enseignant associé.', code: 'NO_ENSEIGNANT_PROFILE' });
      }
      conditions.push('h.id_enseignant = ?');
      params.push(idEns);
    } else if (enseignantParam && !isNaN(enseignantParam)) {
      conditions.push('h.id_enseignant = ?');
      params.push(enseignantParam);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const statsMois = await query(
      `SELECT
         YEAR(h.date_cours)                                         AS annee,
         MONTH(h.date_cours)                                        AS mois_num,
         DATE_FORMAT(h.date_cours, '%Y-%m')                        AS periode,
         DATE_FORMAT(h.date_cours, '%b %Y')                        AS periode_libelle,
         COUNT(*)                                                   AS nb_seances,
         ROUND(SUM(h.duree), 2)                                    AS total_heures_brut,
         ROUND(SUM(CASE WHEN h.type_heure='CM' THEN h.duree ELSE 0 END), 2) AS cm,
         ROUND(SUM(CASE WHEN h.type_heure='TD' THEN h.duree ELSE 0 END), 2) AS td,
         ROUND(SUM(CASE WHEN h.type_heure='TP' THEN h.duree ELSE 0 END), 2) AS tp,
         -- Heures équivalentes du mois
         ROUND(SUM(
           h.duree * (
             SELECT pe.coefficient
             FROM   parametres_equivalence pe
             WHERE  pe.type_heure = h.type_heure
             AND    pe.id_annee   = h.id_annee
             LIMIT  1
           )
         ), 2)                                                      AS total_heures_equiv
       FROM heures_effectuees h
       ${whereClause}
       GROUP BY annee, mois_num, periode, periode_libelle
       ORDER BY annee ASC, mois_num ASC`,
      params
    );

    // Remplir les mois manquants pour un graphique continu (mois à 0)
    const moisRemplis = [];
    if (statsMois.length > 0) {
      const anneeInfo = await query(
        'SELECT date_debut, date_fin FROM annees_academiques WHERE id = ? LIMIT 1',
        [idAnnee]
      );
      if (anneeInfo.length > 0) {
        const debut = new Date(anneeInfo[0].date_debut);
        const fin   = new Date(anneeInfo[0].date_fin);
        const map   = {};
        statsMois.forEach(r => { map[r.periode] = r; });

        const cursor = new Date(debut.getFullYear(), debut.getMonth(), 1);
        while (cursor <= fin) {
          const periode = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
          const libelle = cursor.toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
          moisRemplis.push(map[periode] || {
            annee:           cursor.getFullYear(),
            mois_num:        cursor.getMonth() + 1,
            periode,
            periode_libelle: libelle,
            nb_seances:      0,
            total_heures_brut: 0,
            cm: 0, td: 0, tp: 0,
            total_heures_equiv: 0,
          });
          cursor.setMonth(cursor.getMonth() + 1);
        }
      }
    }

    return res.status(200).json({
      success:  true,
      id_annee: idAnnee,
      data:     moisRemplis.length > 0 ? moisRemplis : statsMois,
    });

  } catch (error) {
    console.error('❌  heures.getStatsByMois :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// Exports
// =============================================================================
module.exports = {
  getAll,
  getById,
  create,
  update,
  delete:                deleteHeure,
  getStatsByEnseignant,
  getStatsByDepartement,
  getStatsByMois,
};