const { User } = require('../models/User');
const { AppError } = require('../utils/appError');
const { hashPassword } = require('./passwordService');
const { Roles, UserStatus } = require('../utils/constants');

const QUERY_TIMEOUT_MS = 5_000;
const MAX_PAGE_SIZE = 100;

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertNotRemovingLastActiveAdmin = async ({ user, nextRole, nextStatus }) => {
  const isCurrentlyActiveAdmin = user.role === Roles.ADMIN && user.status === UserStatus.ACTIVE;
  if (!isCurrentlyActiveAdmin) return;

  const roleAfter = nextRole ?? user.role;
  const statusAfter = nextStatus ?? user.status;
  const remainsActiveAdmin = roleAfter === Roles.ADMIN && statusAfter === UserStatus.ACTIVE;
  if (remainsActiveAdmin) return;

  const activeAdminCount = await User.countDocuments({
    role: Roles.ADMIN,
    status: UserStatus.ACTIVE,
  }).maxTimeMS(QUERY_TIMEOUT_MS);

  if (activeAdminCount <= 1) {
    throw new AppError('At least one active Admin is required', {
      statusCode: 400,
      error: {
        hint: 'Create or activate another Admin before changing this account.',
      },
    });
  }
};

const createUser = async ({ name, email, password, role = Roles.VIEWER, status = UserStatus.ACTIVE }) => {
  const normalizedEmail = normalizeEmail(email);
  const existing = await User.findOne({ email: normalizedEmail })
    .select('_id')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);
  if (existing) throw new AppError('Email already in use', { statusCode: 409 });

  const passwordHash = await hashPassword(password);
  const user = await User.create({ name, email: normalizedEmail, passwordHash, role, status });
  return user;
};

const listUsers = async ({ page = 1, limit = 10, role, status, search }) => {
  const query = {};
  if (role) query.role = role;
  if (status) query.status = status;
  if (search) {
    const escapedSearch = escapeRegex(search);
    query.$or = [{ name: new RegExp(escapedSearch, 'i') }, { email: new RegExp(escapedSearch, 'i') }];
  }

  const safePage = Number.isFinite(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const normalizedLimit = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Number(limit) : 10;
  const safeLimit = Math.min(normalizedLimit, MAX_PAGE_SIZE);
  const skip = (safePage - 1) * safeLimit;
  const [items, total] = await Promise.all([
    User.find(query)
      .select('_id name email role status createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean()
      .maxTimeMS(QUERY_TIMEOUT_MS),
    User.countDocuments(query).maxTimeMS(QUERY_TIMEOUT_MS),
  ]);

  return { items, page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) };
};

const getUserById = async (userId) => {
  const user = await User.findById(userId)
    .select('_id name email role status createdAt updatedAt')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);

  if (!user) {
    throw new AppError('User not found', { statusCode: 404, error: { userId } });
  }

  return user;
};

const setUserRole = async (userId, role) => {
  const existing = await User.findById(userId)
    .select('_id name email role status')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);
  if (!existing) throw new AppError('User not found', { statusCode: 404, error: { userId } });

  await assertNotRemovingLastActiveAdmin({ user: existing, nextRole: role });

  const user = await User.findByIdAndUpdate(userId, { role }, { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }).select(
    '_id name email role status'
  );
  return user;
};

const setUserStatus = async (userId, status) => {
  const existing = await User.findById(userId)
    .select('_id name email role status')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);
  if (!existing) throw new AppError('User not found', { statusCode: 404, error: { userId } });

  await assertNotRemovingLastActiveAdmin({ user: existing, nextStatus: status });

  const user = await User.findByIdAndUpdate(userId, { status }, { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }).select(
    '_id name email role status'
  );
  return user;
};

module.exports = {
  createUser,
  listUsers,
  getUserById,
  setUserRole,
  setUserStatus,
};
