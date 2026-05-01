// controllers/exports.controller.js
// ─────────────────────────────────────────────────────────────────────────────
// Génération des exports PDF (pdfkit) et Excel (exceljs)
// ─────────────────────────────────────────────────────────────────────────────

const PDFDocument = require('pdfkit');
const ExcelJS     = require('exceljs');
const { query }   = require('../config/db');
const {
  genererRecapitulatif,
  normaliserCoefficients,
  formaterMontantFCFA,
  formaterDuree,
} = require('../utils/calculs');

// =============================================================================
// CONSTANTES DE MISE EN PAGE
// =============================================================================
const ETABLISSEMENT = process.env.NOM_ETABLISSEMENT || 'Université / Grande École';
const COULEURS = {
  primaire:    '#1a3a5c',   // Bleu marine institutionnel
  secondaire:  '#2e86c1',   // Bleu clair
  accent:      '#f39c12',   // Orange / doré
  succes:      '#27ae60',   // Vert
  danger:      '#e74c3c',   // Rouge
  gris_clair:  '#ecf0f1',
  gris_moyen:  '#bdc3c7',
  texte:       '#2c3e50',
  blanc:       '#ffffff',
};

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS PDF PRIVÉS
// ─────────────────────────────────────────────────────────────────────────────

/** Convertit "#rrggbb" en [r, g, b] pour pdfkit */
const hexToRgb = (hex) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
};

/** Dessine l'en-tête commun à tous les PDFs */
const dessinerEntete = (doc, titre, anneeLibelle) => {
  const pageW = doc.page.width;

  // Bande bleue de fond
  doc.rect(0, 0, pageW, 90)
     .fill(COULEURS.primaire);

  // Logo (carré coloré avec initiales)
  doc.rect(30, 15, 55, 55)
     .fill(COULEURS.accent);
  doc.fontSize(18).fillColor(COULEURS.blanc)
     .font('Helvetica-Bold')
     .text('UNI', 33, 32, { width: 50, align: 'center' });

  // Nom établissement
  doc.fontSize(13).fillColor(COULEURS.blanc)
     .font('Helvetica-Bold')
     .text(ETABLISSEMENT, 100, 18, { width: pageW - 140 });

  // Titre du document
  doc.fontSize(10).fillColor(COULEURS.gris_clair)
     .font('Helvetica')
     .text(titre, 100, 38, { width: pageW - 140 });

  // Année académique (badge)
  if (anneeLibelle) {
    const badgeW = 100;
    doc.rect(pageW - badgeW - 20, 25, badgeW, 22)
       .fill(COULEURS.accent);
    doc.fontSize(9).fillColor(COULEURS.blanc)
       .font('Helvetica-Bold')
       .text(anneeLibelle, pageW - badgeW - 20, 31,
             { width: badgeW, align: 'center' });
  }

  // Ligne de séparation sous l'en-tête
  doc.rect(0, 90, pageW, 3).fill(COULEURS.secondaire);
  doc.y = 110;
};

/** Dessine le pied de page */
const dessinerPiedDePage = (doc, generedPar) => {
  const pageW  = doc.page.width;
  const pageH  = doc.page.height;
  const now    = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  doc.rect(0, pageH - 40, pageW, 40).fill(COULEURS.gris_clair);
  doc.fontSize(8).fillColor(COULEURS.texte).font('Helvetica')
     .text(`Document généré le ${now} par ${generedPar}`,
           30, pageH - 27, { width: pageW - 60, align: 'left' });
  doc.text('Document confidentiel — Usage interne uniquement',
           30, pageH - 27, { width: pageW - 60, align: 'right' });
};

/** Dessine un bloc d'info (label + valeur) */
const infoBloc = (doc, x, y, label, valeur, largeur = 180) => {
  doc.fontSize(8).fillColor(COULEURS.secondaire).font('Helvetica-Bold')
     .text(label.toUpperCase(), x, y, { width: largeur });
  doc.fontSize(10).fillColor(COULEURS.texte).font('Helvetica')
     .text(String(valeur ?? '—'), x, y + 11, { width: largeur });
  return y + 28;
};

