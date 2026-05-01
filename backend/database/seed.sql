-- =============================================================================
-- GESTION DES HEURES DES ENSEIGNANTS DU SUPÉRIEUR
-- Fichier : backend/database/seed.sql
-- Description : Données initiales pour le développement et les tests
-- IMPORTANT : Exécuter schema.sql AVANT ce fichier
-- Mot de passe de tous les utilisateurs : password123
-- =============================================================================

USE gestion_heures;

-- Désactivation temporaire des vérifications FK pour l'insertion
SET FOREIGN_KEY_CHECKS = 0;

-- =============================================================================
-- 1. ANNÉE ACADÉMIQUE 2025-2026 (active)
-- =============================================================================

INSERT INTO annees_academiques (id, libelle, date_debut, date_fin, active) VALUES
(1, '2025-2026', '2025-09-01', '2026-07-31', 1),
(2, '2024-2025', '2024-09-01', '2025-07-31', 0);

-- =============================================================================
-- 2. COEFFICIENTS D'ÉQUIVALENCE
--    CM = 1.5  |  TD = 1.0  |  TP = 0.75
--    (appliqués aux deux années pour cohérence)
-- =============================================================================

INSERT INTO parametres_equivalence (type_heure, coefficient, id_annee) VALUES
-- Année 2025-2026
('CM', 1.5000, 1),
('TD', 1.0000, 1),
('TP', 0.7500, 1),
-- Année 2024-2025 (données historiques)
('CM', 1.5000, 2),
('TD', 1.0000, 2),
('TP', 0.7500, 2);

-- =============================================================================
-- 3. DÉPARTEMENTS
-- =============================================================================

INSERT INTO departements (id, nom_departement, code_departement, responsable) VALUES
(1, 'Informatique',   'INFO', 'Prof. KOUASSI Aimé'),
(2, 'Réseaux',        'RES',  'Prof. BAMBA Fatoumata'),
(3, 'Mathématiques',  'MATH', 'Prof. DIALLO Ibrahima');

-- =============================================================================
-- 4. UTILISATEURS
--    Tous les mots de passe = 'password123'
--    Hashes bcrypt générés avec saltRounds=12
-- =============================================================================

INSERT INTO utilisateurs (id, login, mot_de_passe, role, nom_complet, email, actif) VALUES

-- Administrateur
(1,
 'admin',
 '$2b$12$Z0ahRe/f1cAmrMggbFWuOuHkRZUjCNERfs6Eb3Lqqy12BELQgQ.nu',
 'admin',
 'Administrateur Système',
 'admin@university.ci',
 1),

-- Responsable RH
(2,
 'rh.konan',
 '$2b$12$LvquWey0fqk/W0zp9Dbxzuemj0DIvdqljDvRVygwsooUpdgcFEU8G',
 'rh',
 'KONAN Adjoua Marie',
 'a.konan@university.ci',
 1),

-- Enseignant 1
(3,
 'ens.yao',
 '$2b$12$M6jXIsnnWtcHwvUsJSLCD.n4pO5XZOQEErcI1.pcqatvga3pLZWiW',
 'enseignant',
 'YAO Kouamé Éric',
 'e.yao@university.ci',
 1),

-- Enseignant 2
(4,
 'ens.toure',
 '$2b$12$cIqR/GYQQozbLSrA3cBGnOn5NtcgLrXy/j.WkauRL4saVfVqWsF3S',
 'enseignant',
 'TOURÉ Aminata',
 'a.toure@university.ci',
 1);

-- =============================================================================
-- 5. ENSEIGNANTS (5 profils)
-- =============================================================================

INSERT INTO enseignants
  (id, nom, prenom, grade, statut, taux_horaire, heures_contrat, telephone, id_departement, id_utilisateur)
VALUES

-- Permanent — lié au compte ens.yao
(1,
 'YAO', 'Kouamé Éric',
 'Maître de Conférences',
 'permanent',
 7500.00,   -- FCFA/heure complémentaire
 192.00,    -- quota contractuel
 '+225 07 11 22 33',
 1,         -- Informatique
 3),        -- id_utilisateur = ens.yao

