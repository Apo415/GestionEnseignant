// routes/exports.routes.js
// Routes pour la génération des exports PDF et Excel

const express               = require('express');
const { param, query }      = require('express-validator');
const ctrl                  = require('../controllers/exports.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole }       = require('../middlewares/role.middleware');
const { query: dbQuery }    = require('../config/db');

const router = express.Router();
router.use(authenticateToken);

// Validation commune
const validateAnnee = query('annee')
  .optional().isInt({ min: 1 }).withMessage('Le paramètre annee doit être un entier positif.').toInt();

const validateDept = query('departement')
  .optional().isInt({ min: 1 }).withMessage('Le paramètre departement doit être un entier positif.').toInt();

const validateEnseignantId = param('enseignantId')
  .isInt({ min: 1 }).withMessage('ID enseignant invalide.').toInt();

// =============================================================================
// GET /api/v1/exports/fiche/:enseignantId?annee=X
// Fiche individuelle PDF pour un enseignant
// Accès :
//   - admin, rh   → n'importe quel enseignant
//   - enseignant  → uniquement le sien (vérifié ci-dessous)
// =============================================================================
router.get(
  '/fiche/:enseignantId',
  validateEnseignantId,
  validateAnnee,
  requireRole('admin', 'rh', 'enseignant'),

  // Middleware de restriction pour le rôle enseignant
  async (req, res, next) => {
    if (req.user.role !== 'enseignant') return next();

    try {
      const rows = await dbQuery(
        'SELECT id FROM enseignants WHERE id_utilisateur = ? LIMIT 1',
        [req.user.id]
      );

      if (rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'Aucun profil enseignant associé à votre compte.',
          code:    'NO_ENSEIGNANT_PROFILE',
        });
      }

      const enseignantId = parseInt(req.params.enseignantId, 10);
      if (rows[0].id !== enseignantId) {
        return res.status(403).json({
          success: false,
          message: 'Accès refusé : vous ne pouvez télécharger que votre propre fiche.',
          code:    'FORBIDDEN',
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  },

  ctrl.exportFicheIndividuellePDF
);

// =============================================================================
// GET /api/v1/exports/etat-global?annee=X&departement=Y
// Fichier Excel avec tous les enseignants
// Accès : admin, rh
// =============================================================================
router.get(
  '/etat-global',
  [validateAnnee, validateDept],
  requireRole('admin', 'rh'),
  ctrl.exportEtatGlobalExcel
);

// =============================================================================
// GET /api/v1/exports/comptabilite?annee=X&departement=Y
// PDF formaté pour la comptabilité avec signatures
// Accès : admin, rh
// =============================================================================
router.get(
  '/comptabilite',
  [validateAnnee, validateDept],
  requireRole('admin', 'rh'),
  ctrl.exportEtatComptabilitePDF
);

module.exports = router;