/** Dessine un tableau simple avec en-tête coloré */
const dessinerTableau = (doc, colonnes, lignes, yDepart, opts = {}) => {
  const {
    couleurEntete   = COULEURS.primaire,
    couleurTexteEnt = COULEURS.blanc,
    hauteurLigne    = 18,
    hauteurEntete   = 22,
    fontSize        = 8,
    pageW           = doc.page.width,
    marginLeft      = 30,
  } = opts;

  const tableW = pageW - marginLeft * 2;
  let x        = marginLeft;
  let y        = yDepart;

  // Calcul des largeurs réelles en pixels
  const totalFlex = colonnes.reduce((s, c) => s + (c.flex || 1), 0);
  const cols = colonnes.map(c => ({
    ...c,
    px: Math.floor(((c.flex || 1) / totalFlex) * tableW),
  }));

  // ── En-tête ────────────────────────────────────────────────────────────────
  doc.rect(x, y, tableW, hauteurEntete).fill(couleurEntete);
  let cx = x;
  cols.forEach((col) => {
    doc.fontSize(fontSize - 1).fillColor(couleurTexteEnt).font('Helvetica-Bold')
       .text(col.label, cx + 3, y + 6, { width: col.px - 6, align: col.align || 'left' });
    cx += col.px;
  });
  y += hauteurEntete;

  // ── Lignes ────────────────────────────────────────────────────────────────
  lignes.forEach((ligne, idx) => {
    // Saut de page si nécessaire
    if (y + hauteurLigne > doc.page.height - 60) {
      doc.addPage();
      dessinerEntete(doc, opts.titre || '', opts.anneeLibelle || '');
      y = doc.y;
      // Ré-afficher l'en-tête du tableau
      doc.rect(marginLeft, y, tableW, hauteurEntete).fill(couleurEntete);
      let cx2 = marginLeft;
      cols.forEach((col) => {
        doc.fontSize(fontSize - 1).fillColor(couleurTexteEnt).font('Helvetica-Bold')
           .text(col.label, cx2 + 3, y + 6, { width: col.px - 6, align: col.align || 'left' });
        cx2 += col.px;
      });
      y += hauteurEntete;
    }

    // Fond alterné
    const fond = ligne._fond
      ? ligne._fond
      : idx % 2 === 0 ? COULEURS.blanc : COULEURS.gris_clair;
    doc.rect(x, y, tableW, hauteurLigne).fill(fond);

    // Bordure subtile
    doc.rect(x, y, tableW, hauteurLigne).stroke(COULEURS.gris_moyen);

    cx = x;
    cols.forEach((col) => {
      const val     = ligne[col.key] ?? '';
      const couleur = ligne._couleurTexte || COULEURS.texte;
      const gras    = ligne._gras;
      doc.fontSize(fontSize)
         .fillColor(couleur)
         .font(gras ? 'Helvetica-Bold' : 'Helvetica')
         .text(String(val), cx + 3, y + 5, {
           width: col.px - 6,
           align: col.align || 'left',
           lineBreak: false,
         });
      cx += col.px;
    });
    y += hauteurLigne;
  });

  return y + 6;
};

