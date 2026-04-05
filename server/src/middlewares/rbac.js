const { AppError } = require('../utils/appError');

/**
 * RBAC middleware.
 * @param {string[]} roles
 */
const requireRoles = (...roles) => (req, _res, next) => {
  const role = req.auth?.role;
  if (!role) return next(new AppError('Unauthorized', { statusCode: 401 }));
  if (!roles.includes(role)) {
    return next(new AppError('Forbidden', { statusCode: 403, error: { allowedRoles: roles } }));
  }
  next();
};

module.exports = { requireRoles };
