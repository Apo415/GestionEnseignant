const parseAllowedOrigins = () =>
  (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const isDevLocalhostOrigin = (origin) => {
  if (process.env.NODE_ENV !== 'development') return false;
  try {
    const parsed = new URL(origin);
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
};

const corsOptions = {
  origin: (origin, callback) => {
    const allowedOrigins = parseAllowedOrigins();

    // Clients sans Origin: curl, Postman, scripts serveur-a-serveur
    if (!origin) return callback(null, true);
    if (isDevLocalhostOrigin(origin)) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);

    return callback(new Error(`Origine CORS non autorisee: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200,
};

module.exports = { corsOptions };