// =============================================================================
// 1. FICHE INDIVIDUELLE PDF
// GET /api/v1/exports/fiche/:enseignantId?annee=X
// =============================================================================
const exportFicheIndividuellePDF = async (req, res) => {
  try {
    const enseignantId = parseInt(req.params.enseignantId, 10);
    const anneeParam   = req.query.annee ? parseInt(req.query.annee, 10) : null;

    if (isNaN(enseignantId)) {
      return res.status(400).json({ success: false, message: 'ID enseignant invalide.' });
    }

    // ── 1. Données enseignant ──────────────────────────────────────────────
    const ensRows = await query(
      `SELECT e.*, d.nom_departement, d.code_departement
       FROM enseignants e
       JOIN departements d ON d.id = e.id_departement
       WHERE e.id = ? LIMIT 1`,
      [enseignantId]
    );
    if (ensRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Enseignant introuvable.' });
    }
    const ens = ensRows[0];

    // ── 2. Année académique ────────────────────────────────────────────────
    const anneeRows = anneeParam
      ? await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [anneeParam])
      : await query('SELECT * FROM annees_academiques WHERE active = 1 LIMIT 1');
    if (anneeRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune année académique trouvée.' });
    }
    const annee = anneeRows[0];

    // ── 3. Coefficients ────────────────────────────────────────────────────
    const coeffRows = await query(
      'SELECT type_heure, coefficient FROM parametres_equivalence WHERE id_annee = ?',
      [annee.id]
    );
    const coefficients = normaliserCoefficients(coeffRows);

    // ── 4. Séances de l'enseignant ─────────────────────────────────────────
    const seances = await query(
      `SELECT
         h.date_cours, h.type_heure, h.duree, h.salle, h.observations,
         m.intitule_cours, m.filiere, m.niveau
       FROM heures_effectuees h
       JOIN matieres m ON m.id = h.id_matiere
       WHERE h.id_enseignant = ? AND h.id_annee = ?
       ORDER BY h.date_cours ASC`,
      [enseignantId, annee.id]
    );

    // ── 5. Calcul du récapitulatif ─────────────────────────────────────────
    const recap = genererRecapitulatif(ens, seances, coefficients, annee);

    // ── 6. Construction du PDF ────────────────────────────────────────────
    const doc = new PDFDocument({
      size:    'A4',
      margins: { top: 10, bottom: 50, left: 30, right: 30 },
      info: {
        Title:   `Fiche heures — ${ens.prenom} ${ens.nom}`,
        Author:  ETABLISSEMENT,
        Subject: `Année ${annee.libelle}`,
      },
    });

    // Headers HTTP
    const nomFichier = `fiche_${ens.nom}_${ens.prenom}_${annee.libelle}.pdf`
      .replace(/\s+/g, '_').toLowerCase();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nomFichier}"`);
    doc.pipe(res);

    // ── En-tête ────────────────────────────────────────────────────────────
    dessinerEntete(doc, 'Fiche Récapitulative des Heures d\'Enseignement', annee.libelle);

    // ── Bloc informations enseignant ───────────────────────────────────────
    const pageW = doc.page.width;
    doc.rect(30, doc.y, pageW - 60, 90)
       .fill(COULEURS.gris_clair).stroke(COULEURS.gris_moyen);

    doc.fontSize(11).fillColor(COULEURS.primaire).font('Helvetica-Bold')
       .text('INFORMATIONS ENSEIGNANT', 40, doc.y + 8);
    doc.y += 26;

    const col1x = 40, col2x = 220, col3x = 390;
    const yInfo = doc.y;
    infoBloc(doc, col1x, yInfo,      'Nom complet', `${ens.prenom} ${ens.nom}`);
    infoBloc(doc, col2x, yInfo,      'Grade',       ens.grade);
    infoBloc(doc, col3x, yInfo,      'Statut',      ens.statut === 'permanent' ? 'Permanent' : 'Vacataire');
    infoBloc(doc, col1x, yInfo + 30, 'Département', ens.nom_departement);
    infoBloc(doc, col2x, yInfo + 30, 'Taux horaire', formaterMontantFCFA(ens.taux_horaire) + '/h');
    infoBloc(doc, col3x, yInfo + 30, 'H. Contrat',  `${ens.heures_contrat}h`);

    doc.y = yInfo + 68;

    // ── Tableau des séances ────────────────────────────────────────────────
    doc.fontSize(11).fillColor(COULEURS.primaire).font('Helvetica-Bold')
       .text('DÉTAIL DES SÉANCES', 30, doc.y + 6);
    doc.y += 22;

    const colsSeances = [
      { key: 'date',     label: 'Date',     flex: 1.5, align: 'center' },
      { key: 'matiere',  label: 'Matière',  flex: 4 },
      { key: 'type',     label: 'Type',     flex: 0.8, align: 'center' },
      { key: 'duree',    label: 'Durée',    flex: 1,   align: 'center' },
      { key: 'salle',    label: 'Salle',    flex: 1.2, align: 'center' },
    ];

    const lignesSeances = seances.map(s => ({
      date:    new Date(s.date_cours).toLocaleDateString('fr-FR'),
      matiere: `${s.intitule_cours} (${s.niveau})`,
      type:    s.type_heure,
      duree:   formaterDuree(Number(s.duree)),
      salle:   s.salle || '—',
    }));

    // Ligne de total des séances
    lignesSeances.push({
      date:    '',
      matiere: `TOTAL — ${seances.length} séance(s)`,
      type:    '',
      duree:   formaterDuree(recap.heures_brutes.total),
      salle:   '',
      _fond:   COULEURS.secondaire,
      _couleurTexte: COULEURS.blanc,
      _gras:   true,
    });

    doc.y = dessinerTableau(doc, colsSeances, lignesSeances, doc.y, {
      titre:       'Fiche Récapitulative des Heures d\'Enseignement',
      anneeLibelle: annee.libelle,
    });

    // ── Tableau récapitulatif CM/TD/TP ────────────────────────────────────
    doc.fontSize(11).fillColor(COULEURS.primaire).font('Helvetica-Bold')
       .text('RÉCAPITULATIF PAR TYPE D\'HEURE', 30, doc.y + 8);
    doc.y += 24;

    const colsRecap = [
      { key: 'type',    label: 'Type',          flex: 1.5, align: 'center' },
      { key: 'coeff',   label: 'Coefficient',   flex: 1.5, align: 'center' },
      { key: 'brut',    label: 'Heures brutes', flex: 2,   align: 'center' },
      { key: 'equiv',   label: 'H. équivalentes', flex: 2, align: 'center' },
    ];

    const lignesRecap = [
      {
        type:  'Cours Magistraux (CM)',
        coeff: `× ${coefficients.CM}`,
        brut:  formaterDuree(recap.heures_brutes.cm),
        equiv: formaterDuree(recap.heures_equivalentes.cm),
      },
      {
        type:  'Travaux Dirigés (TD)',
        coeff: `× ${coefficients.TD}`,
        brut:  formaterDuree(recap.heures_brutes.td),
        equiv: formaterDuree(recap.heures_equivalentes.td),
      },
      {
        type:  'Travaux Pratiques (TP)',
        coeff: `× ${coefficients.TP}`,
        brut:  formaterDuree(recap.heures_brutes.tp),
        equiv: formaterDuree(recap.heures_equivalentes.tp),
      },
      {
        type:  'TOTAL ÉQUIVALENT',
        coeff: '',
        brut:  formaterDuree(recap.heures_brutes.total),
        equiv: formaterDuree(recap.heures_equivalentes.total),
        _fond: COULEURS.primaire,
        _couleurTexte: COULEURS.blanc,
        _gras: true,
      },
    ];

    doc.y = dessinerTableau(doc, colsRecap, lignesRecap, doc.y);

    // ── Bloc calcul financier ──────────────────────────────────────────────
    doc.fontSize(11).fillColor(COULEURS.primaire).font('Helvetica-Bold')
       .text('CALCUL DES HEURES COMPLÉMENTAIRES', 30, doc.y + 8);
    doc.y += 24;

    const blocH = 130;
    doc.rect(30, doc.y, pageW - 60, blocH)
       .fill(COULEURS.gris_clair).stroke(COULEURS.gris_moyen);

    const bx = 50, by = doc.y + 12;
    const lblStyle = () => doc.fontSize(9).fillColor(COULEURS.secondaire).font('Helvetica-Bold');
    const valStyle = () => doc.fontSize(11).fillColor(COULEURS.texte).font('Helvetica');

    // Ligne 1 : heures contrat / normales / complémentaires
    lblStyle().text('Heures au contrat', bx, by);
    valStyle().text(`${recap.enseignant.heures_contrat}h`, bx, by + 12);

    lblStyle().text('Heures équivalentes réalisées', bx + 160, by);
    valStyle().text(`${recap.heures_equivalentes.total}h`, bx + 160, by + 12);

    lblStyle().text('Heures normales', bx + 320, by);
    valStyle().text(`${recap.contrat.heures_normales}h`, bx + 320, by + 12);

    // Séparateur
    doc.rect(30, by + 34, pageW - 60, 1).fill(COULEURS.gris_moyen);

    // Ligne 2 : heures comp + montant
    lblStyle().text('Heures complémentaires', bx, by + 44);
    const couleurComp = recap.contrat.est_en_depassement ? COULEURS.danger : COULEURS.succes;
    doc.fontSize(14).fillColor(couleurComp).font('Helvetica-Bold')
       .text(`${recap.contrat.heures_complementaires}h`, bx, by + 56);

    lblStyle().text('Taux horaire', bx + 160, by + 44);
    valStyle().text(formaterMontantFCFA(recap.enseignant.taux_horaire) + '/h', bx + 160, by + 56);

    // MONTANT (en évidence)
    doc.rect(bx + 290, by + 36, 210, 54).fill(COULEURS.primaire);
    doc.fontSize(9).fillColor(COULEURS.blanc).font('Helvetica')
       .text('MONTANT À PAYER', bx + 295, by + 42, { width: 200, align: 'center' });
    doc.fontSize(20).fillColor(COULEURS.accent).font('Helvetica-Bold')
       .text(formaterMontantFCFA(recap.paiement.montant_arrondi), bx + 295, by + 56,
             { width: 200, align: 'center' });

    doc.y += blocH + 16;

    // ── Zone signatures ────────────────────────────────────────────────────
    if (doc.y + 80 > doc.page.height - 70) doc.addPage();

    doc.fontSize(9).fillColor(COULEURS.texte).font('Helvetica')
       .text('Fait à __________________, le __________________', 30, doc.y);
    doc.y += 30;

    const sigW = (pageW - 80) / 3;
    ['L\'Enseignant(e)', 'Le Responsable RH', 'La Direction'].forEach((sig, i) => {
      const sx = 30 + i * (sigW + 10);
      doc.rect(sx, doc.y, sigW, 50).stroke(COULEURS.gris_moyen);
      doc.fontSize(8).fillColor(COULEURS.secondaire).font('Helvetica-Bold')
         .text(sig, sx, doc.y + 4, { width: sigW, align: 'center' });
    });

    doc.y += 65;
    dessinerPiedDePage(doc, req.user.nom_complet);

    doc.end();

  } catch (error) {
    console.error('❌  exports.exportFicheIndividuellePDF :', error.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF.' });
    }
  }
};

