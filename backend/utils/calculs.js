// utils/calculs.js
// ─────────────────────────────────────────────────────────────────────────────
// Fonctions utilitaires PURES — aucun accès BDD, aucun effet de bord.
// Testables unitairement et réutilisables dans controllers, exports, etc.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ARRONDI COMPTABLE
 * Arrondi à N décimales (par défaut 2) selon la règle du demi-supérieur.
 * Évite les erreurs floating-point de Math.round().
 * @param {number} val
 * @param {number} decimales
 * @returns {number}
 */
const arrondir = (val, decimales = 2) => {
  const facteur = Math.pow(10, decimales);
  return Math.round((val + Number.EPSILON) * facteur) / facteur;
};

// =============================================================================
// 1. calculerHeuresEquivalentes
// =============================================================================

/**
 * Calcule les heures équivalentes à partir d'une liste de séances et des
 * coefficients CM/TD/TP de l'année académique.
 *
 * @param {Array<{type_heure: string, duree: number}>} heures
 *   Liste des séances brutes. `duree` en heures (ex : 1.5 = 1h30).
 * @param {{CM: number, TD: number, TP: number}} coefficients
 *   Coefficients d'équivalence. Ex : { CM: 1.5, TD: 1.0, TP: 0.75 }
 *
 * @returns {{
 *   totalCM:         number,   // durée brute CM
 *   totalTD:         number,   // durée brute TD
 *   totalTP:         number,   // durée brute TP
 *   totalBrut:       number,   // totalCM + totalTD + totalTP
 *   equivCM:         number,   // totalCM × coeff CM
 *   equivTD:         number,   // totalTD × coeff TD
 *   equivTP:         number,   // totalTP × coeff TP
 *   totalEquivalent: number,   // equivCM + equivTD + equivTP
 *   nbSeances:       number,   // nombre de séances
 *   detail: {CM: {...}, TD: {...}, TP: {...}}
 * }}
 *
 * @throws {TypeError} Si les paramètres ne sont pas dans le bon format
 */
const calculerHeuresEquivalentes = (heures, coefficients) => {
  // ── Validation des entrées ────────────────────────────────────────────────
  if (!Array.isArray(heures)) {
    throw new TypeError('calculerHeuresEquivalentes : "heures" doit être un tableau.');
  }
  if (!coefficients || typeof coefficients !== 'object') {
    throw new TypeError('calculerHeuresEquivalentes : "coefficients" doit être un objet { CM, TD, TP }.');
  }

  const coeffCM = Number(coefficients.CM ?? 1.5);
  const coeffTD = Number(coefficients.TD ?? 1.0);
  const coeffTP = Number(coefficients.TP ?? 0.75);

  if ([coeffCM, coeffTD, coeffTP].some(isNaN)) {
    throw new TypeError('calculerHeuresEquivalentes : les coefficients doivent être des nombres valides.');
  }

  // ── Accumulation par type ─────────────────────────────────────────────────
  let totalCM = 0;
  let totalTD = 0;
  let totalTP = 0;

  for (const seance of heures) {
    const duree = Number(seance.duree);
    if (isNaN(duree) || duree <= 0) continue; // ignorer les durées invalides

    switch (String(seance.type_heure).toUpperCase()) {
      case 'CM': totalCM += duree; break;
      case 'TD': totalTD += duree; break;
      case 'TP': totalTP += duree; break;
      // Les types inconnus sont silencieusement ignorés
    }
  }

  // ── Calcul des équivalences ───────────────────────────────────────────────
  const equivCM = totalCM * coeffCM;
  const equivTD = totalTD * coeffTD;
  const equivTP = totalTP * coeffTP;

  const totalBrut       = arrondir(totalCM + totalTD + totalTP);
  const totalEquivalent = arrondir(equivCM + equivTD + equivTP);

  return {
    // Heures brutes par type
    totalCM:         arrondir(totalCM),
    totalTD:         arrondir(totalTD),
    totalTP:         arrondir(totalTP),
    totalBrut,

    // Heures équivalentes par type
    equivCM:         arrondir(equivCM),
    equivTD:         arrondir(equivTD),
    equivTP:         arrondir(equivTP),
    totalEquivalent,

    // Méta
    nbSeances:       heures.length,

    // Détail structuré (utile pour les exports / tableaux)
    detail: {
      CM: { brut: arrondir(totalCM), coefficient: coeffCM, equivalent: arrondir(equivCM) },
      TD: { brut: arrondir(totalTD), coefficient: coeffTD, equivalent: arrondir(equivTD) },
      TP: { brut: arrondir(totalTP), coefficient: coeffTP, equivalent: arrondir(equivTP) },
    },
  };
};

