const express = require('express');
const ctrl = require('../controllers/notifications.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { requireRole } = require('../middlewares/role.middleware');

const router = express.Router();

router.use(authenticateToken);
router.use(requireRole('admin', 'rh', 'enseignant'));

// GET /api/v1/notifications?limit=15&unread_since=ISO_DATE
router.get('/', ctrl.getNotifications);

module.exports = router;

