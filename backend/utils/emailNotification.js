// backend/utils/emailNotification.js
// ─────────────────────────────────────────────────────────────────────────────
// Notifications email via Nodemailer
// Mode développement : utilise Ethereal (compte de test temporaire auto-créé)
// Mode production    : utilise les variables SMTP du .env
// ─────────────────────────────────────────────────────────────────────────────

const nodemailer = require('nodemailer');
require('dotenv').config();

// =============================================================================
// CONFIGURATION DU TRANSPORTEUR
// =============================================================================

let transporter = null;

/**
 * Initialise le transporteur Nodemailer.
 * En développement, crée un compte Ethereal automatiquement si aucune config SMTP.
 * En production, utilise les variables d'env SMTP_*.
 */
const getTransporter = async () => {
  if (transporter) return transporter;

  const isProd = process.env.NODE_ENV === 'production';
  const hasSmtp = process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

  if (isProd && hasSmtp) {
    // ── Mode production ─────────────────────────────────────────────────────
    transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST,
      port:   Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true', // true pour 465, false pour 587
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
    });

    console.log(`📧  SMTP configuré : ${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}`);

  } else {
    // ── Mode développement : compte Ethereal temporaire ─────────────────────
    const testAccount = await nodemailer.createTestAccount();

    transporter = nodemailer.createTransport({
      host:   'smtp.ethereal.email',
      port:   587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    console.log('📧  Mode email : Ethereal (développement)');
    console.log(`    → Compte test : ${testAccount.user}`);
    console.log(`    → Voir les emails sur : https://ethereal.email`);
  }

  return transporter;
};

// =============================================================================
// CONSTANTES VISUELLES DES EMAILS
// =============================================================================

const NOM_APP    = process.env.NOM_ETABLISSEMENT || 'GestionHeures';
const COLOR_MAIN = '#185FA5';
const SUPPORT    = process.env.EMAIL_SUPPORT || 'support@university.ci';
const FROM_EMAIL = process.env.SMTP_FROM || `"${NOM_APP}" <noreply@university.ci>`;

// =============================================================================
// TEMPLATES HTML
// =============================================================================

/**
 * Template de base commun à tous les emails
 */
const baseTemplate = (titre, contenu) => `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${titre}</title>
</head>
<body style="margin:0;padding:0;font-family:'Segoe UI',Arial,sans-serif;background:#f8fafc;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

          <!-- En-tête -->
          <tr>
            <td style="background:${COLOR_MAIN};border-radius:12px 12px 0 0;padding:28px 32px;">
              <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.5px;">
                ${NOM_APP}
              </h1>
              <p style="margin:4px 0 0;color:rgba(255,255,255,0.7);font-size:13px;">
                Gestion des heures d'enseignement
              </p>
            </td>
          </tr>

          <!-- Contenu -->
          <tr>
            <td style="background:#ffffff;padding:32px;border-radius:0 0 12px 12px;
                       box-shadow:0 4px 16px rgba(0,0,0,0.06);">
              <h2 style="margin:0 0 16px;color:#1e293b;font-size:18px;font-weight:600;">
                ${titre}
              </h2>
              ${contenu}
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;">
              <p style="margin:0;color:#94a3b8;font-size:12px;line-height:1.6;">
                Cet email a été envoyé automatiquement par ${NOM_APP}.<br>
                Ne pas répondre à cet email. Pour toute assistance : 
                <a href="mailto:${SUPPORT}" style="color:${COLOR_MAIN};">${SUPPORT}</a>
              </p>
            </td>
          </tr>

          <!-- Pied de page -->
          <tr>
            <td style="padding:16px 0;text-align:center;">
              <p style="margin:0;color:#cbd5e1;font-size:11px;">
                © ${new Date().getFullYear()} ${NOM_APP} — Document confidentiel
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

/**
 * Bloc "code / mot de passe" stylisé
 */
const codeBlock = (code) => `
<div style="background:#f8fafc;border:2px dashed #e2e8f0;border-radius:10px;
            padding:20px;text-align:center;margin:20px 0;">
  <p style="margin:0 0 8px;color:#64748b;font-size:12px;font-weight:600;
             text-transform:uppercase;letter-spacing:0.5px;">
    Mot de passe temporaire
  </p>
  <span style="font-family:'Courier New',Courier,monospace;font-size:24px;
               font-weight:700;color:#1e293b;letter-spacing:4px;">
    ${code}
  </span>
  <p style="margin:8px 0 0;color:#94a3b8;font-size:11px;">
    Copiez ce mot de passe avant de fermer cet email.
  </p>
</div>
`;

/**
 * Bouton CTA
 */
const ctaButton = (texte, url) => `
<div style="text-align:center;margin:24px 0;">
  <a href="${url}" 
     style="display:inline-block;background:${COLOR_MAIN};color:#ffffff;
            text-decoration:none;padding:12px 28px;border-radius:8px;
            font-size:14px;font-weight:600;letter-spacing:0.3px;">
    ${texte}
  </a>
</div>
`;

// =============================================================================
// FONCTION HELPER : Envoi sécurisé
// =============================================================================

/**
 * Envoie un email de façon sécurisée (ne plante jamais l'application).
 * Retourne { success, messageId, previewUrl? } ou { success: false, error }
 */
const envoyerEmail = async ({ to, subject, html, text }) => {
  try {
    const transport = await getTransporter();

    const info = await transport.sendMail({
      from:    FROM_EMAIL,
      to,
      subject,
      html,
      text:    text || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    });

    const result = {
      success:   true,
      messageId: info.messageId,
    };

    // En mode Ethereal, loguer l'URL de prévisualisation
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      result.previewUrl = previewUrl;
      console.log(`📨  Email envoyé (test) — Prévisualisation : ${previewUrl}`);
    } else {
      console.log(`📨  Email envoyé → ${to} | ${subject}`);
    }

    return result;

  } catch (error) {
    // Ne jamais faire planter l'app à cause d'un email
    console.error(`⚠️   Erreur email (non bloquante) : ${error.message}`);
    return { success: false, error: error.message };
  }
};

// =============================================================================
// 1. sendPasswordReset — Réinitialisation de mot de passe
// =============================================================================

/**
 * Envoie un email de réinitialisation de mot de passe.
 *
 * @param {string} email         Adresse email du destinataire
 * @param {string} tempPassword  Mot de passe temporaire en clair
 * @param {string} [nomComplet]  Nom de l'utilisateur pour personnaliser
 */
const sendPasswordReset = async (email, tempPassword, nomComplet = '') => {
  const sujet  = `[${NOM_APP}] Réinitialisation de votre mot de passe`;
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  const contenu = `
    <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 16px;">
      Bonjour${nomComplet ? ` <strong>${nomComplet}</strong>` : ''},
    </p>
    <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 16px;">
      Un administrateur vient de réinitialiser votre mot de passe 
      pour accéder à <strong>${NOM_APP}</strong>.
    </p>

    ${codeBlock(tempPassword)}

    <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 16px;">
      <strong>⚠️ Sécurité :</strong> Ce mot de passe temporaire est valide 
      pour une seule utilisation. Veuillez le changer immédiatement après 
      votre prochaine connexion.
    </p>

    ${ctaButton('Se connecter maintenant', `${appUrl}/login`)}

    <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;
                padding:12px 16px;margin-top:16px;">
      <p style="margin:0;color:#9a3412;font-size:12px;line-height:1.5;">
        🔒 Si vous n'avez pas demandé cette réinitialisation, 
        contactez immédiatement l'administrateur à <strong>${SUPPORT}</strong>.
      </p>
    </div>
  `;

  return envoyerEmail({
    to:      email,
    subject: sujet,
    html:    baseTemplate('Réinitialisation de mot de passe', contenu),
    text:    `Votre mot de passe temporaire est : ${tempPassword}. Connectez-vous sur ${appUrl}/login et changez-le immédiatement.`,
  });
};

// =============================================================================
// 2. sendNewUser — Email de bienvenue pour un nouveau compte
// =============================================================================

/**
 * Envoie un email de bienvenue à un nouvel utilisateur.
 *
 * @param {string} email         Adresse email
 * @param {string} login         Login de connexion
 * @param {string} tempPassword  Mot de passe temporaire en clair
 * @param {string} [role]        Rôle assigné
 * @param {string} [nomComplet]  Nom de l'utilisateur
 */
const sendNewUser = async (email, login, tempPassword, role = '', nomComplet = '') => {
  const sujet  = `[${NOM_APP}] Bienvenue — Votre compte a été créé`;
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  const roleLabels = { admin: 'Administrateur', rh: 'Responsable RH', enseignant: 'Enseignant(e)' };
  const roleLabel  = roleLabels[role] || role;

  const contenu = `
    <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 16px;">
      Bonjour${nomComplet ? ` <strong>${nomComplet}</strong>` : ''},
    </p>
    <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 16px;">
      Votre compte a été créé sur <strong>${NOM_APP}</strong>. 
      Vous pouvez désormais accéder à la plateforme de gestion des heures d'enseignement.
    </p>

    <!-- Détails du compte -->
    <div style="background:#f8fafc;border-radius:10px;padding:20px;margin:16px 0;
                border-left:4px solid ${COLOR_MAIN};">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="padding:4px 0;">
            <span style="color:#64748b;font-size:12px;font-weight:600;
                         text-transform:uppercase;letter-spacing:0.5px;">Identifiant</span>
            <p style="margin:2px 0 0;font-size:16px;font-weight:700;
                      color:#1e293b;font-family:'Courier New',Courier,monospace;">
              ${login}
            </p>
          </td>
        </tr>
        ${roleLabel ? `
        <tr>
          <td style="padding:10px 0 4px;">
            <span style="color:#64748b;font-size:12px;font-weight:600;
                         text-transform:uppercase;letter-spacing:0.5px;">Rôle</span>
            <p style="margin:2px 0 0;font-size:14px;font-weight:600;color:#185FA5;">
              ${roleLabel}
            </p>
          </td>
        </tr>` : ''}
      </table>
    </div>

    ${codeBlock(tempPassword)}

    <p style="color:#475569;font-size:14px;line-height:1.7;margin:16px 0;">
      <strong>Important :</strong> Pour sécuriser votre compte, veuillez changer 
      votre mot de passe lors de votre première connexion.
    </p>

    ${ctaButton('Accéder à ma plateforme', `${appUrl}/login`)}

    <!-- Aide rapide -->
    <div style="background:#eff6ff;border-radius:8px;padding:16px;margin-top:16px;">
      <p style="margin:0 0 8px;color:#1e40af;font-size:13px;font-weight:600;">
        💡 Premiers pas
      </p>
      <ul style="margin:0;padding-left:16px;color:#3730a3;font-size:12px;line-height:1.8;">
        <li>Connectez-vous avec votre login et le mot de passe temporaire</li>
        <li>Changez votre mot de passe dans votre profil</li>
        <li>Explorez votre tableau de bord</li>
      </ul>
    </div>
  `;

  return envoyerEmail({
    to:      email,
    subject: sujet,
    html:    baseTemplate('Bienvenue sur GestionHeures', contenu),
    text:    `Bienvenue ${nomComplet} ! Votre login : ${login} | Mot de passe temporaire : ${tempPassword} | Connectez-vous sur ${appUrl}/login`,
  });
};

// =============================================================================
// 3. sendHeuresDepassement — Alerte dépassement de quota (bonus)
// =============================================================================

/**
 * Notifie l'enseignant et/ou le RH qu'un quota a été dépassé.
 *
 * @param {string} emailDestinataire
 * @param {{
 *   nomEnseignant:   string,
 *   heuresContrat:   number,
 *   heuresEquiv:     number,
 *   heuresComp:      number,
 *   montant:         number,
 *   anneeLibelle:    string,
 * }} data
 */
const sendHeuresDepassement = async (emailDestinataire, data) => {
  const {
    nomEnseignant,
    heuresContrat,
    heuresEquiv,
    heuresComp,
    montant,
    anneeLibelle,
  } = data;

  const contenu = `
    <p style="color:#475569;font-size:14px;line-height:1.7;margin:0 0 16px;">
      Un dépassement de quota d'heures a été détecté pour l'enseignant(e) 
      <strong>${nomEnseignant}</strong> pour l'année académique <strong>${anneeLibelle}</strong>.
    </p>

    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:20px;margin:16px 0;">
      <table width="100%" cellpadding="0" cellspacing="0">
        ${[
          { label:'Heures contractuelles',    val: `${heuresContrat}h` },
          { label:'Heures équivalentes total', val: `${heuresEquiv.toFixed(1)}h` },
          { label:'Heures complémentaires',   val: `<strong style="color:#dc2626;">${heuresComp.toFixed(1)}h</strong>` },
          { label:'Montant estimé',           val: `<strong style="color:#dc2626;">${montant.toLocaleString('fr-FR')} FCFA</strong>` },
        ].map(({ label, val }) => `
          <tr>
            <td style="color:#64748b;font-size:13px;padding:4px 0;width:60%;">${label}</td>
            <td style="color:#1e293b;font-size:13px;font-weight:600;text-align:right;">${val}</td>
          </tr>
        `).join('')}
      </table>
    </div>

    <p style="color:#475569;font-size:13px;margin:16px 0 0;">
      Veuillez prendre les dispositions nécessaires pour le traitement des heures complémentaires.
    </p>
  `;

  return envoyerEmail({
    to:      emailDestinataire,
    subject: `[${NOM_APP}] Alerte dépassement — ${nomEnseignant} — ${anneeLibelle}`,
    html:    baseTemplate('Alerte : Dépassement de quota d\'heures', contenu),
    text:    `Dépassement de ${heuresComp.toFixed(1)}h pour ${nomEnseignant} — Montant : ${montant.toLocaleString('fr-FR')} FCFA`,
  });
};

// =============================================================================
// Exports
// =============================================================================

module.exports = {
  sendPasswordReset,
  sendNewUser,
  sendHeuresDepassement,
  envoyerEmail,          // Exposé pour des usages personnalisés
};