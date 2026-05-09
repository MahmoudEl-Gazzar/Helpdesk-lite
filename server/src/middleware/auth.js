const { HttpError } = require('../utils/errors');

function requireAuth(req, _res, next) {
  if (!req.session || !req.session.user) {
    return next(new HttpError(401, 'Not authenticated'));
  }
  req.user = req.session.user;
  return next();
}

module.exports = { requireAuth };

