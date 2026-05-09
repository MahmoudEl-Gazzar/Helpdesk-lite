const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { all, run } = require('../config/db');
const { HttpError } = require('../utils/errors');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const unreadOnly = String(req.query.unreadOnly || 'false').toLowerCase() === 'true';
    const notifications = all(
      `
      SELECT
        Id, TicketId, Type, Message, IsRead, CreatedAt
      FROM Notifications
      WHERE UserId = ?
        AND (? = 0 OR IsRead = 0)
      ORDER BY CreatedAt DESC;
      `,
      [req.user.id, unreadOnly ? 1 : 0]
    );
    res.json({ ok: true, notifications });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = run(
      `
      UPDATE Notifications
      SET IsRead = 1
      WHERE Id = ? AND UserId = ?;
      `,
      [id, req.user.id]
    );

    const updated = result.changes || 0;
    if (!updated) throw new HttpError(404, 'Notification not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', requireAuth, async (req, res, next) => {
  try {
    run(
      `
      UPDATE Notifications
      SET IsRead = 1
      WHERE UserId = ? AND IsRead = 0;
      `,
      [req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

