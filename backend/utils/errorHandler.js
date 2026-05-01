class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

const createError = (message, statusCode = 500) => new AppError(message, statusCode);

const errorHandler = (err, req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.error('💥  Erreur non geree :', err);
  } else {
    console.error(`💥  [${new Date().toISOString()}] ${err.message}`);
  }

  // Erreurs MySQL
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'Cet enregistrement existe deja',
      code: 'DUPLICATE_ENTRY',
    });
  }

  if (err.code === 'ER_NO_REFERENCED_ROW' || err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      success: false,
      message: 'Reference invalide',
      code: 'FK_VIOLATION',
    });
  }

  // Erreurs JWT
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Token invalide',
      code: 'TOKEN_INVALID',
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Session expiree, reconnectez-vous',
      code: 'TOKEN_EXPIRED',
    });
  }

  // Erreur operationnelle applicative
  if (err.isOperational) {
    return res.status(err.statusCode || 500).json({
      success: false,
      message: err.message,
    });
  }

  // Erreur inconnue
  const payload = {
    success: false,
    message: 'Erreur interne du serveur',
  };

  if (process.env.NODE_ENV === 'development') {
    payload.details = err.message;
    payload.stack = err.stack;
  }

  return res.status(500).json(payload);
};

module.exports = {
  AppError,
  createError,
  errorHandler,
};
