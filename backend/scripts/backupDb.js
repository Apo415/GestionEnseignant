const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'gestion_heures';
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(__dirname, '..', 'backups');

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const outputFile = path.join(BACKUP_DIR, `${DB_NAME}_${timestamp}.sql`);

const run = () => {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const passwordFlag = DB_PASS ? `-p"${DB_PASS}"` : '';
  const command = `mysqldump -h "${DB_HOST}" -u "${DB_USER}" ${passwordFlag} --single-transaction --quick "${DB_NAME}" > "${outputFile}"`;

  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error('❌  Echec backup DB:', error.message);
      if (stderr) console.error(stderr);
      process.exit(1);
    }

    console.log('✅  Backup DB cree avec succes');
    console.log(`    → Fichier: ${outputFile}`);
    if (stdout) console.log(stdout);
  });
};

run();