-- Vacataire — lié au compte ens.toure
(2,
 'TOURÉ', 'Aminata',
 'Assistant',
 'vacataire',
 5000.00,
 0.00,      -- vacataire : pas de quota, tout est complémentaire
 '+225 05 44 55 66',
 2,         -- Réseaux
 4),        -- id_utilisateur = ens.toure

-- Permanent — sans compte utilisateur dédié (géré par admin)
(3,
 'BAMBA', 'Issouf',
 'Maître-Assistant',
 'permanent',
 6500.00,
 160.00,
 '+225 07 77 88 99',
 1,         -- Informatique
 NULL),

-- Permanent — département Mathématiques
(4,
 'COULIBALY', 'Mariam',
 'Professeur',
 'permanent',
 9000.00,
 200.00,
 '+225 01 23 45 67',
 3,         -- Mathématiques
 NULL),

-- Vacataire — département Réseaux
(5,
 'KONÉ', 'Désiré',
 'Attaché de Recherche',
 'vacataire',
 4500.00,
 0.00,
 '+225 07 98 76 54',
 2,         -- Réseaux
 NULL);

-- =============================================================================
-- 6. MATIÈRES (6 matières sur les deux années)
-- =============================================================================

INSERT INTO matieres
  (id, intitule_cours, filiere, niveau, volume_horaire_prevu, id_departement, id_annee)
VALUES

-- Informatique — Année 2025-2026
(1,  'Algorithmique et Structures de Données',  'Informatique',  'L2',  60.00, 1, 1),
(2,  'Développement Web Full-Stack',             'Informatique',  'L3',  45.00, 1, 1),
(3,  'Bases de Données Avancées',               'Informatique',  'M1',  40.00, 1, 1),

-- Réseaux — Année 2025-2026
(4,  'Administration des Réseaux',              'Réseaux',       'L3',  50.00, 2, 1),
(5,  'Sécurité des Systèmes d''Information',   'Réseaux',       'M1',  35.00, 2, 1),

-- Mathématiques — Année 2025-2026
(6,  'Analyse et Algèbre Linéaire',             'Mathématiques', 'L1',  60.00, 3, 1);

-- =============================================================================
-- 7. AFFECTATIONS ENSEIGNANT ↔ MATIÈRE
-- =============================================================================

INSERT INTO enseignant_matiere (id_enseignant, id_matiere) VALUES
(1, 1),   -- YAO → Algorithmique
(1, 2),   -- YAO → Dev Web Full-Stack
(3, 2),   -- BAMBA → Dev Web Full-Stack (co-enseignement)
(3, 3),   -- BAMBA → BDD Avancées
(2, 4),   -- TOURÉ → Administration Réseaux
(5, 4),   -- KONÉ → Administration Réseaux (co)
(5, 5),   -- KONÉ → Sécurité SSI
(4, 6);   -- COULIBALY → Analyse et Algèbre

-- =============================================================================
-- 8. HEURES EFFECTUÉES
--    Données variées pour alimenter le dashboard (statistiques, graphes, alertes)
--    Saisie_par = 2 (utilisateur RH) pour tous les enregistrements
-- =============================================================================

INSERT INTO heures_effectuees
  (date_cours, type_heure, duree, salle, observations, id_enseignant, id_matiere, id_annee, saisie_par)
VALUES

