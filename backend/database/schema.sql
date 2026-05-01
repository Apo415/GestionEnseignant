-- =============================================================================
-- GESTION DES HEURES DES ENSEIGNANTS DU SUPÉRIEUR
-- Fichier : backend/database/schema.sql
-- Description : Création complète de la base de données
-- Moteur : MySQL 8.0 | Encodage : utf8mb4
-- =============================================================================

-- =============================================================================
-- 1. BASE DE DONNÉES
-- =============================================================================

DROP DATABASE IF EXISTS gestion_heures;

CREATE DATABASE gestion_heures
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE gestion_heures;

-- =============================================================================
-- 2. TABLE : utilisateurs
-- =============================================================================

CREATE TABLE utilisateurs (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  login         VARCHAR(50)     NOT NULL,
  mot_de_passe  VARCHAR(255)    NOT NULL,                   -- Hash bcrypt
  role          ENUM('admin','rh','enseignant') NOT NULL DEFAULT 'enseignant',
  nom_complet   VARCHAR(150)    NOT NULL,
  email         VARCHAR(150)    NOT NULL,
  actif         TINYINT(1)      NOT NULL DEFAULT 1,          -- 1=actif, 0=désactivé
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uk_login  (login),
  UNIQUE KEY uk_email  (email),
  INDEX  idx_role      (role),
  INDEX  idx_actif     (actif)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Comptes d''accès à l''application (admin, RH, enseignant)';

-- =============================================================================
-- 3. TABLE : departements
-- =============================================================================

CREATE TABLE departements (
  id                INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  nom_departement   VARCHAR(150)   NOT NULL,
  code_departement  VARCHAR(20)    NOT NULL,
  responsable       VARCHAR(150)       NULL DEFAULT NULL,    -- Nom du responsable (texte libre)
  created_at        TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uk_code_dept (code_departement),
  INDEX  idx_nom_dept     (nom_departement)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Départements pédagogiques de l''établissement';

-- =============================================================================
-- 4. TABLE : annees_academiques
-- =============================================================================

CREATE TABLE annees_academiques (
  id          INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  libelle     VARCHAR(20)    NOT NULL,                       -- Ex : '2025-2026'
  date_debut  DATE           NOT NULL,
  date_fin    DATE           NOT NULL,
  active      TINYINT(1)     NOT NULL DEFAULT 0,             -- Une seule active à la fois

  PRIMARY KEY (id),
  UNIQUE KEY uk_libelle   (libelle),
  INDEX  idx_active       (active),

  CONSTRAINT chk_dates_annee CHECK (date_fin > date_debut)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Années académiques (une seule peut être active simultanément)';

-- =============================================================================
-- 5. TABLE : enseignants
-- =============================================================================

CREATE TABLE enseignants (
  id              INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  nom             VARCHAR(100)     NOT NULL,
  prenom          VARCHAR(100)     NOT NULL,
  grade           ENUM(
                    'Assistant',
                    'Attaché de Recherche',
                    'Maître-Assistant',
                    'Maître de Conférences',
                    'Professeur'
                  )                NOT NULL DEFAULT 'Assistant',
  statut          ENUM('permanent','vacataire') NOT NULL DEFAULT 'permanent',
  taux_horaire    DECIMAL(10,2)    NOT NULL DEFAULT 0.00,    -- Montant/heure complémentaire (FCFA)
  heures_contrat  DECIMAL(8,2)    NOT NULL DEFAULT 0.00,    -- Quota contractuel d'heures équivalentes
  telephone       VARCHAR(20)          NULL DEFAULT NULL,
  id_departement  INT UNSIGNED     NOT NULL,
  id_utilisateur  INT UNSIGNED         NULL DEFAULT NULL,    -- NULL possible si pas encore de compte
  created_at      TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_departement (id_departement),
  INDEX idx_statut      (statut),
  INDEX idx_utilisateur (id_utilisateur),

  CONSTRAINT fk_enseignant_dept
    FOREIGN KEY (id_departement) REFERENCES departements(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_enseignant_user
    FOREIGN KEY (id_utilisateur) REFERENCES utilisateurs(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Profils enseignants (permanents et vacataires)';

-- =============================================================================
-- 6. TABLE : matieres
-- =============================================================================

CREATE TABLE matieres (
  id                    INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  intitule_cours        VARCHAR(200)   NOT NULL,
  filiere               VARCHAR(100)   NOT NULL,             -- Ex : 'Informatique', 'Réseaux'
  niveau                VARCHAR(30)   NOT NULL,
  volume_horaire_prevu  DECIMAL(8,2)   NOT NULL DEFAULT 0.00, -- Volume total prévu (heures)
  id_departement        INT UNSIGNED   NOT NULL,
  id_annee              INT UNSIGNED   NOT NULL,
  created_at            TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_niveau       (niveau),
  INDEX idx_filiere      (filiere),
  INDEX idx_dept_matiere (id_departement),
  INDEX idx_annee_mat    (id_annee),

  CONSTRAINT fk_matiere_dept
    FOREIGN KEY (id_departement) REFERENCES departements(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_matiere_annee
    FOREIGN KEY (id_annee) REFERENCES annees_academiques(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Matières enseignées par année académique et département';

-- =============================================================================
-- 7. TABLE : enseignant_matiere  (liaison N,N)
-- =============================================================================

CREATE TABLE enseignant_matiere (
  id_enseignant  INT UNSIGNED  NOT NULL,
  id_matiere     INT UNSIGNED  NOT NULL,
  assigned_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id_enseignant, id_matiere),           -- Clé primaire composée
  INDEX idx_em_enseignant (id_enseignant),
  INDEX idx_em_matiere    (id_matiere),

  CONSTRAINT fk_em_enseignant
    FOREIGN KEY (id_enseignant) REFERENCES enseignants(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,

  CONSTRAINT fk_em_matiere
    FOREIGN KEY (id_matiere) REFERENCES matieres(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Association N,N entre enseignants et matières';

-- =============================================================================
-- 8. TABLE : heures_effectuees
-- =============================================================================

CREATE TABLE heures_effectuees (
  id                  INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  date_cours          DATE             NOT NULL,
  heure_debut         TIME                 NULL DEFAULT NULL,
  heure_fin           TIME                 NULL DEFAULT NULL,
  type_heure          ENUM('CM','TD','TP') NOT NULL,              -- Cours Magistral / TD / TP
  duree               DECIMAL(5,2)     NOT NULL,                   -- Durée en heures (ex : 1.5 = 1h30)
  salle               VARCHAR(50)          NULL DEFAULT NULL,
  observations        TEXT                 NULL DEFAULT NULL,
  id_enseignant       INT UNSIGNED     NOT NULL,
  id_matiere          INT UNSIGNED     NOT NULL,
  id_annee            INT UNSIGNED     NOT NULL,
  saisie_par          INT UNSIGNED     NOT NULL,                   -- FK → utilisateurs (admin ou RH)
  date_saisie         TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  statut_validation   ENUM('en_attente', 'validé', 'rejeté') NOT NULL DEFAULT 'en_attente', -- Validation RH
  validé_par          INT UNSIGNED         NULL DEFAULT NULL,     -- FK → utilisateurs (RH qui valide)
  date_validation     TIMESTAMP            NULL DEFAULT NULL,     -- Quand la validation a eu lieu
  motif_rejet         TEXT                 NULL DEFAULT NULL,     -- Raison du rejet si applicable
  updated_at          TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_enseignant_annee (id_enseignant, id_annee),     -- Filtrage principal pour les calculs
  INDEX idx_date_cours       (date_cours),
  INDEX idx_matiere_heure    (id_matiere),
  INDEX idx_annee_heure      (id_annee),
  INDEX idx_statut_validation (statut_validation),          -- Pour filtrer heures en attente
  INDEX idx_valide_par       (validé_par),

  CONSTRAINT fk_heure_enseignant
    FOREIGN KEY (id_enseignant) REFERENCES enseignants(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_heure_matiere
    FOREIGN KEY (id_matiere) REFERENCES matieres(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_heure_annee
    FOREIGN KEY (id_annee) REFERENCES annees_academiques(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_heure_saisie_par
    FOREIGN KEY (saisie_par) REFERENCES utilisateurs(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_heure_valide_par
    FOREIGN KEY (validé_par) REFERENCES utilisateurs(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,

  CONSTRAINT chk_duree_positive CHECK (duree > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Séances de cours réellement effectuées par les enseignants';

-- =============================================================================
-- 9. TABLE : parametres_equivalence
-- =============================================================================

CREATE TABLE parametres_equivalence (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  type_heure  ENUM('CM','TD','TP') NOT NULL,
  coefficient DECIMAL(5,4)     NOT NULL,                    -- Multiplicateur (ex : CM=1.5)
  id_annee    INT UNSIGNED     NOT NULL,
  created_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uk_type_annee (type_heure, id_annee),          -- Un seul coeff par type par année
  INDEX idx_annee_equiv    (id_annee),

  CONSTRAINT fk_equiv_annee
    FOREIGN KEY (id_annee) REFERENCES annees_academiques(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT chk_coeff_positif CHECK (coefficient > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Coefficients d''équivalence CM/TD/TP par année académique';
  CREATE TABLE logs_actions (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  utilisateur_id INT UNSIGNED      NULL DEFAULT NULL,
  action         VARCHAR(100)  NOT NULL,
  ressource      VARCHAR(100)  NOT NULL,
  ressource_id   INT UNSIGNED      NULL DEFAULT NULL,
  details        JSON              NULL DEFAULT NULL,
  ip_address     VARCHAR(45)       NULL DEFAULT NULL,
  created_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  INDEX idx_log_user     (utilisateur_id),
  INDEX idx_log_action   (action),
  INDEX idx_log_date     (created_at),
  INDEX idx_log_ressource(ressource, ressource_id),

  CONSTRAINT fk_log_user
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Journal des actions utilisateurs (audit trail)';

-- =============================================================================
-- 10. TABLE : paiements
--
-- Agrégation du statut de paiement par enseignant et année académique.
-- Découple la validation des heures du statut de paiement.
-- =============================================================================

CREATE TABLE paiements (
  id                          INT UNSIGNED        NOT NULL AUTO_INCREMENT,
  id_enseignant               INT UNSIGNED        NOT NULL,
  id_annee                    INT UNSIGNED        NOT NULL,
  statut                      ENUM('en_attente', 'approuvé', 'payé', 'annulé')
                                                  NOT NULL DEFAULT 'en_attente',
  montant_total               DECIMAL(12, 2)      NOT NULL DEFAULT 0.00,
  heures_complementaires      DECIMAL(8, 2)       NOT NULL DEFAULT 0.00,
  nombre_seances_validees     INT                 NOT NULL DEFAULT 0,
  validé_par                  INT UNSIGNED            NULL DEFAULT NULL,
  payé_par                    INT UNSIGNED            NULL DEFAULT NULL,
  date_approuvé               TIMESTAMP               NULL DEFAULT NULL,
  date_paiement               TIMESTAMP               NULL DEFAULT NULL,
  created_at                  TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                  TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uk_ens_annee (id_enseignant, id_annee),
  INDEX idx_statut (statut),
  INDEX idx_date_paiement (date_paiement),
  INDEX idx_created_at (created_at),

  CONSTRAINT fk_paiement_enseignant
    FOREIGN KEY (id_enseignant) REFERENCES enseignants(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_paiement_annee
    FOREIGN KEY (id_annee) REFERENCES annees_academiques(id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,

  CONSTRAINT fk_paiement_valide_par
    FOREIGN KEY (validé_par) REFERENCES utilisateurs(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,

  CONSTRAINT fk_paiement_paye_par
    FOREIGN KEY (payé_par) REFERENCES utilisateurs(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Agrégation des paiements par enseignant et année académique';

-- =============================================================================
-- 11. VUE : vue_heures_enseignant
--
-- Calcule pour chaque enseignant et chaque année :
--   • total_heures_brut      : somme brute des durées saisies
--   • total_heures_equiv     : SUM(duree * coefficient) selon type_heure
--   • heures_normales        : MIN(total_equiv, heures_contrat)
--   • heures_complementaires : MAX(0, total_equiv - heures_contrat)
--   • montant_complementaires: heures_comp * taux_horaire
--   • montant_validé         : montant basé UNIQUEMENT sur heures validées
-- =============================================================================

CREATE OR REPLACE VIEW vue_heures_enseignant AS
SELECT
  e.id                                                              AS id_enseignant,
  e.nom,
  e.prenom,
  CONCAT(e.prenom, ' ', e.nom)                                      AS nom_complet,
  e.grade,
  e.statut,
  e.taux_horaire,
  e.heures_contrat,
  d.nom_departement,
  d.code_departement,
  a.id                                                              AS id_annee,
  a.libelle                                                         AS annee_libelle,

  -- Volume brut saisi (sans coefficient) — TOUTES les heures
  COALESCE(SUM(h.duree), 0)                                         AS total_heures_brut,

  -- Détail par type d'heure — TOUTES les heures
  COALESCE(SUM(CASE WHEN h.type_heure = 'CM' THEN h.duree ELSE 0 END), 0) AS heures_cm,
  COALESCE(SUM(CASE WHEN h.type_heure = 'TD' THEN h.duree ELSE 0 END), 0) AS heures_td,
  COALESCE(SUM(CASE WHEN h.type_heure = 'TP' THEN h.duree ELSE 0 END), 0) AS heures_tp,

  -- Heures équivalentes : SUM(durée × coefficient par type) — TOUTES les heures
  COALESCE(
    SUM(
      h.duree * (
        SELECT pe.coefficient
        FROM   parametres_equivalence pe
        WHERE  pe.type_heure = h.type_heure
        AND    pe.id_annee   = h.id_annee
        LIMIT  1
      )
    ), 0
  )                                                                 AS total_heures_equiv,

  -- Heures normales = MIN(heures_equiv, heures_contrat)
  LEAST(
    COALESCE(
      SUM(
        h.duree * (
          SELECT pe.coefficient
          FROM   parametres_equivalence pe
          WHERE  pe.type_heure = h.type_heure
          AND    pe.id_annee   = h.id_annee
          LIMIT  1
        )
      ), 0
    ),
    e.heures_contrat
  )                                                                 AS heures_normales,

  -- Heures complémentaires = MAX(0, heures_equiv - heures_contrat)
  GREATEST(
    0,
    COALESCE(
      SUM(
        h.duree * (
          SELECT pe.coefficient
          FROM   parametres_equivalence pe
          WHERE  pe.type_heure = h.type_heure
          AND    pe.id_annee   = h.id_annee
          LIMIT  1
        )
      ), 0
    ) - e.heures_contrat
  )                                                                 AS heures_complementaires,

  -- Montant à payer = heures_complémentaires × taux_horaire (TOUTES les heures)
  GREATEST(
    0,
    COALESCE(
      SUM(
        h.duree * (
          SELECT pe.coefficient
          FROM   parametres_equivalence pe
          WHERE  pe.type_heure = h.type_heure
          AND    pe.id_annee   = h.id_annee
          LIMIT  1
        )
      ), 0
    ) - e.heures_contrat
  ) * e.taux_horaire                                                AS montant_complementaires,

  -- COLONNES VALIDÉES — Uniquement heures validées par RH
  COALESCE(SUM(CASE WHEN h.statut_validation = 'validé' THEN h.duree ELSE 0 END), 0) AS total_heures_brut_validees,

  COALESCE(
    SUM(
      CASE WHEN h.statut_validation = 'validé'
        THEN h.duree * (
          SELECT pe.coefficient
          FROM   parametres_equivalence pe
          WHERE  pe.type_heure = h.type_heure
          AND    pe.id_annee   = h.id_annee
          LIMIT  1
        )
      ELSE 0 END
    ), 0
  )                                                                 AS total_heures_equiv_validees,

  -- Heures complémentaires VALIDÉES
  GREATEST(
    0,
    COALESCE(
      SUM(
        CASE WHEN h.statut_validation = 'validé'
          THEN h.duree * (
            SELECT pe.coefficient
            FROM   parametres_equivalence pe
            WHERE  pe.type_heure = h.type_heure
            AND    pe.id_annee   = h.id_annee
            LIMIT  1
          )
        ELSE 0 END
      ), 0
    ) - e.heures_contrat
  )                                                                 AS heures_complementaires_validees,

  -- Montant À PAYER (basé UNIQUEMENT sur heures validées)
  GREATEST(
    0,
    COALESCE(
      SUM(
        CASE WHEN h.statut_validation = 'validé'
          THEN h.duree * (
            SELECT pe.coefficient
            FROM   parametres_equivalence pe
            WHERE  pe.type_heure = h.type_heure
            AND    pe.id_annee   = h.id_annee
            LIMIT  1
          )
        ELSE 0 END
      ), 0
    ) - e.heures_contrat
  ) * e.taux_horaire                                                AS montant_validé

FROM      enseignants         e
JOIN      departements        d  ON d.id       = e.id_departement
JOIN      annees_academiques  a  ON a.id       IS NOT NULL           -- Produit croisé contrôlé
LEFT JOIN heures_effectuees   h  ON h.id_enseignant = e.id
                                AND h.id_annee      = a.id
GROUP BY
  e.id, e.nom, e.prenom, e.grade, e.statut,
  e.taux_horaire, e.heures_contrat,
  d.nom_departement, d.code_departement,
  a.id, a.libelle;

-- =============================================================================
-- FIN DU SCRIPT schema.sql
-- =============================================================================