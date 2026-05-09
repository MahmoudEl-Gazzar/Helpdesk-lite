const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { all } = require('../config/db');

const router = express.Router();

router.get('/me', requireAuth, (req, res) => {
  res.json({ ok: true, user: req.user });
});

router.get('/', requireAuth, requireRole('agent', 'manager'), async (req, res, next) => {
  try {
    const role = req.query.role ? String(req.query.role) : null;
    const users = all(
      `
      SELECT Id, FullName, Email, Role
      FROM Users
      WHERE IsActive = 1
        AND (? IS NULL OR Role = ?)
      ORDER BY FullName ASC;
      `,
      [role, role]
    );
    res.json({ ok: true, users });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