-- ── YAO Kouamé (enseignant 1) — Algorithmique (mat.1) ──────────────────────
-- Total brut visé : ~140h → équivalences élevées → heures complémentaires générées
('2025-09-08', 'CM', 3.00, 'Amphi A',  NULL,                              1, 1, 1, 2),
('2025-09-15', 'CM', 3.00, 'Amphi A',  NULL,                              1, 1, 1, 2),
('2025-09-22', 'CM', 3.00, 'Amphi A',  NULL,                              1, 1, 1, 2),
('2025-09-29', 'CM', 3.00, 'Amphi A',  NULL,                              1, 1, 1, 2),
('2025-10-06', 'TD', 2.00, 'Salle 101','Correction exercices série 1',     1, 1, 1, 2),
('2025-10-13', 'TD', 2.00, 'Salle 101',NULL,                              1, 1, 1, 2),
('2025-10-20', 'TP', 3.00, 'Labo Info','TP Python — algorithmes de tri',   1, 1, 1, 2),
('2025-10-27', 'TP', 3.00, 'Labo Info',NULL,                              1, 1, 1, 2),
('2025-11-03', 'CM', 3.00, 'Amphi A',  NULL,                              1, 1, 1, 2),
('2025-11-10', 'CM', 3.00, 'Amphi A',  NULL,                              1, 1, 1, 2),
('2025-11-17', 'TD', 2.00, 'Salle 101','Préparation partiel',             1, 1, 1, 2),
('2025-11-24', 'TD', 2.00, 'Salle 101',NULL,                              1, 1, 1, 2),
('2025-12-01', 'TP', 3.00, 'Labo Info',NULL,                              1, 1, 1, 2),
('2025-12-08', 'TP', 3.00, 'Labo Info','Projet final — rendu',            1, 1, 1, 2),

-- YAO — Dev Web Full-Stack (mat.2)
('2025-09-10', 'CM', 2.00, 'Amphi B',  NULL,                              1, 2, 1, 2),
('2025-09-17', 'CM', 2.00, 'Amphi B',  NULL,                              1, 2, 1, 2),
('2025-09-24', 'CM', 2.00, 'Amphi B',  NULL,                              1, 2, 1, 2),
('2025-10-01', 'TD', 1.50, 'Salle 203',NULL,                              1, 2, 1, 2),
('2025-10-08', 'TD', 1.50, 'Salle 203','Maquettage HTML/CSS',             1, 2, 1, 2),
('2025-10-15', 'TP', 3.00, 'Labo Info','Création application React',      1, 2, 1, 2),
('2025-10-22', 'TP', 3.00, 'Labo Info',NULL,                              1, 2, 1, 2),
('2025-10-29', 'CM', 2.00, 'Amphi B',  'Node.js et Express',              1, 2, 1, 2),
('2025-11-05', 'CM', 2.00, 'Amphi B',  NULL,                              1, 2, 1, 2),
('2025-11-12', 'TD', 1.50, 'Salle 203',NULL,                              1, 2, 1, 2),
('2025-11-19', 'TP', 3.00, 'Labo Info','Projet fullstack — sprint 1',     1, 2, 1, 2),
('2025-11-26', 'TP', 3.00, 'Labo Info','Projet fullstack — sprint 2',     1, 2, 1, 2),
('2025-12-03', 'CM', 2.00, 'Amphi B',  'Déploiement et DevOps basics',    1, 2, 1, 2),
('2025-12-10', 'TD', 1.50, 'Salle 203','Soutenance mini-projet',          1, 2, 1, 2),

-- ── TOURÉ Aminata (enseignant 2) — Administration Réseaux (mat.4) ───────────
-- Vacataire → heures_contrat = 0, tout sera complémentaire
('2025-09-09', 'CM', 2.00, 'Amphi C',  NULL,                              2, 4, 1, 2),
('2025-09-16', 'CM', 2.00, 'Amphi C',  NULL,                              2, 4, 1, 2),
('2025-09-23', 'CM', 2.00, 'Amphi C',  NULL,                              2, 4, 1, 2),
('2025-09-30', 'TD', 1.50, 'Salle 104',NULL,                              2, 4, 1, 2),
('2025-10-07', 'TD', 1.50, 'Salle 104','Configuration VLAN',              2, 4, 1, 2),
('2025-10-14', 'TP', 2.00, 'Labo Réseau','Packet Tracer — routage',       2, 4, 1, 2),
('2025-10-21', 'TP', 2.00, 'Labo Réseau',NULL,                            2, 4, 1, 2),
('2025-10-28', 'CM', 2.00, 'Amphi C',  'Protocoles de routage dynamique', 2, 4, 1, 2),
('2025-11-04', 'CM', 2.00, 'Amphi C',  NULL,                              2, 4, 1, 2),
('2025-11-11', 'TD', 1.50, 'Salle 104',NULL,                              2, 4, 1, 2),
('2025-11-18', 'TP', 2.00, 'Labo Réseau','Mise en place d''un LAN/WAN',   2, 4, 1, 2),
('2025-11-25', 'TP', 2.00, 'Labo Réseau',NULL,                            2, 4, 1, 2),
('2025-12-02', 'CM', 2.00, 'Amphi C',  'Administration sous Linux',       2, 4, 1, 2),
('2025-12-09', 'TD', 1.50, 'Salle 104','Bilan et révisions',              2, 4, 1, 2),

