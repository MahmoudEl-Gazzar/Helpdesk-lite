const { HttpError } = require('../utils/errors');

function requireRole(...roles) {
  return function (req, _res, next) {
    const role = req.user?.role;
    if (!role) return next(new HttpError(401, 'Not authenticated'));
    if (!roles.includes(role)) return next(new HttpError(403, 'Forbidden'));
    return next();
  };
}

module.exports = { requireRole };