// =============================================================================
// 2. ÉTAT GLOBAL EXCEL — tous les enseignants d'une année
// GET /api/v1/exports/etat-global?annee=X&departement=Y
// =============================================================================
const exportEtatGlobalExcel = async (req, res) => {
  try {
    const anneeParam = req.query.annee      ? parseInt(req.query.annee, 10)      : null;
    const deptParam  = req.query.departement ? parseInt(req.query.departement, 10) : null;

    // ── 1. Année ───────────────────────────────────────────────────────────
    const anneeRows = anneeParam
      ? await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [anneeParam])
      : await query('SELECT * FROM annees_academiques WHERE active = 1 LIMIT 1');
    if (anneeRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune année académique trouvée.' });
    }
    const annee = anneeRows[0];

    // ── 2. Coefficients ────────────────────────────────────────────────────
    const coeffRows = await query(
      'SELECT type_heure, coefficient FROM parametres_equivalence WHERE id_annee = ?',
      [annee.id]
    );
    const coefficients = normaliserCoefficients(coeffRows);

    // ── 3. Enseignants ─────────────────────────────────────────────────────
    const ensConditions = ['1=1'];
    const ensParams     = [];
    if (deptParam && !isNaN(deptParam)) {
      ensConditions.push('e.id_departement = ?');
      ensParams.push(deptParam);
    }
    const enseignants = await query(
      `SELECT e.*, d.nom_departement, d.code_departement
       FROM enseignants e JOIN departements d ON d.id = e.id_departement
       WHERE ${ensConditions.join(' AND ')}
       ORDER BY d.nom_departement ASC, e.nom ASC`,
      ensParams
    );

    // ── 4. Toutes les heures de l'année (en une requête groupée) ──────────
    const toutesHeures = await query(
      `SELECT id_enseignant, type_heure, SUM(duree) AS duree
       FROM heures_effectuees WHERE id_annee = ?
       ${deptParam ? 'AND id_enseignant IN (SELECT id FROM enseignants WHERE id_departement = ?)' : ''}
       GROUP BY id_enseignant, type_heure`,
      deptParam ? [annee.id, deptParam] : [annee.id]
    );
    const heuresMap = {};
    for (const h of toutesHeures) {
      if (!heuresMap[h.id_enseignant]) heuresMap[h.id_enseignant] = [];
      heuresMap[h.id_enseignant].push({ type_heure: h.type_heure, duree: Number(h.duree) });
    }

    // ── 5. Toutes les séances (pour feuille Détail) ───────────────────────
    const toutesSeances = await query(
      `SELECT
         h.date_cours, h.type_heure, h.duree, h.salle, h.observations, h.date_saisie,
         CONCAT(e.prenom, ' ', e.nom) AS enseignant_nom,
         e.grade, e.statut,
         d.nom_departement,
         m.intitule_cours, m.filiere, m.niveau,
         u.nom_complet AS saisie_par_nom
       FROM heures_effectuees h
       JOIN enseignants e ON e.id = h.id_enseignant
       JOIN departements d ON d.id = e.id_departement
       JOIN matieres m ON m.id = h.id_matiere
       JOIN utilisateurs u ON u.id = h.saisie_par
       WHERE h.id_annee = ?
       ${deptParam ? 'AND e.id_departement = ?' : ''}
       ORDER BY e.nom ASC, h.date_cours ASC`,
      deptParam ? [annee.id, deptParam] : [annee.id]
    );

    // ── 6. Calcul des récapitulatifs ───────────────────────────────────────
    const recaps = enseignants.map(ens =>
      genererRecapitulatif(ens, heuresMap[ens.id] || [], coefficients, annee)
    );

    // ── 7. Création du workbook Excel ─────────────────────────────────────
    const wb = new ExcelJS.Workbook();
    wb.creator  = req.user.nom_complet;
    wb.created  = new Date();
    wb.modified = new Date();
    wb.properties.date1904 = false;

    // ── FEUILLE 1 : Récapitulatif ─────────────────────────────────────────
    const ws1 = wb.addWorksheet('Récapitulatif', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
    });

    // Titre de la feuille
    ws1.mergeCells('A1:N1');
    ws1.getCell('A1').value = `ÉTAT DE PAIEMENT — ${ETABLISSEMENT} — Année ${annee.libelle}`;
    ws1.getCell('A1').font  = { size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    ws1.getCell('A1').fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1a3a5c' } };
    ws1.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getRow(1).height = 28;

    // Sous-titre
    ws1.mergeCells('A2:N2');
    ws1.getCell('A2').value = `Coefficients : CM × ${coefficients.CM} | TD × ${coefficients.TD} | TP × ${coefficients.TP}   |   Généré le ${new Date().toLocaleDateString('fr-FR')} par ${req.user.nom_complet}`;
    ws1.getCell('A2').font  = { size: 9, italic: true, color: { argb: 'FF2e86c1' } };
    ws1.getRow(2).height = 16;

    // En-têtes colonnes
    const entetes = [
      { header: 'Nom',        key: 'nom',        width: 16 },
      { header: 'Prénom',     key: 'prenom',      width: 16 },
      { header: 'Grade',      key: 'grade',       width: 22 },
      { header: 'Statut',     key: 'statut',      width: 12 },
      { header: 'Département',key: 'dept',        width: 18 },
      { header: 'H.CM',       key: 'hcm',         width: 8  },
      { header: 'H.TD',       key: 'htd',         width: 8  },
      { header: 'H.TP',       key: 'htp',         width: 8  },
      { header: 'H.Brut',     key: 'hbrut',       width: 8  },
      { header: 'H.Equiv',    key: 'hequiv',      width: 9  },
      { header: 'H.Contrat',  key: 'hcontrat',    width: 10 },
      { header: 'H.Comp.',    key: 'hcomp',       width: 9  },
      { header: 'Taux/h (FCFA)',key: 'taux',      width: 13 },
      { header: 'MONTANT (FCFA)', key: 'montant', width: 16 },
    ];

    ws1.columns = entetes;
    const rowEntete = ws1.getRow(3);
    rowEntete.values = entetes.map(e => e.header);
    rowEntete.height = 22;
    rowEntete.eachCell(cell => {
      cell.font      = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
      cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2e86c1' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border    = {
        top: { style: 'thin' }, bottom: { style: 'thin' },
        left: { style: 'thin' }, right: { style: 'thin' },
      };
    });

    // Données
    let totMontant = 0, totEquiv = 0, totComp = 0;
    recaps.forEach((recap, idx) => {
      const row = ws1.addRow([
        recap.enseignant.nom,
        recap.enseignant.prenom,
        recap.enseignant.grade,
        recap.enseignant.statut,
        recap.enseignant.nom_departement,
        recap.heures_brutes.cm,
        recap.heures_brutes.td,
        recap.heures_brutes.tp,
        recap.heures_brutes.total,
        recap.heures_equivalentes.total,
        recap.enseignant.heures_contrat,
        recap.contrat.heures_complementaires,
        recap.enseignant.taux_horaire,
        recap.paiement.montant_arrondi,
      ]);

      // Fond alterné
      const fondArgb = idx % 2 === 0 ? 'FFFFFFFF' : 'FFecf0f1';
      row.eachCell(cell => {
        cell.fill   = { type: 'pattern', pattern: 'solid', fgColor: { argb: fondArgb } };
        cell.border = { top: { style: 'hair' }, bottom: { style: 'hair' }, left: { style: 'hair' }, right: { style: 'hair' } };
        cell.alignment = { vertical: 'middle' };
      });

      // Mettre en rouge les heures complémentaires > 0
      if (recap.contrat.est_en_depassement) {
        row.getCell(12).font = { bold: true, color: { argb: 'FFe74c3c' } };
        row.getCell(14).font = { bold: true, color: { argb: 'FFe74c3c' } };
      }

      totMontant += recap.paiement.montant_arrondi;
      totEquiv   += recap.heures_equivalentes.total;
      totComp    += recap.contrat.heures_complementaires;
    });

    // Ligne totaux
    const rowTotaux = ws1.addRow([
      'TOTAUX', '', '', `${recaps.length} enseignant(s)`, '',
      '', '', '', '',
      Math.round(totEquiv * 100) / 100,
      '',
      Math.round(totComp * 100) / 100,
      '',
      totMontant,
    ]);
    rowTotaux.height = 22;
    rowTotaux.eachCell(cell => {
      cell.font   = { bold: true, size: 11, color: { argb: 'FF2c3e50' } };
      cell.fill   = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFf39c12' } };
      cell.border = { top: { style: 'medium' }, bottom: { style: 'medium' }, left: { style: 'thin' }, right: { style: 'thin' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    // Filtre automatique sur la ligne d'en-tête
    ws1.autoFilter = { from: 'A3', to: `N3` };

    // Figer la première colonne et l'en-tête
    ws1.views = [{ state: 'frozen', xSplit: 0, ySplit: 3, topLeftCell: 'A4' }];

    // ── FEUILLE 2 : Détail des séances ─────────────────────────────────────
    const ws2 = wb.addWorksheet('Détail séances', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
    });

    const colsDetail = [
      { header: 'Enseignant',   key: 'enseignant', width: 22 },
      { header: 'Département',  key: 'dept',       width: 16 },
      { header: 'Statut',       key: 'statut',     width: 12 },
      { header: 'Date cours',   key: 'date',       width: 14 },
      { header: 'Matière',      key: 'matiere',    width: 30 },
      { header: 'Filière',      key: 'filiere',    width: 14 },
      { header: 'Niveau',       key: 'niveau',     width: 8  },
      { header: 'Type',         key: 'type',       width: 7  },
      { header: 'Durée (h)',    key: 'duree',      width: 10 },
      { header: 'Salle',        key: 'salle',      width: 10 },
      { header: 'Observations', key: 'obs',        width: 28 },
      { header: 'Saisi par',    key: 'saisi_par',  width: 18 },
      { header: 'Date saisie',  key: 'date_saisie',width: 14 },
    ];

    ws2.columns = colsDetail;

    // Titre
    ws2.mergeCells(`A1:M1`);
    ws2.getCell('A1').value = `DÉTAIL DES SÉANCES — Année ${annee.libelle}`;
    ws2.getCell('A1').font  = { size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
    ws2.getCell('A1').fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1a3a5c' } };
    ws2.getCell('A1').alignment = { horizontal: 'center', vertical: 'middle' };
    ws2.getRow(1).height = 24;

    // En-tête
    const enteteDetail = ws2.getRow(2);
    enteteDetail.values = colsDetail.map(c => c.header);
    enteteDetail.height = 20;
    enteteDetail.eachCell(cell => {
      cell.font      = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2e86c1' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border    = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
    });

    toutesSeances.forEach((s, idx) => {
      const row = ws2.addRow([
        s.enseignant_nom,
        s.nom_departement,
        s.statut,
        new Date(s.date_cours).toLocaleDateString('fr-FR'),
        s.intitule_cours,
        s.filiere,
        s.niveau,
        s.type_heure,
        Number(s.duree),
        s.salle || '—',
        s.observations || '',
        s.saisie_par_nom,
        new Date(s.date_saisie).toLocaleDateString('fr-FR'),
      ]);

      const fond = idx % 2 === 0 ? 'FFFFFFFF' : 'FFecf0f1';
      row.eachCell(cell => {
        cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: fond } };
        cell.border    = { top: { style: 'hair' }, bottom: { style: 'hair' }, left: { style: 'hair' }, right: { style: 'hair' } };
        cell.alignment = { vertical: 'middle' };
      });

      // Colorer la cellule type d'heure
      const couleurType = { CM: 'FF1a3a5c', TD: 'FF27ae60', TP: 'FFe67e22' };
      const typeCell = row.getCell(8);
      typeCell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      typeCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: couleurType[s.type_heure] || 'FF999999' } };
      typeCell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    ws2.autoFilter = { from: 'A2', to: 'M2' };
    ws2.views = [{ state: 'frozen', xSplit: 0, ySplit: 2, topLeftCell: 'A3' }];

    // ── Envoi du fichier Excel ─────────────────────────────────────────────
    const nomFichier = `etat_paiement_${annee.libelle}${deptParam ? `_dept${deptParam}` : ''}.xlsx`
      .replace(/\s+/g, '_');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${nomFichier}"`);

    await wb.xlsx.write(res);
    res.end();

  } catch (error) {
    console.error('❌  exports.exportEtatGlobalExcel :', error.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du fichier Excel.' });
    }
  }
};

