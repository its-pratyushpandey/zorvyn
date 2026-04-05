const { AppError } = require('../utils/appError');

const errorHandler = (err, req, res, _next) => {
  const isAppError = err instanceof AppError;
  const isDev = process.env.NODE_ENV === 'development';

  const statusCode = isAppError ? err.statusCode : 500;
  const message = isAppError ? err.message : isDev ? err.message || 'Internal Server Error' : 'Internal Server Error';

  const details = isAppError ? err.error ?? null : isDev ? { stack: err.stack } : null;

  res.status(statusCode).json({
    success: false,
    message,
    error: details,
  });
};

module.exports = { errorHandler };
