-- =============================================================================
-- MIGRATION 002: Time slots + niveaux dynamiques
-- Description:
--   1) Ajoute heure_debut / heure_fin sur heures_effectuees
--   2) Rend matieres.niveau dynamique (VARCHAR au lieu de ENUM)
-- Date: 2026-05-01
-- =============================================================================

ALTER TABLE heures_effectuees
  ADD COLUMN IF NOT EXISTS heure_debut TIME NULL AFTER date_cours,
  ADD COLUMN IF NOT EXISTS heure_fin   TIME NULL AFTER heure_debut;

ALTER TABLE matieres
  MODIFY COLUMN niveau VARCHAR(30) NOT NULL;

