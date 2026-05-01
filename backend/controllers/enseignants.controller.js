// controllers/enseignants.controller.js
// CRUD complet pour la ressource Enseignants

const { validationResult } = require('express-validator');
const { query, beginTransaction } = require('../config/db');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const parseCreatedBoundary = (v) => {
  if (v === undefined || v === null || String(v).trim() === '') return { ok: true, value: null };
  const s = String(v).trim();
  if (!ISO_DATE.test(s)) return { ok: false, message: 'created_from / created_to : format AAAA-MM-JJ attendu.' };
  return { ok: true, value: s };
};

// =============================================================================
// GET /api/v1/enseignants
// =============================================================================

/**
 * getAll
 * Liste tous les enseignants avec leur département.
 * Filtres optionnels via query params :
 *   ?departement=1       → filtre par id_departement
 *   ?statut=permanent    → filtre par statut (permanent | vacataire)
 *   ?search=kouame       → recherche sur nom ou prénom (LIKE)
 *   ?created_from=...  → date de création >= (AAAA-MM-JJ)
 *   ?created_to=...    → date de création <= (AAAA-MM-JJ)
 *
 * Accès : admin, rh
 */
const getAll = async (req, res) => {
  try {
    const { departement, statut, search, created_from, created_to } = req.query;

    // Construction dynamique de la clause WHERE
    const conditions = [];
    const params     = [];

    const fromP = parseCreatedBoundary(created_from);
    if (!fromP.ok) return res.status(400).json({ success: false, message: fromP.message });
    const toP = parseCreatedBoundary(created_to);
    if (!toP.ok) return res.status(400).json({ success: false, message: toP.message });

    if (departement) {
      const deptId = parseInt(departement, 10);
      if (isNaN(deptId)) {
        return res.status(400).json({ success: false, message: 'Le paramètre departement doit être un entier.' });
      }
      conditions.push('e.id_departement = ?');
      params.push(deptId);
    }

    if (statut) {
      if (!['permanent', 'vacataire'].includes(statut)) {
        return res.status(400).json({ success: false, message: 'Statut invalide. Valeurs acceptées : permanent, vacataire.' });
      }
      conditions.push('e.statut = ?');
      params.push(statut);
    }

    if (search) {
      conditions.push('(e.nom LIKE ? OR e.prenom LIKE ?)');
      const term = `%${search.trim()}%`;
      params.push(term, term);
    }

    if (fromP.value) {
      conditions.push('DATE(e.created_at) >= ?');
      params.push(fromP.value);
    }
    if (toP.value) {
      conditions.push('DATE(e.created_at) <= ?');
      params.push(toP.value);
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const sql = `
      SELECT
        e.id,
        e.nom,
        e.prenom,
        CONCAT(e.prenom, ' ', e.nom)  AS nom_complet,
        e.grade,
        e.statut,
        e.taux_horaire,
        e.heures_contrat,
        e.telephone,
        e.id_departement,
        e.id_utilisateur,
        d.nom_departement,
        d.code_departement,
        e.created_at,
        e.updated_at,
        -- Nombre de matières affectées (sous-requête agrégée)
        (
          SELECT COUNT(*)
          FROM   enseignant_matiere em
          WHERE  em.id_enseignant = e.id
        ) AS nb_matieres
      FROM  enseignants  e
      JOIN  departements d ON d.id = e.id_departement
      ${whereClause}
      ORDER BY e.nom ASC, e.prenom ASC
    `;

    const enseignants = await query(sql, params);

    return res.status(200).json({
      success: true,
      count:   enseignants.length,
      data:    enseignants,
    });

  } catch (error) {
    console.error('❌  enseignants.getAll :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/enseignants/:id
// =============================================================================

/**
 * getById
 * Retourne un enseignant avec :
 *   - ses informations complètes + département
 *   - la liste de ses matières affectées (via enseignant_matiere + matieres)
 *
 * Accès : admin, rh → tout enseignant
 *         enseignant → uniquement le sien (contrôlé dans les routes via isSelf)
 */
const getById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'ID invalide.' });
    }

    // 1. Profil enseignant + département
    const rows = await query(
      `SELECT
         e.id,
         e.nom,
         e.prenom,
         CONCAT(e.prenom, ' ', e.nom) AS nom_complet,
         e.grade,
         e.statut,
         e.taux_horaire,
         e.heures_contrat,
         e.telephone,
         e.id_departement,
         e.id_utilisateur,
         d.nom_departement,
         d.code_departement,
         d.responsable          AS responsable_departement,
         e.created_at,
         e.updated_at
       FROM  enseignants  e
       JOIN  departements d ON d.id = e.id_departement
       WHERE e.id = ?
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Enseignant introuvable (ID : ${id}).`,
      });
    }

    const enseignant = rows[0];

    // 2. Matières affectées à cet enseignant
    const matieres = await query(
      `SELECT
         m.id,
         m.intitule_cours,
         m.filiere,
         m.niveau,
         m.volume_horaire_prevu,
         a.libelle          AS annee_libelle,
         a.active           AS annee_active,
         d.nom_departement
       FROM   enseignant_matiere em
       JOIN   matieres           m  ON m.id      = em.id_matiere
       JOIN   annees_academiques a  ON a.id      = m.id_annee
       JOIN   departements       d  ON d.id      = m.id_departement
       WHERE  em.id_enseignant = ?
       ORDER BY a.active DESC, m.niveau ASC, m.intitule_cours ASC`,
      [id]
    );

    return res.status(200).json({
      success:    true,
      data: {
        ...enseignant,
        matieres,
      },
    });

  } catch (error) {
    console.error('❌  enseignants.getById :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// POST /api/v1/enseignants
// =============================================================================

/**
 * create
 * Crée un nouvel enseignant.
 * Vérifie que id_departement existe avant insertion.
 *
 * Accès : admin
 */
const create = async (req, res) => {
  // 1. Validation express-validator
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides.',
      errors:  errors.array(),
    });
  }

  const {
    nom,
    prenom,
    grade,
    statut,
    taux_horaire,
    heures_contrat,
    telephone,
    id_departement,
    id_utilisateur,
  } = req.body;

  try {
    // 2. Vérification existence du département
    const dept = await query(
      'SELECT id FROM departements WHERE id = ? LIMIT 1',
      [id_departement]
    );
    if (dept.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Le département avec l'ID ${id_departement} n'existe pas.`,
        code:    'DEPT_NOT_FOUND',
      });
    }

    // 3. Si id_utilisateur fourni, vérifier qu'il existe et n'est pas déjà lié
    if (id_utilisateur) {
      const utilisateur = await query(
        'SELECT id FROM utilisateurs WHERE id = ? LIMIT 1',
        [id_utilisateur]
      );
      if (utilisateur.length === 0) {
        return res.status(400).json({
          success: false,
          message: `L'utilisateur avec l'ID ${id_utilisateur} n'existe pas.`,
        });
      }

      const dejaLie = await query(
        'SELECT id FROM enseignants WHERE id_utilisateur = ? LIMIT 1',
        [id_utilisateur]
      );
      if (dejaLie.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Cet utilisateur est déjà associé à un autre enseignant.',
          code:    'USER_ALREADY_LINKED',
        });
      }
    }

    // 4. Insertion
    const result = await query(
      `INSERT INTO enseignants
         (nom, prenom, grade, statut, taux_horaire, heures_contrat, telephone, id_departement, id_utilisateur)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nom.trim(),
        prenom.trim(),
        grade         || 'Assistant',
        statut        || 'permanent',
        taux_horaire  || 0,
        heures_contrat|| 0,
        telephone     || null,
        id_departement,
        id_utilisateur|| null,
      ]
    );

    const newId = result.insertId;

    // 5. Récupération de l'enregistrement créé pour la réponse
    const created = await query(
      `SELECT e.*, d.nom_departement, d.code_departement
       FROM enseignants e
       JOIN departements d ON d.id = e.id_departement
       WHERE e.id = ? LIMIT 1`,
      [newId]
    );

    return res.status(201).json({
      success: true,
      message: 'Enseignant créé avec succès.',
      data:    created[0],
    });

  } catch (error) {
    console.error('❌  enseignants.create :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// PUT /api/v1/enseignants/:id
// =============================================================================

/**
 * update
 * Mise à jour partielle (PATCH-like) : seuls les champs présents dans req.body
 * sont mis à jour. Les autres conservent leur valeur actuelle en BDD.
 *
 * Accès : admin
 */
const update = async (req, res) => {
  // 1. Validation
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides.',
      errors:  errors.array(),
    });
  }

  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ success: false, message: 'ID invalide.' });
  }

  try {
    // 2. Vérification existence de l'enseignant
    const existing = await query(
      'SELECT id FROM enseignants WHERE id = ? LIMIT 1',
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Enseignant introuvable (ID : ${id}).`,
      });
    }

    // 3. Construction dynamique du SET (uniquement les champs envoyés)
    const allowedFields = [
      'nom', 'prenom', 'grade', 'statut',
      'taux_horaire', 'heures_contrat', 'telephone',
      'id_departement', 'id_utilisateur',
    ];

    const setClauses = [];
    const params     = [];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        // Validation spécifique : si id_departement est modifié, vérifier qu'il existe
        if (field === 'id_departement') {
          const dept = await query(
            'SELECT id FROM departements WHERE id = ? LIMIT 1',
            [req.body[field]]
          );
          if (dept.length === 0) {
            return res.status(400).json({
              success: false,
              message: `Le département avec l'ID ${req.body[field]} n'existe pas.`,
            });
          }
        }

        setClauses.push(`${field} = ?`);
        params.push(req.body[field]);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Aucun champ valide fourni pour la mise à jour.',
      });
    }

    // 4. Exécution de l'UPDATE
    params.push(id);
    await query(
      `UPDATE enseignants SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      params
    );

    // 5. Récupération de l'enregistrement mis à jour
    const updated = await query(
      `SELECT e.*, d.nom_departement, d.code_departement
       FROM enseignants e
       JOIN departements d ON d.id = e.id_departement
       WHERE e.id = ? LIMIT 1`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Enseignant mis à jour avec succès.',
      data:    updated[0],
    });

  } catch (error) {
    console.error('❌  enseignants.update :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// DELETE /api/v1/enseignants/:id
// =============================================================================

/**
 * deleteEnseignant
 * Supprime un enseignant uniquement s'il n'a aucune heure enregistrée.
 * Sinon retourne 409 avec un message explicite.
 *
 * Accès : admin
 */
const deleteEnseignant = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ success: false, message: 'ID invalide.' });
  }

  try {
    // 1. Vérification existence
    const existing = await query(
      'SELECT id, nom, prenom FROM enseignants WHERE id = ? LIMIT 1',
      [id]
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Enseignant introuvable (ID : ${id}).`,
      });
    }

    const enseignant = existing[0];

    // 2. Vérification des heures enregistrées (contrainte métier)
    const heuresRows = await query(
      'SELECT COUNT(*) AS nb FROM heures_effectuees WHERE id_enseignant = ?',
      [id]
    );
    const nbHeures = heuresRows[0].nb;

    if (nbHeures > 0) {
      return res.status(409).json({
        success: false,
        message: `Impossible de supprimer : ${nbHeures} heure(s) enregistrée(s) pour cet enseignant.`,
        code:    'HAS_HEURES',
        detail:  { nb_heures: nbHeures },
      });
    }

    // 3. Suppression des affectations matières (table liaison)
    await query('DELETE FROM enseignant_matiere WHERE id_enseignant = ?', [id]);

    // 4. Suppression de l'enseignant
    await query('DELETE FROM enseignants WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: `Enseignant ${enseignant.prenom} ${enseignant.nom} supprimé avec succès.`,
    });

  } catch (error) {
    console.error('❌  enseignants.delete :', error.message);
    // FK restrict → message explicite
    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        success: false,
        message: 'Impossible de supprimer : cet enseignant est référencé dans d\'autres données.',
        code:    'FK_CONSTRAINT',
      });
    }
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/enseignants/:id/heures-resume
// =============================================================================