-- ── BAMBA Issouf (enseignant 3) — BDD Avancées (mat.3) ─────────────────────
-- Permanent 160h contrat → quelques heures complémentaires
('2025-09-11', 'CM', 2.00, 'Amphi B',  NULL,                              3, 3, 1, 2),
('2025-09-18', 'CM', 2.00, 'Amphi B',  NULL,                              3, 3, 1, 2),
('2025-09-25', 'CM', 2.00, 'Amphi B',  NULL,                              3, 3, 1, 2),
('2025-10-02', 'TD', 2.00, 'Salle 205','Modélisation Merise',             3, 3, 1, 2),
('2025-10-09', 'TD', 2.00, 'Salle 205',NULL,                              3, 3, 1, 2),
('2025-10-16', 'TP', 2.00, 'Labo Info','MySQL — optimisation requêtes',   3, 3, 1, 2),
('2025-10-23', 'TP', 2.00, 'Labo Info',NULL,                              3, 3, 1, 2),
('2025-10-30', 'CM', 2.00, 'Amphi B',  'Transactions et concurrence',     3, 3, 1, 2),
('2025-11-06', 'CM', 2.00, 'Amphi B',  NULL,                              3, 3, 1, 2),
('2025-11-13', 'TD', 2.00, 'Salle 205',NULL,                              3, 3, 1, 2),
('2025-11-20', 'TP', 2.00, 'Labo Info','Projet BDD — modélisation',       3, 3, 1, 2),
('2025-11-27', 'TP', 2.00, 'Labo Info',NULL,                              3, 3, 1, 2),

-- BAMBA — Dev Web Full-Stack (mat.2, co-enseignement avec YAO)
('2025-09-12', 'TD', 1.50, 'Salle 203',NULL,                              3, 2, 1, 2),
('2025-09-19', 'TD', 1.50, 'Salle 203','Introduction à PHP',              3, 2, 1, 2),
('2025-09-26', 'TP', 2.00, 'Labo Info','TP PHP — formulaires',            3, 2, 1, 2),
('2025-10-03', 'TP', 2.00, 'Labo Info',NULL,                              3, 2, 1, 2),

-- ── COULIBALY Mariam (enseignant 4) — Analyse et Algèbre (mat.6) ────────────
-- Permanent 200h contrat → grande charge, peut dépasser
('2025-09-08', 'CM', 3.00, 'Amphi A',  NULL,                              4, 6, 1, 2),
('2025-09-15', 'CM', 3.00, 'Amphi A',  NULL,                              4, 6, 1, 2),
('2025-09-22', 'CM', 3.00, 'Amphi A',  NULL,                              4, 6, 1, 2),
('2025-09-29', 'CM', 3.00, 'Amphi A',  NULL,                              4, 6, 1, 2),
('2025-10-06', 'CM', 3.00, 'Amphi A',  'Limites et continuité',           4, 6, 1, 2),
('2025-10-13', 'TD', 2.00, 'Salle 301',NULL,                              4, 6, 1, 2),
('2025-10-20', 'TD', 2.00, 'Salle 301','Série d''exercices — dérivées',   4, 6, 1, 2),
('2025-10-27', 'TD', 2.00, 'Salle 301',NULL,                              4, 6, 1, 2),
('2025-11-03', 'CM', 3.00, 'Amphi A',  'Matrices et déterminants',        4, 6, 1, 2),
('2025-11-10', 'CM', 3.00, 'Amphi A',  NULL,                              4, 6, 1, 2),
('2025-11-17', 'CM', 3.00, 'Amphi A',  NULL,                              4, 6, 1, 2),
('2025-11-24', 'TD', 2.00, 'Salle 301',NULL,                              4, 6, 1, 2),
('2025-12-01', 'TD', 2.00, 'Salle 301','Préparation examen',              4, 6, 1, 2),
('2025-12-08', 'CM', 3.00, 'Amphi A',  'Révisions générales',             4, 6, 1, 2),

