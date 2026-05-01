#!/usr/bin/env node

/**
 * Script Simple: Vérifier les colonnes de validation
 * Exécute la migration SQL si les colonnes manquent
 */

const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const execute = async () => {
  let connection;
  try {
    console.log('\n🔍 Vérification de la structure de la base de données...\n');

    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASS || '',
      database: process.env.DB_NAME || 'gestion_heures',
    });

    // 1. Vérifier si les colonnes existent
    const [columns] = await connection.execute(`
      SELECT COLUMN_NAME
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = 'heures_effectuees'
      AND TABLE_SCHEMA = ?
    `, [process.env.DB_NAME || 'gestion_heures']);

    const columnNames = columns.map(c => c.COLUMN_NAME);
    const hasValidation = columnNames.includes('statut_validation');
    const hasPaiements = await (async () => {
      try {
        const [tables] = await connection.execute(`
          SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
          WHERE TABLE_NAME = 'paiements' AND TABLE_SCHEMA = ?
        `, [process.env.DB_NAME || 'gestion_heures']);
        return tables.length > 0;
      } catch {
        return false;
      }
    })();

    console.log(`✓ Colonnes actuelles : ${columnNames.length} colonnes`);
    console.log(`✓ statut_validation existe ? ${hasValidation ? '✅ OUI' : '❌ NON'}`);
    console.log(`✓ Table paiements existe ? ${hasPaiements ? '✅ OUI' : '❌ NON'}\n`);

    if (!hasValidation || !hasPaiements) {
      console.log('⚠️  Colonnes de validation manquantes. Exécution de la migration...\n');

      const migrationPath = path.join(__dirname, '../database/migrations/001_add_validation_status.sql');
      if (!fs.existsSync(migrationPath)) {
        console.error('❌ Fichier migration introuvable:', migrationPath);
        process.exit(1);
      }

      const sql = fs.readFileSync(migrationPath, 'utf8');
      const statements = sql.split(';').map(s => s.trim()).filter(s => s && !s.startsWith('--'));

      for (const statement of statements) {
        try {
          await connection.execute(statement);
          console.log(`✅ Exécuté: ${statement.substring(0, 50)}...`);
        } catch (err) {
          if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_TABLE_EXISTS_ERROR') {
            console.log(`⚠️  Déjà existant: ${err.message.substring(0, 50)}`);
          } else {
            throw err;
          }
        }
      }

      console.log('\n✅ Migration terminée avec succès!\n');
    } else {
      console.log('✅ Toutes les colonnes sont présentes. Aucune migration nécessaire.\n');
    }

  } catch (error) {
    console.error('❌ Erreur :', error.message);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
};

execute();
