const mongoose = require('mongoose');

const { connectDb } = require('../config/db');
const { logger } = require('../config/logger');
const { User } = require('../models/User');
const { Transaction } = require('../models/Transaction');
const { Roles } = require('../utils/constants');
const { createUser } = require('../services/userService');
const { seedDemoBudgets } = require('./demoBudgetSeed');
const { DEMO_PREFIX, buildDemoTransactions } = require('./seedHelpers');

async function ensureUserByEmail(email) {
  const existing = await User.findOne({ email });
  if (existing) return existing;

  const name = process.env.DEMO_NAME || 'Demo User';
  const password = process.env.DEMO_PASSWORD || 'password123';
  const role = process.env.DEMO_ROLE || Roles.VIEWER;

  return createUser({ name, email, password, role });
}

async function seedForEmail(email) {
  const user = await ensureUserByEmail(email);

  const purge = String(process.env.DEMO_PURGE || 'true').toLowerCase() === 'true';
  if (purge) {
    const result = await Transaction.deleteMany({ createdBy: user._id, description: { $regex: `^\\${DEMO_PREFIX}` } });
    logger.info('Purged existing demo transactions', { email, deleted: result.deletedCount });
  }

  const days = Number(process.env.DEMO_DAYS || 180);
  const count = Number(process.env.DEMO_COUNT || 45);

  const docs = buildDemoTransactions({ userId: user._id, days, count });
  await Transaction.insertMany(docs);

  logger.info('Seeded demo transactions', { email, count: docs.length });

  return user;
}

async function start() {
  await connectDb();

  const emailsRaw = process.env.DEMO_EMAILS || process.env.DEMO_EMAIL || process.env.ADMIN_EMAIL;
  if (!emailsRaw) {
    throw new Error('Provide DEMO_EMAILS (comma-separated) or DEMO_EMAIL or ADMIN_EMAIL in environment');
  }

  const emails = String(emailsRaw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (emails.length === 0) throw new Error('No demo emails provided');

  const users = [];
  for (const email of emails) {
    const seededUser = await seedForEmail(email);
    users.push(seededUser);
  }

  if (users.length > 0) {
    const purge = String(process.env.DEMO_PURGE || 'true').toLowerCase() === 'true';
    await seedDemoBudgets({
      ownerUserId: users[0]._id,
      purge,
      logger,
    });
  }

  await mongoose.disconnect();
}

start()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error('Failed to seed demo data', { err });
    process.exit(1);
  });