/**
 * getHeuresResume
 * Retourne depuis la vue vue_heures_enseignant le récapitulatif des heures
 * de l'enseignant pour l'année académique active.
 * Inclut aussi le détail mensuel des séances pour les graphiques.
 *
 * Accès : admin, rh, enseignant (le sien seulement — contrôlé en route)
 */
const getHeuresResume = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ success: false, message: 'ID invalide.' });
  }

  // Paramètre optionnel ?annee=2 pour cibler une année spécifique
  const anneeParam = req.query.annee ? parseInt(req.query.annee, 10) : null;

  try {
    // 1. Vérification existence enseignant
    const ensRows = await query(
      'SELECT id, nom, prenom FROM enseignants WHERE id = ? LIMIT 1',
      [id]
    );
    if (ensRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Enseignant introuvable (ID : ${id}).`,
      });
    }

    // 2. Résumé global depuis la vue (année active ou spécifiée)
    let resumeRows;
    if (anneeParam) {
      resumeRows = await query(
        `SELECT *
         FROM   vue_heures_enseignant
         WHERE  id_enseignant = ?
         AND    id_annee      = ?
         LIMIT  1`,
        [id, anneeParam]
      );
    } else {
      resumeRows = await query(
        `SELECT *
         FROM   vue_heures_enseignant
         WHERE  id_enseignant = ?
         AND    id_annee = (
           SELECT id FROM annees_academiques WHERE active = 1 LIMIT 1
         )
         LIMIT 1`,
        [id]
      );
    }

    // 3. Récupération de l'année concernée (active par défaut)
    const anneeRows = anneeParam
      ? await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [anneeParam])
      : await query('SELECT * FROM annees_academiques WHERE active = 1 LIMIT 1');

    const annee = anneeRows[0] || null;

    // 4. Détail mensuel des heures pour les graphiques (répartition CM/TD/TP par mois)
    const detailMensuel = await query(
      `SELECT
         DATE_FORMAT(h.date_cours, '%Y-%m')  AS mois,
         DATE_FORMAT(h.date_cours, '%b %Y')  AS mois_libelle,
         h.type_heure,
         SUM(h.duree)                         AS total_brut,
         COUNT(*)                             AS nb_seances
       FROM   heures_effectuees h
       WHERE  h.id_enseignant = ?
       AND    h.id_annee      = ?
       GROUP BY mois, h.type_heure
       ORDER BY mois ASC, h.type_heure ASC`,
      [id, annee ? annee.id : 0]
    );

    // 5. Détail par matière (pour le tableau de bord enseignant)
    const detailMatiere = await query(
      `SELECT
         m.id                                AS id_matiere,
         m.intitule_cours,
         m.filiere,
         m.niveau,
         m.volume_horaire_prevu,
         SUM(h.duree)                        AS heures_realisees,
         SUM(CASE WHEN h.type_heure='CM' THEN h.duree ELSE 0 END) AS cm,
         SUM(CASE WHEN h.type_heure='TD' THEN h.duree ELSE 0 END) AS td,
         SUM(CASE WHEN h.type_heure='TP' THEN h.duree ELSE 0 END) AS tp,
         COUNT(*)                            AS nb_seances
       FROM   heures_effectuees h
       JOIN   matieres          m ON m.id = h.id_matiere
       WHERE  h.id_enseignant = ?
       AND    h.id_annee      = ?
       GROUP BY m.id, m.intitule_cours, m.filiere, m.niveau, m.volume_horaire_prevu
       ORDER BY heures_realisees DESC`,
      [id, annee ? annee.id : 0]
    );

    const paiementRows = await query(
      `SELECT
         statut,
         montant_total,
         heures_complementaires,
         nombre_seances_validees,
         date_approuvé,
         date_paiement
       FROM paiements
       WHERE id_enseignant = ? AND id_annee = ?
       LIMIT 1`,
      [id, annee ? annee.id : 0]
    );

    const validationRows = await query(
      `SELECT
         COUNT(*) AS nb_total_seances,
         SUM(CASE WHEN statut_validation = 'validé' THEN 1 ELSE 0 END) AS nb_validees
       FROM heures_effectuees
       WHERE id_enseignant = ? AND id_annee = ?`,
      [id, annee ? annee.id : 0]
    );

    const resume = resumeRows[0] || null;
    const paiement = paiementRows[0] || null;
    const nbTotalSeances = Number(validationRows[0]?.nb_total_seances || 0);
    const nbValidees = Number(validationRows[0]?.nb_validees || 0);
    const tauxValidation = nbTotalSeances > 0 ? Number(((nbValidees / nbTotalSeances) * 100).toFixed(1)) : 0;

    return res.status(200).json({
      success: true,
      data: {
        enseignant: {
          id:    ensRows[0].id,
          nom:   ensRows[0].nom,
          prenom:ensRows[0].prenom,
        },
        annee,
        resume: resume
          ? {
              total_heures_brut:         Number(resume.total_heures_brut),
              heures_cm:                 Number(resume.heures_cm),
              heures_td:                 Number(resume.heures_td),
              heures_tp:                 Number(resume.heures_tp),
              total_heures_equiv:        Number(resume.total_heures_equiv),
              heures_contrat:            Number(resume.heures_contrat),
              heures_normales:           Number(resume.heures_normales),
              heures_complementaires:    Number(resume.heures_complementaires),
              taux_horaire:              Number(resume.taux_horaire),
              montant_complementaires:   Number(resume.montant_complementaires),
              paiement_statut:           paiement?.statut || 'en_attente',
              paiement_montant_total:    Number(paiement?.montant_total || 0),
              paiement_nb_seances_validees: Number(paiement?.nombre_seances_validees || 0),
              validation_nb_total_seances: nbTotalSeances,
              validation_nb_validees:      nbValidees,
              validation_taux_pct:         tauxValidation,
            }
          : null,
        detail_mensuel: detailMensuel,
        detail_matiere: detailMatiere,
      },
    });

  } catch (error) {
    console.error('❌  enseignants.getHeuresResume :', error.message);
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
  delete:          deleteEnseignant,
  getHeuresResume,
};