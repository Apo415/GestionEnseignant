// config/db.js
// Pool de connexions MySQL avec mysql2/promise

const mysql = require('mysql2/promise');
require('dotenv').config();

// Configuration du pool
const poolConfig = {
  host:               process.env.DB_HOST     || 'localhost',
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASS     || '',
  database:           process.env.DB_NAME     || 'gestion_heures',
  waitForConnections: true,
  connectionLimit:    10,       // Nombre max de connexions simultanées
  queueLimit:         0,        // File d'attente illimitée
  acquireTimeout:     60000,    // 60s pour obtenir une connexion
  timeout:            60000,    // 60s timeout requête
  reconnect:          true,
  charset:            'utf8mb4',
  timezone:           '+00:00',
};

// Création du pool
const pool = mysql.createPool(poolConfig);

/**
 * Teste la connexion à la base de données au démarrage.
 * Lève une erreur explicite si la BDD est inaccessible.
 */
const testConnection = async () => {
  let connection;
  try {
    connection = await pool.getConnection();
    console.log('✅  MySQL connecté avec succès');
    console.log(`    → Hôte    : ${process.env.DB_HOST}`);
    console.log(`    → Base    : ${process.env.DB_NAME}`);
    console.log(`    → Charset : utf8mb4`);
    connection.release();
  } catch (error) {
    console.error('❌  Impossible de se connecter à MySQL :');
    console.error(`    → Code    : ${error.code}`);
    console.error(`    → Message : ${error.message}`);
    console.error('');
    console.error('    Vérifiez que :');
    console.error('    1. Le service MySQL est démarré');
    console.error('    2. Les identifiants dans .env sont corrects');
    console.error(`    3. La base "${process.env.DB_NAME}" existe`);
    process.exit(1); // Arrêt immédiat si BDD inaccessible
  }
};

// Écoute des erreurs de pool inattendues (ex : MySQL redémarre)
pool.on('connection', (connection) => {
  if (process.env.NODE_ENV === 'development') {
    console.log(`🔌  Nouvelle connexion pool — ID : ${connection.threadId}`);
  }
});

/**
 * Helper : exécute une requête via le pool.
 * @param {string} sql     - Requête SQL paramétrée
 * @param {Array}  params  - Valeurs des paramètres
 * @returns {Promise<Array>} Tableau de résultats
 */
const query = async (sql, params = []) => {
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (error) {
    console.error('❌  Erreur SQL :', error.message);
    console.error('    Requête :', sql);
    throw error; // Remonte l'erreur vers le contrôleur
  }
};

/**
 * Helper : démarre une transaction.
 * Renvoie la connexion à utiliser pour execute() / commit() / rollback().
 * Penser à appeler connection.release() dans le bloc finally.
 */
const beginTransaction = async () => {
  const connection = await pool.getConnection();
  await connection.beginTransaction();
  return connection;
};

module.exports = {
  pool,
  query,
  beginTransaction,
  testConnection,
};