// =============================================================================
// 2. calculerComplementaires
// =============================================================================

/**
 * Détermine les heures normales et complémentaires à partir du total équivalent
 * et du quota contractuel de l'enseignant.
 *
 * Règle métier :
 *   heuresNormales        = MIN(totalEquivalent, heuresContrat)
 *   heuresComplementaires = MAX(0, totalEquivalent - heuresContrat)
 *
 * @param {number} totalEquivalent  Heures équivalentes calculées
 * @param {number} heuresContrat    Quota contractuel de l'enseignant (0 pour vacataires)
 *
 * @returns {{
 *   heuresNormales:        number,
 *   heuresComplementaires: number,
 *   estEnDepassement:      boolean,
 *   tauxDepassement:       number|null,  // en % (null si contrat = 0)
 *   ecart:                 number,       // totalEquiv - heuresContrat (négatif = sous-réalisation)
 * }}
 */
const calculerComplementaires = (totalEquivalent, heuresContrat) => {
  const equiv   = Number(totalEquivalent);
  const contrat = Number(heuresContrat);

  if (isNaN(equiv)) {
    throw new TypeError('calculerComplementaires : totalEquivalent doit être un nombre.');
  }
  if (isNaN(contrat) || contrat < 0) {
    throw new TypeError('calculerComplementaires : heuresContrat doit être un nombre positif ou nul.');
  }

  const heuresNormales        = arrondir(Math.min(equiv, contrat));
  const heuresComplementaires = arrondir(Math.max(0, equiv - contrat));
  const ecart                 = arrondir(equiv - contrat);
  const estEnDepassement      = heuresComplementaires > 0;

  // Taux de dépassement par rapport au contrat (non défini si contrat = 0)
  const tauxDepassement = contrat > 0
    ? arrondir((heuresComplementaires / contrat) * 100, 1)
    : null;

  // Taux de réalisation du contrat
  const tauxRealisation = contrat > 0
    ? arrondir(Math.min((equiv / contrat) * 100, 100), 1)
    : null;

  return {
    heuresNormales,
    heuresComplementaires,
    estEnDepassement,
    ecart,
    tauxDepassement,
    tauxRealisation,
  };
};

// =============================================================================
// 3. calculerMontant
// =============================================================================

/**
 * Calcule le montant brut à payer pour les heures complémentaires.
 *
 * @param {number} heuresComplementaires  Nombre d'heures complémentaires
 * @param {number} tauxHoraire            Taux horaire en FCFA (ou toute devise)
 *
 * @returns {{
 *   montantBrut:   number,   // heuresComp × tauxHoraire (précis)
 *   arrondi:       number,   // arrondi à l'entier inférieur (pratique comptable FCFA)
 *   tauxHoraire:   number,
 *   heuresPayees:  number,
 * }}
 */
const calculerMontant = (heuresComplementaires, tauxHoraire) => {
  const heures = Number(heuresComplementaires);
  const taux   = Number(tauxHoraire);

  if (isNaN(heures) || heures < 0) {
    throw new TypeError('calculerMontant : heuresComplementaires doit être un nombre positif ou nul.');
  }
  if (isNaN(taux) || taux < 0) {
    throw new TypeError('calculerMontant : tauxHoraire doit être un nombre positif ou nul.');
  }

  const montantBrut = arrondir(heures * taux, 2);

  // En FCFA, on arrondit souvent à la centaine ou à l'entier
  const arrondiEntier  = Math.floor(montantBrut);          // plancher strict
  const arrondiCentaine = Math.floor(montantBrut / 100) * 100; // à la centaine inférieure

  return {
    montantBrut,
    arrondi:         arrondiEntier,       // valeur utilisée par défaut
    arrondiCentaine,
    tauxHoraire:     taux,
    heuresPayees:    heures,
  };
};

// =============================================================================
// 4. genererRecapitulatif
// =============================================================================

/**
 * Génère l'objet récapitulatif complet pour un enseignant.
 * Combine les 3 fonctions précédentes en un seul appel.
 *
 * @param {{
 *   id:            number,
 *   nom:           string,
 *   prenom:        string,
 *   grade:         string,
 *   statut:        string,
 *   taux_horaire:  number,
 *   heures_contrat:number,
 *   nom_departement?: string,
 * }} enseignant  Profil de l'enseignant
 *
 * @param {Array<{type_heure: string, duree: number}>} heures
 *   Séances effectuées par cet enseignant
 *
 * @param {{CM: number, TD: number, TP: number}} coefficients
 *   Coefficients de l'année académique
 *
 * @param {{id: number, libelle: string}} annee
 *   Année académique concernée
 *
 * @returns {Object} Récapitulatif complet prêt pour export PDF/Excel
 */
