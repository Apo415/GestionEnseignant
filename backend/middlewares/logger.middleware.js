// middlewares/logger.middleware.js
// ─────────────────────────────────────────────────────────────────────────────
// Journalisation des actions importantes dans la table logs_actions
// ─────────────────────────────────────────────────────────────────────────────

const { query } = require('../config/db');

// =============================================================================
// ACTIONS LOGUÉES — liste des constantes pour éviter les typos
// =============================================================================
const ACTIONS = {
  // Authentification
  LOGIN:              'LOGIN',
  LOGOUT:             'LOGOUT',
  RESET_PASSWORD:     'RESET_PASSWORD',
  CHANGE_PASSWORD:    'CHANGE_PASSWORD',

  // Utilisateurs
  CREATE_USER:        'CREATE_USER',
  UPDATE_USER:        'UPDATE_USER',
  DEACTIVATE_USER:    'DEACTIVATE_USER',

  // Heures
  CREATE_HEURE:       'CREATE_HEURE',
  UPDATE_HEURE:       'UPDATE_HEURE',
  DELETE_HEURE:       'DELETE_HEURE',
  VALIDATE_HEURE:     'VALIDATE_HEURE',     // RH valide une heure
  REJECT_HEURE:       'REJECT_HEURE',       // RH rejette une heure

  // Enseignants
  CREATE_ENSEIGNANT:  'CREATE_ENSEIGNANT',
  UPDATE_ENSEIGNANT:  'UPDATE_ENSEIGNANT',
  DELETE_ENSEIGNANT:  'DELETE_ENSEIGNANT',

  // Matières
  CREATE_MATIERE:     'CREATE_MATIERE',
  UPDATE_MATIERE:     'UPDATE_MATIERE',
  DELETE_MATIERE:     'DELETE_MATIERE',
  ASSIGN_ENSEIGNANT:  'ASSIGN_ENSEIGNANT',
  REMOVE_ENSEIGNANT:  'REMOVE_ENSEIGNANT',

  // Paiements
  UPDATE_PAIEMENT_STATUS: 'UPDATE_PAIEMENT_STATUS',  // Mise à jour automatique du statut

  // Paramètres
  UPDATE_COEFFICIENTS:'UPDATE_COEFFICIENTS',
  SET_ANNEE_ACTIVE:   'SET_ANNEE_ACTIVE',
  CREATE_ANNEE:       'CREATE_ANNEE',

  // Exports
  EXPORT_PDF:         'EXPORT_PDF',
  EXPORT_EXCEL:       'EXPORT_EXCEL',
};

// =============================================================================
// logAction — fonction principale de journalisation
// =============================================================================

/**
 * Enregistre une action dans la table logs_actions.
 * Silencieusement : une erreur de log ne doit JAMAIS faire planter l'application.
 *
 * @param {number|null}  utilisateurId  ID de l'utilisateur connecté (null si système)
 * @param {string}       action         Code de l'action (cf. ACTIONS ci-dessus)
 * @param {string}       ressource      Nom de la ressource (ex: 'heures_effectuees')
 * @param {number|null}  ressourceId    ID de la ressource concernée
 * @param {Object|null}  details        Données additionnelles (sérialisées en JSON)
 * @param {string|null}  ipAddress      Adresse IP du client
 */
const logAction = async (
  utilisateurId,
  action,
  ressource,
  ressourceId = null,
  details     = null,
  ipAddress   = null
) => {
  try {
    // Nettoyer l'IP (peut être "::ffff:127.0.0.1" en IPv6-mapped)
    const ip = ipAddress
      ? ipAddress.replace(/^::ffff:/, '').substring(0, 45)
      : null;

    // Sérialisation sécurisée du champ details
    let detailsJson = null;
    if (details !== null && details !== undefined) {
      try {
        detailsJson = JSON.stringify(details);
      } catch {
        detailsJson = JSON.stringify({ raw: String(details) });
      }
    }

    await query(
      `INSERT INTO logs_actions
         (utilisateur_id, action, ressource, ressource_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        utilisateurId || null,
        String(action).toUpperCase().substring(0, 100),
        String(ressource).substring(0, 100),
        ressourceId   || null,
        detailsJson,
        ip,
      ]
    );

    if (process.env.NODE_ENV === 'development') {
      console.log(
        `📋  [LOG] ${action} | ${ressource}${ressourceId ? '#' + ressourceId : ''} | user:${utilisateurId || 'system'} | ip:${ip || '?'}`
      );
    }

  } catch (error) {
    // Le log ne doit JAMAIS faire planter l'application
    console.error('⚠️   Erreur logger (non bloquante) :', error.message);
  }
};

// =============================================================================
// requestLogger — middleware Express automatique (optionnel)
// À monter sur les routes sensibles pour loger automatiquement
// Complète le log manuel dans les controllers
// =============================================================================

/**
 * Factory : crée un middleware qui log automatiquement l'accès à une route.
 *
 * @param {string} action    Code de l'action
 * @param {string} ressource Nom de la ressource
 * @returns {Function}       Middleware Express
 *
 * @example
 *   router.post('/', autoLog('CREATE_HEURE', 'heures_effectuees'), ctrl.create)
 */
const autoLog = (action, ressource) => {
  return async (req, res, next) => {
    // On intercepte la réponse pour ne loger qu'en cas de succès (2xx)
    const originalJson = res.json.bind(res);

    res.json = function (body) {
      const statusCode = res.statusCode;

      // Ne logger que les succès (création, modification, suppression)
      if (statusCode >= 200 && statusCode < 300 && req.user) {
        const ressourceId = body?.data?.id || req.params?.id || null;

        // Ne pas attendre la promesse pour ne pas bloquer la réponse
        logAction(
          req.user.id,
          action,
          ressource,
          ressourceId ? parseInt(ressourceId, 10) : null,
          null,
          req.ip
        ).catch(() => {}); // silence
      }

      return originalJson(body);
    };

    next();
  };
};

// =============================================================================
// httpLogger — middleware de log HTTP minimaliste (complète morgan)
// =============================================================================
const httpLogger = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    const niveau   = res.statusCode >= 500 ? '❌' :
                     res.statusCode >= 400 ? '⚠️ ' : '✅';

    if (process.env.NODE_ENV === 'development') {
      console.log(
        `${niveau} ${req.method} ${req.originalUrl} ${res.statusCode} — ${duration}ms` +
        (req.user ? ` | ${req.user.role}:${req.user.nom_complet}` : '')
      );
    }
  });

  next();
};

module.exports = { logAction, autoLog, httpLogger, ACTIONS };