#!/usr/bin/env node

/**
 * Script: Exécute les migrations SQL
 * Usage: npm run migrate
 *
 * Ce script :
 * 1. Charge les variables .env
 * 2. Exécute tous les fichiers SQL dans le dossier migrations/
 * 3. Valide chaque migration et affiche le statut
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Couleurs console
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
};

const log = {
  success: (msg) => console.log(`${colors.green}✅${colors.reset} ${msg}`),
  error: (msg) => console.error(`${colors.red}❌${colors.reset} ${msg}`),
  warning: (msg) => console.warn(`${colors.yellow}⚠️${colors.reset}  ${msg}`),
  info: (msg) => console.log(`${colors.cyan}ℹ️${colors.reset}  ${msg}`),
  header: (msg) => console.log(`\n${colors.bold}${colors.cyan}${msg}${colors.reset}\n`),
};

const runMigrations = async () => {
  let connection;

  try {
    log.header('🔧 Exécution des migrations de base de données');

    // 1. Connexion MySQL
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASS || '',
      database: process.env.DB_NAME || 'gestion_heures',
      charset: 'utf8mb4',
    });

    log.success(`Connecté à ${process.env.DB_NAME} sur ${process.env.DB_HOST}`);

    // 2. Créer table de suivi des migrations si elle n'existe pas
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);

    log.info('Table migrations vérifiée');

    // 3. Lister les fichiers de migration
    const migrationsDir = path.join(__dirname, '../database/migrations');
    if (!fs.existsSync(migrationsDir)) {
      log.warning('Dossier migrations introuvable');
      return;
    }

    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (migrationFiles.length === 0) {
      log.info('Aucune migration trouvée');
      await connection.end();
      return;
    }

    log.info(`${migrationFiles.length} migration(s) trouvée(s)`);

    // 4. Exécuter chaque migration
    let executed = 0;
    let skipped = 0;

    for (const file of migrationFiles) {
      const migrationName = file.replace('.sql', '');

      try {
        // Vérifier si déjà exécutée
        const [existing] = await connection.execute(
          'SELECT id FROM migrations WHERE name = ?',
          [migrationName]
        );

        if (existing.length > 0) {
          log.warning(`Déjà exécutée : ${migrationName}`);
          skipped++;
          continue;
        }

        // Lire et exécuter le fichier
        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');

        // Diviser par ; et filtrer les commentaires
        const statements = sql
          .split(';')
          .map((s) => s.trim())
          .filter((s) => s && !s.startsWith('--'));

        // Exécuter chaque statement
        for (const statement of statements) {
          await connection.execute(statement);
        }

        // Enregistrer la migration
        await connection.execute(
          'INSERT INTO migrations (name) VALUES (?)',
          [migrationName]
        );

        log.success(`Exécutée : ${migrationName}`);
        executed++;
      } catch (error) {
        log.error(`Erreur lors de l'exécution de ${migrationName} :`);
        console.error(`  ${error.message}`);
        throw error;
      }
    }

    log.header(`✨ Résumé`);
    log.success(`${executed} migration(s) exécutée(s)`);
    if (skipped > 0) log.info(`${skipped} migration(s) skippée(s)`);

  } catch (error) {
    log.error('Erreur lors des migrations :');
    console.error(error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
};

// Lancer le script
runMigrations();
