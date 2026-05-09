const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');

const { port, nodeEnv, sessionSecret } = require('./config/env');
const { HttpError } = require('./utils/errors');

const authRoutes = require('./routes/auth.routes');
const usersRoutes = require('./routes/users.routes');
const ticketsRoutes = require('./routes/tickets.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const notificationsRoutes = require('./routes/notifications.routes');
const { initDb } = require('./db/init');

const app = express();

// Ensure SQLite schema exists on boot
initDb();

app.use(
  helmet({
    contentSecurityPolicy: false
  })
);

app.use(express.json());

app.use(
  session({
    name: 'helpdesk.sid',
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      maxAge: 1000 * 60 * 60 * 8
    }
  })
);

// API
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationsRoutes);

// Static client
const clientDir = path.join(__dirname, '..', '..', 'client');
app.use(express.static(clientDir));

app.get('/', (_req, res) => {
  res.redirect('/login.html');
});

// 404
app.use((_req, _res, next) => next(new HttpError(404, 'Not found')));

// Error handler
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const payload = {
    ok: false,
    error: err.message || 'Server error'
  };
  if (nodeEnv !== 'production' && err.details) payload.details = err.details;
  if (nodeEnv !== 'production' && status === 500) {
    // eslint-disable-next-line no-console
    console.error(err);
  }
  res.status(status).json(payload);
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`HelpDesk Lite server running on http://localhost:${port}`);
});