const genererRecapitulatif = (enseignant, heures, coefficients, annee = null) => {
  // ── Étape 1 : Heures équivalentes ─────────────────────────────────────────
  const equivResult = calculerHeuresEquivalentes(heures, coefficients);

  // ── Étape 2 : Complémentaires ─────────────────────────────────────────────
  const compResult = calculerComplementaires(
    equivResult.totalEquivalent,
    enseignant.heures_contrat || 0
  );

  // ── Étape 3 : Montant ─────────────────────────────────────────────────────
  const montantResult = calculerMontant(
    compResult.heuresComplementaires,
    enseignant.taux_horaire || 0
  );

  // ── Assemblage final ──────────────────────────────────────────────────────
  return {
    // Identité
    enseignant: {
      id:              enseignant.id,
      nom:             enseignant.nom,
      prenom:          enseignant.prenom,
      nom_complet:     `${enseignant.prenom} ${enseignant.nom}`,
      grade:           enseignant.grade,
      statut:          enseignant.statut,
      taux_horaire:    Number(enseignant.taux_horaire || 0),
      heures_contrat:  Number(enseignant.heures_contrat || 0),
      nom_departement: enseignant.nom_departement || null,
    },

    // Année
    annee: annee ? { id: annee.id, libelle: annee.libelle } : null,

    // Heures brutes
    heures_brutes: {
      cm:    equivResult.totalCM,
      td:    equivResult.totalTD,
      tp:    equivResult.totalTP,
      total: equivResult.totalBrut,
    },

    // Coefficients appliqués
    coefficients: {
      CM: coefficients.CM,
      TD: coefficients.TD,
      TP: coefficients.TP,
    },

    // Heures équivalentes
    heures_equivalentes: {
      cm:    equivResult.equivCM,
      td:    equivResult.equivTD,
      tp:    equivResult.equivTP,
      total: equivResult.totalEquivalent,
      detail: equivResult.detail,
    },

    // Analyse contrat
    contrat: {
      quota:                  Number(enseignant.heures_contrat || 0),
      heures_normales:        compResult.heuresNormales,
      heures_complementaires: compResult.heuresComplementaires,
      est_en_depassement:     compResult.estEnDepassement,
      ecart:                  compResult.ecart,
      taux_realisation_pct:   compResult.tauxRealisation,
      taux_depassement_pct:   compResult.tauxDepassement,
    },

    // Paiement
    paiement: {
      taux_horaire:    montantResult.tauxHoraire,
      heures_payees:   montantResult.heuresPayees,
      montant_brut:    montantResult.montantBrut,
      montant_arrondi: montantResult.arrondi,
    },

    // Méta
    meta: {
      nb_seances:     equivResult.nbSeances,
      genere_le:      new Date().toISOString(),
    },
  };
};

// =============================================================================
// 5. HELPERS ADDITIONNELS
// =============================================================================

/**
 * Formate un montant en FCFA avec séparateurs de milliers.
 * @param {number} montant
 * @returns {string}  Ex : "125 000 FCFA"
 */
const formaterMontantFCFA = (montant) => {
  return `${Math.floor(montant).toLocaleString('fr-FR')} FCFA`;
};

/**
 * Formate une durée décimale en heures et minutes lisibles.
 * @param {number} heuresDecimales  Ex : 1.5
 * @returns {string}                Ex : "1h30"
 */
const formaterDuree = (heuresDecimales) => {
  const h  = Math.floor(heuresDecimales);
  const m  = Math.round((heuresDecimales - h) * 60);
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
};

/**
 * Normalise un tableau de coefficients depuis la BDD vers l'objet { CM, TD, TP }.
 * La BDD retourne [{ type_heure: 'CM', coefficient: '1.5' }, ...]
 * @param {Array<{type_heure: string, coefficient: number|string}>} rows
 * @returns {{CM: number, TD: number, TP: number}}
 */
const normaliserCoefficients = (rows) => {
  const result = { CM: 1.5, TD: 1.0, TP: 0.75 }; // valeurs par défaut
  if (!Array.isArray(rows)) return result;
  for (const row of rows) {
    if (row.type_heure && result.hasOwnProperty(row.type_heure)) {
      result[row.type_heure] = Number(row.coefficient);
    }
  }
  return result;
};

// =============================================================================
// Exports
// =============================================================================
module.exports = {
  arrondir,
  calculerHeuresEquivalentes,
  calculerComplementaires,
  calculerMontant,
  genererRecapitulatif,
  formaterMontantFCFA,
  formaterDuree,
  normaliserCoefficients,
};