// controllers/notifications.controller.js
// Notifications applicatives basées sur logs_actions

const { query } = require('../config/db');

const ACTION_LABELS = {
  CREATE_HEURE: 'Nouvelle séance enregistrée',
  UPDATE_HEURE: 'Séance modifiée',
  DELETE_HEURE: 'Séance supprimée',
  VALIDATE_HEURE: 'Séance validée par la RH',
  REJECT_HEURE: 'Séance rejetée par la RH',
  CREATE_USER: 'Nouveau compte utilisateur',
  UPDATE_USER: 'Profil utilisateur mis à jour',
  RESET_PASSWORD: 'Mot de passe réinitialisé',
  DEACTIVATE_USER: 'Compte désactivé',
  LOGIN: 'Connexion utilisateur',
};

const getNotifications = async (req, res) => {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit || '15', 10)));
    const unreadSince = req.query.unread_since ? new Date(req.query.unread_since) : null;

    const where = [];
    const params = [];

    // Enseignant: notifications centrées sur ses actions
    if (req.user.role === 'enseignant') {
      where.push('l.utilisateur_id = ?');
      params.push(req.user.id);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await query(
      `SELECT
         l.id,
         l.action,
         l.ressource,
         l.ressource_id,
         l.details,
         l.created_at,
         u.nom_complet AS auteur_nom
       FROM logs_actions l
       LEFT JOIN utilisateurs u ON u.id = l.utilisateur_id
       ${whereSql}
       ORDER BY l.created_at DESC
       LIMIT ?`,
      [...params, limit]
    );

    const notifications = rows.map((row) => ({
      id: row.id,
      action: row.action,
      titre: ACTION_LABELS[row.action] || row.action,
      message: row.ressource_id
        ? `${ACTION_LABELS[row.action] || row.action} - ${row.ressource} #${row.ressource_id}`
        : `${ACTION_LABELS[row.action] || row.action} - ${row.ressource}`,
      auteur: row.auteur_nom || 'Système',
      created_at: row.created_at,
      details: row.details,
    }));

    const unreadCount = unreadSince && !Number.isNaN(unreadSince.getTime())
      ? notifications.filter((n) => new Date(n.created_at) > unreadSince).length
      : notifications.length;

    return res.status(200).json({
      success: true,
      data: notifications,
      unread_count: unreadCount,
    });
  } catch (error) {
    console.error('❌ notifications.getNotifications:', error.message);
    return res.status(500).json({ success: false, message: 'Erreur interne du serveur.' });
  }
};

module.exports = { getNotifications };

