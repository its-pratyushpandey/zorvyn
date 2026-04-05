const { User } = require('../models/User');
const { AppError } = require('../utils/appError');
const { Roles, UserStatus } = require('../utils/constants');
const { parseBool } = require('../utils/parse');
const { hashPassword } = require('./passwordService');
const { signAccessToken } = require('./tokenService');

const QUERY_TIMEOUT_MS = 5_000;

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

const isRoleSessionEnabled = () => {
  if (process.env.NODE_ENV === 'production') return false;
  return parseBool(process.env.ENABLE_ROLE_SESSION_AUTH, true);
};

const getIdentityByRole = (role) => {
  const demoPassword = process.env.DEMO_DEFAULT_PASSWORD || 'change-me-now';

  const identities = {
    [Roles.ADMIN]: {
      role: Roles.ADMIN,
      name: process.env.ADMIN_NAME || 'Admin',
      email: normalizeEmail(process.env.ADMIN_EMAIL || 'admin@example.com'),
      password: process.env.ADMIN_PASSWORD || demoPassword,
    },
    [Roles.ANALYST]: {
      role: Roles.ANALYST,
      name: process.env.ANALYST_NAME || 'Analyst',
      email: normalizeEmail(process.env.ANALYST_EMAIL || 'analyst@example.com'),
      password: process.env.ANALYST_PASSWORD || demoPassword,
    },
    [Roles.VIEWER]: {
      role: Roles.VIEWER,
      name: process.env.VIEWER_NAME || 'Viewer',
      email: normalizeEmail(process.env.VIEWER_EMAIL || 'viewer@example.com'),
      password: process.env.VIEWER_PASSWORD || demoPassword,
    },
  };

  return identities[role] || null;
};

const ensureRoleUser = async (role) => {
  const identity = getIdentityByRole(role);
  if (!identity) {
    throw new AppError('Unsupported role', {
      statusCode: 400,
      error: { allowedRoles: Object.values(Roles) },
    });
  }

  let user = await User.findOne({ email: identity.email })
    .select('_id name email role status')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);

  if (!user) {
    const passwordHash = await hashPassword(identity.password);
    user = await User.create({
      name: identity.name,
      email: identity.email,
      passwordHash,
      role: identity.role,
      status: UserStatus.ACTIVE,
    });
    return user;
  }

  if (user.status !== UserStatus.ACTIVE) {
    throw new AppError('User is inactive', { statusCode: 403 });
  }

  if (user.role !== identity.role || user.name !== identity.name) {
    user = await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          role: identity.role,
          name: identity.name,
        },
      },
      { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }
    ).select('_id name email role status');
  }

  return user;
};

const createRoleSession = async ({ role }) => {
  if (!isRoleSessionEnabled()) {
    throw new AppError('Role-based access session is disabled', {
      statusCode: 403,
      error: {
        hint: 'Enable in non-production with ENABLE_ROLE_SESSION_AUTH=true',
      },
    });
  }

  const user = await ensureRoleUser(role);

  const accessToken = signAccessToken({ userId: user._id.toString() });
  return { accessToken, user };
};

const getMe = async (userId) => {
  const user = await User.findById(userId)
    .select('_id name email role status')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);
  if (!user) throw new AppError('User not found', { statusCode: 404 });
  if (user.status !== UserStatus.ACTIVE) throw new AppError('User is inactive', { statusCode: 403 });
  return user;
};

module.exports = {
  createRoleSession,
  getMe,
};
