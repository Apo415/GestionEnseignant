// server.js
// Point d'entrée principal du serveur Express
// Version complète avec rate limiting, sécurité renforcée et logging

require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const morgan       = require('morgan');
const rateLimit    = require('express-rate-limit');

const { testConnection } = require('./config/db');
const { corsOptions } = require('./config/cors');
const { errorHandler } = require('./utils/errorHandler');

// ─── Import des routeurs ──────────────────────────────────────────────────────
const loadRouter = (path) => {
  try {
    return require(path);
  } catch {
    const router = express.Router();
    router.all('*', (req, res) =>
      res.status(501).json({ success: false, message: 'Route non encore implémentée' })
    );
    return router;
  }
};

const authRouter         = loadRouter('./routes/auth.routes');
const enseignantsRouter  = loadRouter('./routes/enseignants.routes');
const matieresRouter     = loadRouter('./routes/matieres.routes');
const heuresRouter       = loadRouter('./routes/heures.routes');
const validationsRouter  = loadRouter('./routes/validations.routes');
const anneesRouter       = loadRouter('./routes/annees.routes');
const departementsRouter = loadRouter('./routes/departements.routes');
const statsRouter        = loadRouter('./routes/stats.routes');
const exportsRouter      = loadRouter('./routes/exports.routes');
const parametresRouter   = loadRouter('./routes/parametres.routes');
const utilisateursRouter = loadRouter('./routes/utilisateurs.routes');
const notificationsRouter = loadRouter('./routes/notifications.routes');

// ─── Initialisation ───────────────────────────────────────────────────────────
const app  = express();
const PORT = process.env.PORT || 5000;
const API  = '/api/v1';

// ─── Trust proxy (important pour Heroku, Nginx, Railway, etc.) ───────────────
// Nécessaire pour que express-rate-limit utilise l'IP réelle du client
app.set('trust proxy', 1);

// =============================================================================
// RATE LIMITING
// =============================================================================

/**
 * Handler personnalisé appelé quand la limite est dépassée.
 * Renvoie du JSON plutôt que le texte brut par défaut.
 */
const rateLimitHandler = (req, res, next, options) => {
  res.status(options.statusCode).json({
    success:   false,
    message:   options.message,
    code:      'RATE_LIMIT_EXCEEDED',
    retryAfter: Math.ceil(options.windowMs / 1000 / 60), // minutes
  });
};

/**
 * Limite GLOBALE : 100 requêtes / 15 minutes par IP
 * Appliquée à toutes les routes de l'API
 */
const globalLimiter = rateLimit({
  windowMs:         15 * 60 * 1000,   // 15 minutes
  max:              process.env.NODE_ENV === 'development' ? 1000 : 100, // plus souple en dev
  standardHeaders:  'draft-7',        // Renvoie les headers RateLimit-* standard
  legacyHeaders:    false,
  message:          'Trop de requêtes depuis cette adresse IP. Veuillez réessayer dans 15 minutes.',
  handler:          rateLimitHandler,
  skip: (req) => {
    // Ne pas limiter les requêtes de santé en développement
    if (process.env.NODE_ENV === 'development' && req.path === '/health') return true;
    // /auth/me est appelé fréquemment par le frontend (restauration de session)
    if (req.path === '/auth/me') return true;
    return false;
  },
});

/**
 * Limite STRICTE sur le login : 5 tentatives / 15 minutes par IP
 * Protège contre le brute force des mots de passe
 */
const loginLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,  // 15 minutes
  max:             process.env.NODE_ENV === 'development' ? 50 : 5,
  standardHeaders: 'draft-7',
  legacyHeaders:   false,
  message:         'Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes.',
  handler:         rateLimitHandler,
  // Ne compter que les échecs (status 4xx) pour ne pas pénaliser les succès
  skipSuccessfulRequests: true,
});

/**
 * Limite sur les exports : 10 exports / 15 minutes par IP
 * Les exports sont coûteux en ressources
 */
const exportLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             10,
  standardHeaders: 'draft-7',
  legacyHeaders:   false,
  message:         'Trop de demandes d\'export. Veuillez réessayer dans 15 minutes.',
  handler:         rateLimitHandler,
});

// =============================================================================
// MIDDLEWARES DE SÉCURITÉ
// =============================================================================

// Helmet : headers HTTP sécurisés (XSS, MIME sniffing, clickjacking, etc.)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
      scriptSrc:  ["'self'"],
      imgSrc:     ["'self'", 'data:', 'blob:'],
    },
  },
  crossOriginEmbedderPolicy: false, // Nécessaire pour les PDFs
}));

app.use(cors(corsOptions));

// Morgan : log des requêtes HTTP
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Parsing JSON et URL-encoded
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// =============================================================================
// APPLICATION DU RATE LIMITING
// =============================================================================

// Limite globale sur toutes les routes API
app.use(API, globalLimiter);

// Limite stricte sur la route de login (appliquée AVANT le routeur auth)
app.use(`${API}/auth/login`, loginLimiter);

// Limite sur les exports
app.use(`${API}/exports`, exportLimiter);

// =============================================================================
// ROUTE HEALTHCHECK
// =============================================================================

app.get(`${API}/health`, (req, res) => {
  res.status(200).json({
    success:     true,
    message:     'API Gestion des Heures — Opérationnelle',
    version:     '1.0.0',
    environment: process.env.NODE_ENV,
    timestamp:   new Date().toISOString(),
  });
});

// =============================================================================
// MONTAGE DES ROUTES
// =============================================================================

app.use(`${API}/auth`,                          authRouter);
app.use(`${API}/enseignants`,                   enseignantsRouter);
app.use(`${API}/matieres`,                      matieresRouter);
app.use(`${API}/heures`,                        heuresRouter);
app.use(`${API}/validations`,                   validationsRouter);
app.use(`${API}/annees`,                        anneesRouter);
app.use(`${API}/annees/:anneeId/parametres`,    parametresRouter);
app.use(`${API}/departements`,                  departementsRouter);
app.use(`${API}/stats`,                         statsRouter);
app.use(`${API}/exports`,                       exportsRouter);
app.use(`${API}/utilisateurs`,                  utilisateursRouter);
app.use(`${API}/notifications`,                 notificationsRouter);

// =============================================================================
// MIDDLEWARE 404
// =============================================================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route introuvable : [${req.method}] ${req.originalUrl}`,
  });
});

// =============================================================================
// GESTIONNAIRE D'ERREURS GLOBAL (dernier middleware)
// =============================================================================
app.use(errorHandler);

// =============================================================================
// DÉMARRAGE DU SERVEUR
// =============================================================================

const startServer = async () => {
  await testConnection();

  app.listen(PORT, () => {
    console.log('');
    console.log('🚀  Serveur démarré avec succès');
    console.log(`    → URL       : http://localhost:${PORT}`);
    console.log(`    → API       : http://localhost:${PORT}${API}`);
    console.log(`    → Health    : http://localhost:${PORT}${API}/health`);
    console.log(`    → Mode      : ${process.env.NODE_ENV}`);
    console.log(`    → Rate limit: 100 req/15min (global) | 5 req/15min (login)`);
    console.log('');
  });
};

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };