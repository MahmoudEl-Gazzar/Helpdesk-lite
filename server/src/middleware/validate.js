const { ZodError } = require('zod');
const { HttpError } = require('../utils/errors');

function validateBody(schema) {
  return function (req, _res, next) {
    try {
      req.body = schema.parse(req.body);
      return next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(new HttpError(400, 'Validation error', err.flatten()));
      }
      return next(err);
    }
  };
}

module.exports = { validateBody };

