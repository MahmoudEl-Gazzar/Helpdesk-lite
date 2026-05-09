const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { get } = require('../config/db');
const { validateBody } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { HttpError } = require('../utils/errors');

const router = express.Router();

router.post(
  '/login',
  validateBody(
    z.object({
      email: z.string().email(),
      password: z.string().min(1)
    })
  ),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = get(
        `
        SELECT Id, FullName, Email, PasswordHash, Role, IsActive
        FROM Users
        WHERE Email = ?
        LIMIT 1;
        `,
        [email]
      );

      if (!user || !user.IsActive) throw new HttpError(401, 'Invalid email or password');

      const ok = await bcrypt.compare(password, user.PasswordHash);
      if (!ok) throw new HttpError(401, 'Invalid email or password');

      req.session.user = {
        id: user.Id,
        fullName: user.FullName,
        email: user.Email,
        role: user.Role
      };

      res.json({ ok: true, user: req.session.user });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', requireAuth, (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('helpdesk.sid');
    res.json({ ok: true });
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ ok: true, user: req.user });
});

// Optional: allow managers to create users (MVP keeps seeding via script)
router.post('/register', async (_req, _res, next) => {
  next(new HttpError(404, 'Not implemented. Use seed script.'));
});

module.exports = router;

