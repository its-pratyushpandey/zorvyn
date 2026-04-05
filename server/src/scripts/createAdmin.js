const { connectDb } = require('../config/db');
const { logger } = require('../config/logger');
const { Roles, UserStatus } = require('../utils/constants');
const { User } = require('../models/User');
const { hashPassword } = require('../services/passwordService');

const start = async () => {
  await connectDb();

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Admin';

  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const passwordHash = await hashPassword(password);

  const user = await User.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: Roles.ADMIN,
        status: UserStatus.ACTIVE,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  ).select('_id email name role status');

  logger.info('Seeded/updated Admin user', { email: user.email, role: user.role });
};

start()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error('Failed to seed Admin user', { err });
    process.exit(1);
  });
