const { query, pool } = require('../config/db');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
};

const ok = (text) => `${colors.green}✓${colors.reset} ${text}`;
const ko = (text) => `${colors.red}✗${colors.reset} ${text}`;
const info = (text) => `${colors.cyan}${text}${colors.reset}`;

const checks = [];

const addCheck = async (name, fn) => {
  try {
    const details = await fn();
    checks.push({ name, success: true, details });
  } catch (error) {
    checks.push({ name, success: false, details: error.message });
  }
};

const run = async () => {
  console.log(info('\n=== Rapport de sante backend ===\n'));

  await addCheck('Connexion a la BDD', async () => {
    await query('SELECT 1 AS ok');
    return 'Connexion MySQL active';
  });

  await addCheck('Table utilisateurs existe', async () => {
    const rows = await query(
      `SELECT COUNT(*) AS c
       FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'utilisateurs'`
    );
    if (!rows[0] || Number(rows[0].c) < 1) {
      throw new Error('Table utilisateurs introuvable');
    }
    return 'Table detectee';
  });

  await addCheck('Au moins un utilisateur admin existe', async () => {
    const rows = await query(`SELECT COUNT(*) AS c FROM utilisateurs WHERE role = 'admin' AND actif = 1`);
    if (Number(rows[0]?.c || 0) < 1) {
      throw new Error('Aucun admin actif');
    }
    return `${rows[0].c} admin actif(s)`;
  });

  await addCheck('Annee academique active existe', async () => {
    const rows = await query('SELECT id, libelle FROM annees_academiques WHERE active = 1 LIMIT 1');
    if (!rows[0]) {
      throw new Error('Aucune annee active');
    }
    return `Annee active: ${rows[0].libelle} (id=${rows[0].id})`;
  });

  await addCheck('Coefficients configures (CM/TD/TP)', async () => {
    const rows = await query(
      `SELECT type_heure, coefficient
       FROM parametres_equivalence
       WHERE id_annee = (SELECT id FROM annees_academiques WHERE active = 1 LIMIT 1)`
    );
    const types = new Set(rows.map((r) => r.type_heure));
    if (!types.has('CM') || !types.has('TD') || !types.has('TP')) {
      throw new Error('Coefficients incomplets pour annee active');
    }
    return `CM/TD/TP OK (${rows.length} coefficient(s))`;
  });

  let successCount = 0;
  checks.forEach((check) => {
    if (check.success) {
      successCount += 1;
      console.log(ok(`${check.name} -> ${check.details}`));
    } else {
      console.log(ko(`${check.name} -> ${check.details}`));
    }
  });

  const total = checks.length;
  const failed = total - successCount;
  const summaryColor = failed === 0 ? colors.green : colors.red;
  console.log(`\n${summaryColor}Resume: ${successCount}/${total} checks OK${colors.reset}`);

  if (failed > 0) {
    console.log(`${colors.yellow}Action recommandee: corriger les checks en echec puis relancer.${colors.reset}\n`);
    await pool.end();
    process.exit(1);
  }

  await pool.end();
  console.log(`${colors.green}Sante backend: OK${colors.reset}\n`);
};

run().catch((error) => {
  console.error(ko(`Erreur inattendue: ${error.message}`));
  pool.end().catch(() => {});
  process.exit(1);
});
