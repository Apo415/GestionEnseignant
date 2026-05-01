// controllers/stats.controller.js
// ─────────────────────────────────────────────────────────────────────────────
// Dashboard admin et état de paiement global
// ─────────────────────────────────────────────────────────────────────────────

const { query }                  = require('../config/db');
const {
  genererRecapitulatif,
  normaliserCoefficients,
  formaterMontantFCFA,
  formaterDuree,
}                                = require('../utils/calculs');

// =============================================================================
// HELPER PRIVÉ : récupérer l'année active (avec ses coefficients)
// =============================================================================
const getAnneeActive = async () => {
  const rows = await query(
    `SELECT
       a.id, a.libelle, a.date_debut, a.date_fin, a.active
     FROM annees_academiques a
     WHERE a.active = 1
     LIMIT 1`
  );
  if (rows.length === 0) return null;

  const annee = rows[0];
  const coeffRows = await query(
    'SELECT type_heure, coefficient FROM parametres_equivalence WHERE id_annee = ?',
    [annee.id]
  );
  annee.coefficients     = normaliserCoefficients(coeffRows);
  annee.coefficients_raw = coeffRows;
  return annee;
};

// =============================================================================
// GET /api/v1/stats/dashboard
// Toutes les données du tableau de bord admin en une seule réponse
// Les requêtes indépendantes sont exécutées en parallèle via Promise.all
// =============================================================================
const getDashboard = async (req, res) => {
  try {
    // 1. Récupérer l'année active (synchrone — nécessaire pour les autres requêtes)
    const annee = await getAnneeActive();
    if (!annee) {
      return res.status(400).json({
        success: false,
        message: 'Aucune année académique active configurée.',
        code:    'NO_ACTIVE_YEAR',
      });
    }

    // 2. Lancement parallèle de toutes les requêtes indépendantes
    const [
      comptesEnseignants,
      comptesMatieresAnnee,
      heuresMoisCourant,
      enseignantsEnDepassement,
      repartitionParType,
      repartitionParFiliere,
      evolutionMensuelle,
      repartitionParDept,
      derniersSaisies,
      alertesVolume,
    ] = await Promise.all([

      // ── Comptes enseignants (total, permanent, vacataire) ─────────────────
      query(
        `SELECT
           COUNT(*)                                           AS total,
           SUM(CASE WHEN statut = 'permanent'  THEN 1 ELSE 0 END) AS permanents,
           SUM(CASE WHEN statut = 'vacataire'  THEN 1 ELSE 0 END) AS vacataires
         FROM enseignants`
      ),

      // ── Matières de l'année active ────────────────────────────────────────
      query(
        'SELECT COUNT(*) AS total FROM matieres WHERE id_annee = ?',
        [annee.id]
      ),

      // ── Heures saisies ce mois-ci (mois calendaire courant) ──────────────
      query(
        `SELECT
           COUNT(*)                  AS nb_seances,
           COALESCE(SUM(duree), 0)  AS total_heures
         FROM heures_effectuees
         WHERE id_annee = ?
         AND   YEAR(date_saisie)  = YEAR(CURRENT_DATE())
         AND   MONTH(date_saisie) = MONTH(CURRENT_DATE())`,
        [annee.id]
      ),

      // ── Enseignants en dépassement (heures comp > 0) ──────────────────────
      query(
        `SELECT
           id_enseignant,
           nom_complet,
           grade,
           statut,
           nom_departement,
           ROUND(heures_complementaires, 2)  AS heures_complementaires,
           ROUND(montant_complementaires, 2) AS montant_complementaires,
           ROUND(total_heures_equiv, 2)      AS total_heures_equiv,
           heures_contrat
         FROM vue_heures_enseignant
         WHERE id_annee = ?
         AND   heures_complementaires > 0
         ORDER BY montant_complementaires DESC
         LIMIT 10`,
        [annee.id]
      ),

      // ── Répartition CM / TD / TP (nb séances + heures) ───────────────────
      query(
        `SELECT
           type_heure,
           COUNT(*)                 AS nb_seances,
           ROUND(SUM(duree), 2)    AS total_heures
         FROM heures_effectuees
         WHERE id_annee = ?
         GROUP BY type_heure
         ORDER BY FIELD(type_heure, 'CM', 'TD', 'TP')`,
        [annee.id]
      ),

      // ── Répartition par filière ───────────────────────────────────────────
      query(
        `SELECT
           m.filiere,
           COUNT(DISTINCT h.id_enseignant)  AS nb_enseignants,
           COUNT(h.id)                      AS nb_seances,
           ROUND(SUM(h.duree), 2)           AS total_heures
         FROM      heures_effectuees h
         JOIN      matieres          m ON m.id = h.id_matiere
         WHERE h.id_annee = ?
         GROUP BY m.filiere
         ORDER BY total_heures DESC`,
        [annee.id]
      ),

      // ── Évolution mensuelle sur les 12 derniers mois ─────────────────────
      query(
        `SELECT
           DATE_FORMAT(date_cours, '%Y-%m')   AS periode,
           DATE_FORMAT(date_cours, '%b %Y')   AS periode_libelle,
           COUNT(*)                            AS nb_seances,
           ROUND(SUM(duree), 2)               AS total_heures,
           ROUND(SUM(CASE WHEN type_heure='CM' THEN duree ELSE 0 END), 2) AS cm,
           ROUND(SUM(CASE WHEN type_heure='TD' THEN duree ELSE 0 END), 2) AS td,
           ROUND(SUM(CASE WHEN type_heure='TP' THEN duree ELSE 0 END), 2) AS tp
         FROM heures_effectuees
         WHERE date_cours >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
         GROUP BY periode, periode_libelle
         ORDER BY periode ASC`,
        []
      ),

      // ── Répartition par département ───────────────────────────────────────
      query(
        `SELECT
           d.id,
           d.nom_departement,
           d.code_departement,
           COUNT(DISTINCT e.id)              AS nb_enseignants,
           COUNT(DISTINCT h.id)              AS nb_seances,
           ROUND(COALESCE(SUM(h.duree), 0), 2) AS total_heures
         FROM      departements       d
         LEFT JOIN enseignants        e ON e.id_departement = d.id
         LEFT JOIN heures_effectuees  h ON h.id_enseignant = e.id AND h.id_annee = ?
         GROUP BY d.id, d.nom_departement, d.code_departement
         ORDER BY total_heures DESC`,
        [annee.id]
      ),

      // ── 5 dernières saisies (journal d'activité) ──────────────────────────
      query(
        `SELECT
           h.id,
           h.date_cours,
           h.type_heure,
           h.duree,
           h.date_saisie,
           CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
           m.intitule_cours,
           u.nom_complet                AS saisie_par_nom
         FROM      heures_effectuees h
         JOIN      enseignants        e ON e.id = h.id_enseignant
         JOIN      matieres           m ON m.id = h.id_matiere
         JOIN      utilisateurs       u ON u.id = h.saisie_par
         WHERE h.id_annee = ?
         ORDER BY h.date_saisie DESC
         LIMIT 5`,
        [annee.id]
      ),

      // ── Alertes : matières avec volume réalisé > volume prévu ────────────
      query(
        `SELECT
           m.id,
           m.intitule_cours,
           m.filiere,
           m.niveau,
           m.volume_horaire_prevu,
           ROUND(SUM(h.duree), 2)                          AS volume_realise,
           ROUND((SUM(h.duree) / m.volume_horaire_prevu) * 100, 1) AS taux_realisation
         FROM      matieres          m
         LEFT JOIN heures_effectuees h ON h.id_matiere = m.id AND h.id_annee = ?
         WHERE m.id_annee = ?
         GROUP BY m.id, m.intitule_cours, m.filiere, m.niveau, m.volume_horaire_prevu
         HAVING taux_realisation IS NOT NULL AND taux_realisation >= 90
         ORDER BY taux_realisation DESC
         LIMIT 8`,
        [annee.id, annee.id]
      ),
    ]);

    // ── Calcul des totaux financiers depuis la vue ─────────────────────────
    const totauxFinanciers = await query(
      `SELECT
         COUNT(*)                                           AS nb_concernes,
         ROUND(SUM(heures_complementaires), 2)             AS total_heures_comp,
         ROUND(SUM(montant_complementaires), 2)            AS total_montant,
         ROUND(AVG(CASE WHEN heures_complementaires > 0 THEN montant_complementaires END), 2) AS montant_moyen
       FROM vue_heures_enseignant
       WHERE id_annee = ?`,
      [annee.id]
    );

    // ── Assemblage de la réponse dashboard ────────────────────────────────
    const comptes = comptesEnseignants[0];

    return res.status(200).json({
      success: true,
      data: {
        // ── Contexte année ────────────────────────────────────────────────
        annee_active: {
          id:           annee.id,
          libelle:      annee.libelle,
          date_debut:   annee.date_debut,
          date_fin:     annee.date_fin,
          coefficients: annee.coefficients,
        },

        // ── KPIs principaux (cartes du haut) ─────────────────────────────
        kpi: {
          total_enseignants:  Number(comptes.total),
          total_permanents:   Number(comptes.permanents),
          total_vacataires:   Number(comptes.vacataires),
          total_matieres:     Number(comptesMatieresAnnee[0]?.total || 0),
          seances_ce_mois:    Number(heuresMoisCourant[0]?.nb_seances || 0),
          heures_ce_mois:     Number(heuresMoisCourant[0]?.total_heures || 0),
          enseignants_en_depassement: enseignantsEnDepassement.length,
          total_montant_complementaires: Number(totauxFinanciers[0]?.total_montant || 0),
          total_montant_formate: formaterMontantFCFA(totauxFinanciers[0]?.total_montant || 0),
        },

        // ── Enseignants en dépassement (alerte financière) ────────────────
        enseignants_en_depassement: enseignantsEnDepassement.map(e => ({
          ...e,
          heures_complementaires: Number(e.heures_complementaires),
          montant_complementaires: Number(e.montant_complementaires),
          montant_formate: formaterMontantFCFA(e.montant_complementaires),
        })),

        // ── Répartition CM / TD / TP ──────────────────────────────────────
        repartition_type_heure: repartitionParType.map(r => ({
          type_heure:   r.type_heure,
          nb_seances:   Number(r.nb_seances),
          total_heures: Number(r.total_heures),
        })),

        // ── Répartition par filière ───────────────────────────────────────
        repartition_filiere: repartitionParFiliere.map(r => ({
          filiere:       r.filiere,
          nb_enseignants:Number(r.nb_enseignants),
          nb_seances:    Number(r.nb_seances),
          total_heures:  Number(r.total_heures),
        })),

        // ── Évolution mensuelle (graphique linéaire) ──────────────────────
        evolution_mensuelle: evolutionMensuelle.map(r => ({
          periode:          r.periode,
          periode_libelle:  r.periode_libelle,
          nb_seances:       Number(r.nb_seances),
          total_heures:     Number(r.total_heures),
          cm: Number(r.cm),
          td: Number(r.td),
          tp: Number(r.tp),
        })),

        // ── Répartition par département (graphique barres) ────────────────
        repartition_departement: repartitionParDept.map(r => ({
          id:               r.id,
          nom_departement:  r.nom_departement,
          code_departement: r.code_departement,
          nb_enseignants:   Number(r.nb_enseignants),
          nb_seances:       Number(r.nb_seances),
          total_heures:     Number(r.total_heures),
        })),

        // ── Journal : 5 dernières saisies ─────────────────────────────────
        dernieres_saisies: derniersSaisies,

        // ── Alertes matières ──────────────────────────────────────────────
        alertes_volume: alertesVolume.map(r => ({
          ...r,
          volume_realise:    Number(r.volume_realise),
          taux_realisation:  Number(r.taux_realisation),
          surcharge:         Number(r.taux_realisation) >= 100,
        })),

        // ── Synthèse financière ───────────────────────────────────────────
        synthese_financiere: {
          nb_enseignants_concernes: Number(totauxFinanciers[0]?.nb_concernes || 0),
          total_heures_complementaires: Number(totauxFinanciers[0]?.total_heures_comp || 0),
          total_montant_brut:     Number(totauxFinanciers[0]?.total_montant || 0),
          montant_moyen:          Number(totauxFinanciers[0]?.montant_moyen || 0),
          total_montant_formate:  formaterMontantFCFA(totauxFinanciers[0]?.total_montant || 0),
        },

        // ── Méta ──────────────────────────────────────────────────────────
        meta: {
          genere_le: new Date().toISOString(),
          genere_par: req.user.nom_complet,
        },
      },
    });

  } catch (error) {
    console.error('❌  stats.getDashboard :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// GET /api/v1/stats/etat-paiement?annee=X&departement=Y
// Tableau complet pour générer la fiche de paie de tous les enseignants
// =============================================================================
const getEtatPaiement = async (req, res) => {
  try {
    const anneeParam = req.query.annee      ? parseInt(req.query.annee, 10)      : null;
    const deptParam  = req.query.departement ? parseInt(req.query.departement, 10) : null;

    // ── 1. Résoudre l'année ───────────────────────────────────────────────
    let annee;
    if (anneeParam) {
      const rows = await query(
        'SELECT id, libelle, date_debut, date_fin, active FROM annees_academiques WHERE id = ? LIMIT 1',
        [anneeParam]
      );
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: `Année académique ID ${anneeParam} introuvable.` });
      }
      annee = rows[0];
    } else {
      annee = await getAnneeActive();
      if (!annee) {
        return res.status(400).json({ success: false, message: 'Aucune année active.', code: 'NO_ACTIVE_YEAR' });
      }
    }

    // ── 2. Récupérer les coefficients de l'année ──────────────────────────
    const coeffRows = await query(
      'SELECT type_heure, coefficient FROM parametres_equivalence WHERE id_annee = ?',
      [annee.id]
    );
    if (coeffRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: `Aucun coefficient d'équivalence défini pour l'année "${annee.libelle}". Configurez-les avant de générer l'état de paiement.`,
        code:    'NO_COEFFICIENTS',
      });
    }
    const coefficients = normaliserCoefficients(coeffRows);

    // ── 3. Récupérer tous les enseignants (avec filtre dept optionnel) ────
    const ensConditions = ['1=1'];
    const ensParams     = [];
    if (deptParam && !isNaN(deptParam)) {
      ensConditions.push('e.id_departement = ?');
      ensParams.push(deptParam);
    }

    const enseignants = await query(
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
         d.id              AS id_departement,
         d.nom_departement,
         d.code_departement
       FROM enseignants  e
       JOIN departements d ON d.id = e.id_departement
       WHERE ${ensConditions.join(' AND ')}
       ORDER BY d.nom_departement ASC, e.nom ASC, e.prenom ASC`,
      ensParams
    );

    // ── 4. Pour chaque enseignant, récupérer ses heures et calculer ────────
    // Requête groupée unique pour toutes les heures de l'année (plus efficace)
    const toutesLesHeures = await query(
      `SELECT
         id_enseignant,
         type_heure,
         SUM(duree) AS duree
       FROM heures_effectuees
       WHERE id_annee = ?
       ${deptParam ? 'AND id_enseignant IN (SELECT id FROM enseignants WHERE id_departement = ?)' : ''}
       GROUP BY id_enseignant, type_heure`,
      deptParam ? [annee.id, deptParam] : [annee.id]
    );

    // Indexer les heures par enseignant pour O(1) lookup
    const heuresParEnseignant = {};
    for (const h of toutesLesHeures) {
      if (!heuresParEnseignant[h.id_enseignant]) {
        heuresParEnseignant[h.id_enseignant] = [];
      }
      // Dépiler en séances individuelles normalisées pour calculerHeuresEquivalentes
      heuresParEnseignant[h.id_enseignant].push({
        type_heure: h.type_heure,
        duree:      Number(h.duree),
      });
    }

    // ── 5. Générer le récapitulatif pour chaque enseignant ─────────────────
    const lignes = [];
    let totalMontantGlobal        = 0;
    let totalHeuresEquivGlobal    = 0;
    let totalHeuresCompGlobal     = 0;
    let nbAvecComplementaires     = 0;

    for (const ens of enseignants) {
      const heuresEns  = heuresParEnseignant[ens.id] || [];
      const recap      = genererRecapitulatif(ens, heuresEns, coefficients, annee);

      totalMontantGlobal     += recap.paiement.montant_brut;
      totalHeuresEquivGlobal += recap.heures_equivalentes.total;
      totalHeuresCompGlobal  += recap.contrat.heures_complementaires;
      if (recap.contrat.est_en_depassement) nbAvecComplementaires++;

      // Ligne pour le tableau d'état de paiement
      lignes.push({
        // Identité
        id_enseignant:       ens.id,
        nom_complet:         recap.enseignant.nom_complet,
        nom:                 ens.nom,
        prenom:              ens.prenom,
        grade:               ens.grade,
        statut:              ens.statut,
        nom_departement:     ens.nom_departement,
        code_departement:    ens.code_departement,

        // Heures brutes par type
        heures_cm:           recap.heures_brutes.cm,
        heures_td:           recap.heures_brutes.td,
        heures_tp:           recap.heures_brutes.tp,
        total_heures_brut:   recap.heures_brutes.total,

        // Heures équivalentes
        equiv_cm:            recap.heures_equivalentes.cm,
        equiv_td:            recap.heures_equivalentes.td,
        equiv_tp:            recap.heures_equivalentes.tp,
        total_heures_equiv:  recap.heures_equivalentes.total,

        // Contrat
        heures_contrat:      recap.enseignant.heures_contrat,
        heures_normales:     recap.contrat.heures_normales,
        heures_complementaires: recap.contrat.heures_complementaires,
        est_en_depassement:  recap.contrat.est_en_depassement,
        taux_realisation_pct:recap.contrat.taux_realisation_pct,

        // Paiement
        taux_horaire:        recap.enseignant.taux_horaire,
        montant_brut:        recap.paiement.montant_brut,
        montant_arrondi:     recap.paiement.montant_arrondi,
        montant_formate:     formaterMontantFCFA(recap.paiement.montant_brut),
      });
    }

    // ── 6. Totaux et synthèse ─────────────────────────────────────────────
    const totaux = {
      nb_enseignants:              enseignants.length,
      nb_avec_complementaires:     nbAvecComplementaires,
      nb_sans_complementaires:     enseignants.length - nbAvecComplementaires,
      total_heures_equiv:          Number(totalHeuresEquivGlobal.toFixed(2)),
      total_heures_complementaires:Number(totalHeuresCompGlobal.toFixed(2)),
      total_montant_brut:          Number(totalMontantGlobal.toFixed(2)),
      total_montant_formate:       formaterMontantFCFA(totalMontantGlobal),
    };

    // ── 7. Info département si filtré ────────────────────────────────────
    let departement = null;
    if (deptParam) {
      const deptRows = await query(
        'SELECT id, nom_departement, code_departement, responsable FROM departements WHERE id = ? LIMIT 1',
        [deptParam]
      );
      departement = deptRows[0] || null;
    }

    return res.status(200).json({
      success: true,
      data: {
        // ── Contexte ─────────────────────────────────────────────────────
        annee: {
          id:        annee.id,
          libelle:   annee.libelle,
          date_debut:annee.date_debut,
          date_fin:  annee.date_fin,
        },
        coefficients,
        departement,

        // ── Lignes de l'état de paiement ──────────────────────────────
        lignes,

        // ── Totaux ───────────────────────────────────────────────────
        totaux,

        // ── Méta ────────────────────────────────────────────────────
        meta: {
          genere_le:  new Date().toISOString(),
          genere_par: req.user.nom_complet,
          nb_lignes:  lignes.length,
        },
      },
    });

  } catch (error) {
    console.error('❌  stats.getEtatPaiement :', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

// =============================================================================
// Exports
// =============================================================================
module.exports = {
  getDashboard,
  getEtatPaiement,
};