-- ── KONÉ Désiré (enseignant 5) — Sécurité SSI (mat.5) ──────────────────────
('2025-09-10', 'CM', 2.00, 'Amphi C',  NULL,                              5, 5, 1, 2),
('2025-09-17', 'CM', 2.00, 'Amphi C',  NULL,                              5, 5, 1, 2),
('2025-09-24', 'CM', 2.00, 'Amphi C',  'Cryptographie appliquée',         5, 5, 1, 2),
('2025-10-01', 'TD', 1.50, 'Salle 104',NULL,                              5, 5, 1, 2),
('2025-10-08', 'TD', 1.50, 'Salle 104','Analyse de vulnérabilités',       5, 5, 1, 2),
('2025-10-15', 'TP', 2.00, 'Labo Réseau','Pentest — environnement sandbox',5, 5, 1, 2),
('2025-10-22', 'TP', 2.00, 'Labo Réseau',NULL,                            5, 5, 1, 2),
('2025-10-29', 'CM', 2.00, 'Amphi C',  'Pare-feux et IDS',                5, 5, 1, 2),
('2025-11-05', 'TD', 1.50, 'Salle 104',NULL,                              5, 5, 1, 2),
('2025-11-12', 'TP', 2.00, 'Labo Réseau','CTF — challenge sécurité',      5, 5, 1, 2),

-- KONÉ — Administration Réseaux (mat.4, co-enseignement avec TOURÉ)
('2025-09-12', 'TP', 2.00, 'Labo Réseau',NULL,                            5, 4, 1, 2),
('2025-09-19', 'TP', 2.00, 'Labo Réseau','Cisco IOS — commandes de base', 5, 4, 1, 2),
('2025-09-26', 'TD', 1.50, 'Salle 104',NULL,                              5, 4, 1, 2),
('2025-10-03', 'TD', 1.50, 'Salle 104','Subnetting et VLSM',              5, 4, 1, 2);

-- Réactivation des vérifications FK
SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- VÉRIFICATION RAPIDE : récapitulatif après insertion
-- =============================================================================

SELECT '=== VÉRIFICATION DU SEED ===' AS info;

SELECT
  'utilisateurs'        AS `table`, COUNT(*) AS nb FROM utilisateurs
UNION ALL SELECT 'departements',      COUNT(*) FROM departements
UNION ALL SELECT 'annees_academiques',COUNT(*) FROM annees_academiques
UNION ALL SELECT 'enseignants',       COUNT(*) FROM enseignants
UNION ALL SELECT 'matieres',          COUNT(*) FROM matieres
UNION ALL SELECT 'enseignant_matiere',COUNT(*) FROM enseignant_matiere
UNION ALL SELECT 'heures_effectuees', COUNT(*) FROM heures_effectuees
UNION ALL SELECT 'parametres_equivalence', COUNT(*) FROM parametres_equivalence;

-- Aperçu des heures équivalentes calculées via la vue
SELECT
  nom_complet,
  statut,
  heures_contrat,
  ROUND(total_heures_brut, 2)         AS brut,
  ROUND(total_heures_equiv, 2)        AS equiv,
  ROUND(heures_complementaires, 2)    AS complementaires,
  ROUND(montant_complementaires, 2)   AS montant_fcfa
FROM vue_heures_enseignant
WHERE id_annee = 1
ORDER BY montant_complementaires DESC;

-- =============================================================================
-- FIN DU SCRIPT seed.sql
-- =============================================================================