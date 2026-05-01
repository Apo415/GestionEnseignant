const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();

const schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
const seedPath = path.join(__dirname, '..', 'database', 'seed.sql');

const readSql = (filePath) => fs.readFileSync(filePath, 'utf8');

const run = async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    multipleStatements: true,
  });

  try {
    console.log('🧹  Reset DB en cours...');
    await connection.query(readSql(schemaPath));
    console.log('✅  schema.sql execute');
    await connection.query(readSql(seedPath));
    console.log('✅  seed.sql execute');
    console.log('🎉  Base de donnees reinitialisee');
  } finally {
    await connection.end();
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error('❌  Echec db:reset:', error.message);
    process.exit(1);
  });
}

module.exports = { run };
