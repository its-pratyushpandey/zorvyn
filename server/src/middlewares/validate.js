const { AppError } = require('../utils/appError');

/**
 * @param {{body?: import('joi').Schema, query?: import('joi').Schema, params?: import('joi').Schema}} schemas
 */
const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.body) {
      const { error, value } = schemas.body.validate(req.body, {
        abortEarly: false,
        stripUnknown: true,
      });
      if (error) throw new AppError('Invalid request body', { statusCode: 400, error: error.details });
      req.body = value;
    }

    if (schemas.query) {
      const { error, value } = schemas.query.validate(req.query, {
        abortEarly: false,
        stripUnknown: true,
      });
      if (error) throw new AppError('Invalid query parameters', { statusCode: 400, error: error.details });
      req.query = value;
    }

    if (schemas.params) {
      const { error, value } = schemas.params.validate(req.params, {
        abortEarly: false,
        stripUnknown: true,
      });
      if (error) throw new AppError('Invalid route parameters', { statusCode: 400, error: error.details });
      req.params = value;
    }

    next();
  } catch (e) {
    next(e);
  }
};

module.exports = { validate };
