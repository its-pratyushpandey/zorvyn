const mongoose = require('mongoose');

const { connectDb } = require('../config/db');
const { logger } = require('../config/logger');
const { Roles, UserStatus } = require('../utils/constants');
const { parseBool } = require('../utils/parse');
const { User } = require('../models/User');
const { Transaction } = require('../models/Transaction');
const { hashPassword } = require('../services/passwordService');
const { seedDemoBudgets } = require('./demoBudgetSeed');
const { DEMO_PREFIX, buildDemoTransactions } = require('./seedHelpers');

const getEnv = (key, fallback) => {
  const value = process.env[key];
  return value === undefined || value === '' ? fallback : value;
};

async function ensureUser({ name, email, password, role }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const passwordHash = await hashPassword(password);

  const user = await User.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: {
        name,
        role,
        status: UserStatus.ACTIVE,
        passwordHash,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  ).select('_id email name role status');

  return user;
}

async function seedTransactionsForUser(user, { days, count, purge }) {
  if (purge) {
    const result = await Transaction.deleteMany({
      createdBy: user._id,
      description: { $regex: `^\\${DEMO_PREFIX}` },
    });

    logger.info('Purged existing demo transactions', {
      email: user.email,
      deleted: result.deletedCount,
    });
  }

  const docs = buildDemoTransactions({ userId: user._id, days, count });
  await Transaction.insertMany(docs);

  logger.info('Seeded demo transactions', { email: user.email, count: docs.length });
}

async function start() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed:quickstart in production');
  }

  await connectDb();

  const adminEmail = getEnv('ADMIN_EMAIL', null);
  const adminPassword = getEnv('ADMIN_PASSWORD', null);
  const adminName = getEnv('ADMIN_NAME', 'Admin');

  if (!adminEmail || !adminPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required (set them in server/.env)');
  }

  const analystEmail = getEnv('ANALYST_EMAIL', 'analyst@example.com');
  const analystPassword = getEnv('ANALYST_PASSWORD', 'password123');
  const analystName = getEnv('ANALYST_NAME', 'Analyst');

  const viewerEmail = getEnv('VIEWER_EMAIL', 'viewer@example.com');
  const viewerPassword = getEnv('VIEWER_PASSWORD', 'password123');
  const viewerName = getEnv('VIEWER_NAME', 'Viewer');

  const purge = parseBool(getEnv('DEMO_PURGE', 'true'), true);
  const days = Number(getEnv('DEMO_DAYS', '180'));
  const count = Number(getEnv('DEMO_COUNT', '45'));

  if (!Number.isFinite(days) || days <= 0) throw new Error('DEMO_DAYS must be a positive number');
  if (!Number.isFinite(count) || count <= 0) throw new Error('DEMO_COUNT must be a positive number');

  const [admin, analyst, viewer] = await Promise.all([
    ensureUser({ name: adminName, email: adminEmail, password: adminPassword, role: Roles.ADMIN }),
    ensureUser({ name: analystName, email: analystEmail, password: analystPassword, role: Roles.ANALYST }),
    ensureUser({ name: viewerName, email: viewerEmail, password: viewerPassword, role: Roles.VIEWER }),
  ]);

  await seedTransactionsForUser(admin, { days, count, purge });
  await seedTransactionsForUser(analyst, { days, count, purge });
  await seedTransactionsForUser(viewer, { days, count, purge });

  await seedDemoBudgets({
    ownerUserId: admin._id,
    purge,
    logger,
  });

  logger.info('Quickstart seed complete', {
    users: [admin.email, analyst.email, viewer.email],
  });

  await mongoose.disconnect();
}

start()
  .then(() => process.exit(0))
  .catch(async (err) => {
    logger.error('Quickstart seed failed', { err: err?.message || err });
    try {
      await mongoose.disconnect();
    } catch {
      // ignore
    }
    process.exit(1);
  });