// =============================================================================
// 3. ÉTAT COMPTABILITÉ PDF
// GET /api/v1/exports/comptabilite?annee=X
// =============================================================================
const exportEtatComptabilitePDF = async (req, res) => {
  try {
    const anneeParam = req.query.annee ? parseInt(req.query.annee, 10) : null;
    const deptParam  = req.query.departement ? parseInt(req.query.departement, 10) : null;

    // ── Données (même logique que getEtatPaiement) ─────────────────────────
    const anneeRows = anneeParam
      ? await query('SELECT * FROM annees_academiques WHERE id = ? LIMIT 1', [anneeParam])
      : await query('SELECT * FROM annees_academiques WHERE active = 1 LIMIT 1');
    if (anneeRows.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucune année académique trouvée.' });
    }
    const annee = anneeRows[0];

    const coeffRows = await query(
      'SELECT type_heure, coefficient FROM parametres_equivalence WHERE id_annee = ?',
      [annee.id]
    );
    const coefficients = normaliserCoefficients(coeffRows);

    const ensConditions = ['1=1'];
    const ensParams = [];
    if (deptParam && !isNaN(deptParam)) {
      ensConditions.push('e.id_departement = ?');
      ensParams.push(deptParam);
    }
    const enseignants = await query(
      `SELECT e.*, d.nom_departement FROM enseignants e
       JOIN departements d ON d.id = e.id_departement
       WHERE ${ensConditions.join(' AND ')} ORDER BY d.nom_departement, e.nom`,
      ensParams
    );

    const toutesHeures = await query(
      `SELECT id_enseignant, type_heure, SUM(duree) AS duree
       FROM heures_effectuees WHERE id_annee = ?
       ${deptParam ? 'AND id_enseignant IN (SELECT id FROM enseignants WHERE id_departement = ?)' : ''}
       GROUP BY id_enseignant, type_heure`,
      deptParam ? [annee.id, deptParam] : [annee.id]
    );
    const heuresMap = {};
    for (const h of toutesHeures) {
      if (!heuresMap[h.id_enseignant]) heuresMap[h.id_enseignant] = [];
      heuresMap[h.id_enseignant].push({ type_heure: h.type_heure, duree: Number(h.duree) });
    }
    const recaps = enseignants.map(ens =>
      genererRecapitulatif(ens, heuresMap[ens.id] || [], coefficients, annee)
    );

    // ── Création PDF ───────────────────────────────────────────────────────
    const doc = new PDFDocument({
      size:    'A4',
      margins: { top: 10, bottom: 50, left: 30, right: 30 },
      info: { Title: `État de paiement comptabilité — ${annee.libelle}`, Author: ETABLISSEMENT },
    });

    const nomFichier = `etat_comptabilite_${annee.libelle}.pdf`.replace(/\s+/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nomFichier}"`);
    doc.pipe(res);

    // ── En-tête ────────────────────────────────────────────────────────────
    dessinerEntete(doc, 'ÉTAT DE PAIEMENT DES HEURES COMPLÉMENTAIRES', annee.libelle);

    // Mention officielle
    doc.fontSize(9).fillColor(COULEURS.texte).font('Helvetica-Oblique')
       .text(
         `Document établi par le Service des Ressources Humaines — À transmettre au Service de la Comptabilité`,
         30, doc.y, { width: doc.page.width - 60, align: 'center' }
       );
    doc.y += 16;

    // ── Tableau principal ──────────────────────────────────────────────────
    const colsCompta = [
      { key: 'n',       label: 'N°',       flex: 0.4, align: 'center' },
      { key: 'nom',     label: 'Nom & Prénom', flex: 2.8 },
      { key: 'grade',   label: 'Grade',    flex: 1.6 },
      { key: 'dept',    label: 'Dépt.',    flex: 1.2 },
      { key: 'hcomp',   label: 'H.Comp.', flex: 0.9, align: 'center' },
      { key: 'taux',    label: 'Taux/h',  flex: 1.3, align: 'right' },
      { key: 'montant', label: 'MONTANT', flex: 1.8, align: 'right' },
    ];

    let totalGlobal = 0;
    const lignesCompta = recaps.map((r, i) => {
      totalGlobal += r.paiement.montant_arrondi;
      return {
        n:       i + 1,
        nom:     `${r.enseignant.prenom} ${r.enseignant.nom}`,
        grade:   r.enseignant.grade.replace('Maître de Conférences', 'MC').replace('Maître-Assistant', 'MA'),
        dept:    r.enseignant.nom_departement,
        hcomp:   `${r.contrat.heures_complementaires}h`,
        taux:    formaterMontantFCFA(r.enseignant.taux_horaire),
        montant: formaterMontantFCFA(r.paiement.montant_arrondi),
        _fond:   r.contrat.est_en_depassement ? null : 'FFf8f8f8',
        _couleurTexte: r.contrat.est_en_depassement ? COULEURS.texte : COULEURS.gris_moyen,
      };
    });

    // Ligne totaux
    lignesCompta.push({
      n:       '',
      nom:     `TOTAL GÉNÉRAL — ${recaps.filter(r => r.contrat.est_en_depassement).length} bénéficiaire(s)`,
      grade:   '', dept: '', hcomp: '',
      taux:    '',
      montant: formaterMontantFCFA(totalGlobal),
      _fond:   COULEURS.primaire,
      _couleurTexte: COULEURS.blanc,
      _gras:   true,
    });

    doc.y = dessinerTableau(doc, colsCompta, lignesCompta, doc.y, {
      couleurEntete: COULEURS.primaire,
      hauteurLigne:  20,
      titre: 'ÉTAT DE PAIEMENT DES HEURES COMPLÉMENTAIRES',
      anneeLibelle: annee.libelle,
    });

    // ── Zone signatures ────────────────────────────────────────────────────
    const pageW = doc.page.width;

    if (doc.y + 140 > doc.page.height - 60) doc.addPage();

    doc.y += 20;
    doc.fontSize(9).fillColor(COULEURS.texte).font('Helvetica')
       .text(`Arrêté le présent état à la somme de : ${formaterMontantFCFA(totalGlobal)}`,
             30, doc.y, { width: pageW - 60 });
    doc.y += 20;
    doc.text(`Fait à __________________, le __________________`,
             30, doc.y, { width: pageW - 60 });
    doc.y += 40;

    // 3 blocs signatures avec espace pour cachet
    const sigW = (pageW - 90) / 3;
    const sigs = [
      { titre: 'Le Responsable RH', sous: '(Nom, Cachet et Signature)' },
      { titre: 'Le Directeur Financier', sous: '(Nom, Cachet et Signature)' },
      { titre: 'Visa Direction Générale', sous: '(Nom, Cachet et Signature)' },
    ];

    sigs.forEach((sig, i) => {
      const sx = 30 + i * (sigW + 15);
      doc.rect(sx, doc.y, sigW, 65).stroke(COULEURS.gris_moyen);
      doc.fontSize(9).fillColor(COULEURS.primaire).font('Helvetica-Bold')
         .text(sig.titre, sx + 4, doc.y + 5, { width: sigW - 8, align: 'center' });
      doc.fontSize(7).fillColor(COULEURS.gris_moyen).font('Helvetica-Oblique')
         .text(sig.sous, sx + 4, doc.y + 17, { width: sigW - 8, align: 'center' });
    });

    doc.y += 75;
    dessinerPiedDePage(doc, req.user.nom_complet);
    doc.end();

  } catch (error) {
    console.error('❌  exports.exportEtatComptabilitePDF :', error.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF comptabilité.' });
    }
  }
};

// =============================================================================
// Exports
// =============================================================================
module.exports = {
  exportFicheIndividuellePDF,
  exportEtatGlobalExcel,
  exportEtatComptabilitePDF,
};