-- =============================================================================
-- MIGRATION 001: Add Validation Workflow & Payment Status
-- Description: Ajoute le système de validation des heures par la RH
--              et le tracking du statut de paiement
-- Version: 1.0
-- Date: 2026-04-30
-- =============================================================================

-- =============================================================================
-- 1. ALTER TABLE heures_effectuees — Ajouter colonnes de validation
-- =============================================================================

ALTER TABLE heures_effectuees
  ADD COLUMN statut_validation ENUM('en_attente', 'validé', 'rejeté')
    NOT NULL DEFAULT 'en_attente'
    AFTER id_annee,
  ADD COLUMN validé_par INT UNSIGNED NULL
    AFTER statut_validation,
  ADD COLUMN date_validation TIMESTAMP NULL
    AFTER validé_par,
  ADD COLUMN motif_rejet TEXT NULL
    AFTER date_validation,
  ADD INDEX idx_statut_validation (statut_validation),
  ADD INDEX idx_valide_par (validé_par),
  ADD CONSTRAINT fk_heure_valide_par
    FOREIGN KEY (validé_par) REFERENCES utilisateurs(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE;

-- =============================================================================
-- 2. CREATE TABLE paiements — Agrégation des paiements par enseignant/année
-- =============================================================================

CREATE TABLE IF NOT EXISTS paiements (
  id                         INT UNSIGNED        NOT NULL AUTO_INCREMENT,
  id_enseignant              INT UNSIGNED        NOT NULL,
  id_annee                   INT UNSIGNED        NOT NULL,
  statut                     ENUM('en_attente', 'approuvé', 'payé', 'annulé')
                                                 NOT NULL DEFAULT 'en_attente',
  montant_total              DECIMAL(12, 2)      NOT NULL DEFAULT 0.00,
  heures_complementaires     DECIMAL(8, 2)       NOT NULL DEFAULT 0.00,
  nombre_seances_validees   INT                 NOT NULL DEFAULT 0,
  validé_par                INT UNSIGNED            NULL DEFAULT NULL,
  payé_par                  INT UNSIGNED            NULL DEFAULT NULL,
  date_approuvé             TIMESTAMP               NULL DEFAULT NULL,
  date_paiement             TIMESTAMP               NULL DEFAULT NULL,
  created_at                TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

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
-- 3. Initialiser table paiements avec enregistrements pour enseignants existants
-- =============================================================================

INSERT INTO paiements (id_enseignant, id_annee, statut, montant_total, heures_complementaires, nombre_seances_validees)
SELECT DISTINCT
  e.id,
  a.id,
  'en_attente',
  0.00,
  0.00,
  0
FROM enseignants e
CROSS JOIN annees_academiques a
WHERE a.active = 1
ON DUPLICATE KEY UPDATE statut = 'en_attente';

-- =============================================================================
-- FIN DE LA MIGRATION
-- =============================================================================
