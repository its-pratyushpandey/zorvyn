const jwt = require('jsonwebtoken');

const { env } = require('../config/env');
const { AppError } = require('../utils/appError');

const signAccessToken = ({ userId }) =>
  jwt.sign(
    {
      sub: userId,
      typ: 'access',
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
    }
  );

const verifyAccessToken = (token) => {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (!payload?.sub) throw new AppError('Invalid token payload', { statusCode: 401 });
    return payload;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Invalid or expired token', { statusCode: 401 });
  }
};

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
