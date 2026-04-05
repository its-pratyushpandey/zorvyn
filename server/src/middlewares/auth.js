const { AppError } = require('../utils/appError');
const { User } = require('../models/User');
const { parseBool } = require('../utils/parse');
const { Roles, UserStatus } = require('../utils/constants');
const { hashPassword } = require('../services/passwordService');
const { verifyAccessToken } = require('../services/tokenService');
const { logger } = require('../config/logger');

const QUERY_TIMEOUT_MS = 5_000;

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

const shouldAutoProvisionDemoUsers = () => {
  if (process.env.NODE_ENV === 'production') return false;
  const fallback = process.env.NODE_ENV === 'development';
  return parseBool(process.env.DEMO_AUTO_PROVISION ?? process.env.AUTO_PROVISION_DEMO_USERS, fallback);
};

const getDemoIdentityForEmail = (email) => {
  const demoPassword = process.env.DEMO_DEFAULT_PASSWORD || 'password123';

  const demoIdentities = [
    {
      role: Roles.ADMIN,
      name: process.env.ADMIN_NAME || 'Admin',
      email: normalizeEmail(process.env.ADMIN_EMAIL || 'admin@example.com'),
      password: process.env.ADMIN_PASSWORD || demoPassword,
    },
    {
      role: Roles.ANALYST,
      name: process.env.ANALYST_NAME || 'Analyst',
      email: normalizeEmail(process.env.ANALYST_EMAIL || 'analyst@example.com'),
      password: process.env.ANALYST_PASSWORD || demoPassword,
    },
    {
      role: Roles.VIEWER,
      name: process.env.VIEWER_NAME || 'Viewer',
      email: normalizeEmail(process.env.VIEWER_EMAIL || 'viewer@example.com'),
      password: process.env.VIEWER_PASSWORD || demoPassword,
    },
  ];

  return demoIdentities.find((u) => u.email === email) || null;
};

const provisionDemoUser = async ({ name, email, role, password }) => {
  const passwordHash = await hashPassword(password);
  return User.create({ name, email, passwordHash, role, status: UserStatus.ACTIVE });
};

const getBearerToken = (req) => {
  const header = req.get('authorization');
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
};

const auth = async (req, _res, next) => {
  try {
    // Production-style auth: JWT Bearer token.
    const bearerToken = getBearerToken(req);
    if (bearerToken) {
      const payload = verifyAccessToken(bearerToken);
      const userId = String(payload.sub).trim();

      const user = await User.findById(userId)
        .select('_id role status email name')
        .lean()
        .maxTimeMS(QUERY_TIMEOUT_MS);
      if (!user) {
        throw new AppError('Unauthorized', { statusCode: 401, error: { hint: 'User not found for token subject' } });
      }
      if (user.status !== 'active') throw new AppError('User is inactive', { statusCode: 403 });

      req.auth = {
        userId: user._id.toString(),
        role: user.role,
        user,
      };

      return next();
    }

    // Legacy mock identity (assignment/demo mode).
    // Identify the caller by a stable user key sent with each request.
    // Preferred: X-User-Email. Alternative: X-User-Id.
    const emailHeader = req.get('x-user-email');
    const idHeader = req.get('x-user-id');

    if (!emailHeader && !idHeader) {
      throw new AppError('Missing user identity header', {
        statusCode: 401,
        error: {
          required: ['Authorization: Bearer <token>', 'X-User-Email', 'X-User-Id'],
          examples: [{ Authorization: 'Bearer <jwt>' }, { 'X-User-Email': 'admin@example.com' }],
        },
      });
    }

    const normalizedEmail = emailHeader ? normalizeEmail(emailHeader) : null;
    const query = normalizedEmail ? { email: normalizedEmail } : { _id: String(idHeader).trim() };

    let user;
    try {
      user = await User.findOne(query)
        .select('_id role status email name')
        .lean()
        .maxTimeMS(QUERY_TIMEOUT_MS);
    } catch {
      throw new AppError('Invalid user identity header', {
        statusCode: 401,
        error: { hint: 'Ensure X-User-Email is a valid email or X-User-Id is a valid ObjectId' },
      });
    }

    // Dev convenience: auto-provision the built-in demo identities if they don't exist yet.
    // This keeps the mock-header auth flow smooth while still persisting identities in MongoDB.
    if (!user && normalizedEmail && shouldAutoProvisionDemoUsers()) {
      const demoIdentity = getDemoIdentityForEmail(normalizedEmail);
      if (demoIdentity) {
        try {
          user = await provisionDemoUser(demoIdentity);
          logger.info('Auto-provisioned demo user', { email: user.email, role: user.role });
        } catch {
          // Handle races / unique index conflicts by re-reading.
          user = await User.findOne({ email: normalizedEmail })
            .select('_id role status email name')
            .lean()
            .maxTimeMS(QUERY_TIMEOUT_MS);
        }
      }
    }

    if (!user) {
      throw new AppError('User not found', {
        statusCode: 401,
        error: {
          email: normalizedEmail || undefined,
          hint:
            'Seed demo users with `npm run seed:quickstart` (recommended) or create the user via the Admin Users page/API.',
        },
      });
    }
    if (user.status !== 'active') throw new AppError('User is inactive', { statusCode: 403 });

    req.auth = {
      userId: user._id.toString(),
      role: user.role,
      user,
    };

    next();
  } catch (e) {
    next(e);
  }
};

module.exports = { auth };
