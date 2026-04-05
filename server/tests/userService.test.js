const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { Roles, UserStatus } = require('../src/utils/constants');
const { User } = require('../src/models/User');
const {
  createUser,
  listUsers,
  setUserRole,
  setUserStatus,
} = require('../src/services/userService');

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await User.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await User.deleteMany({});
});

test('createUser normalizes email and applies default role/status', async () => {
  const user = await createUser({
    name: 'Case User',
    email: 'CASE.USER@EXAMPLE.COM',
    password: 'password123',
  });

  expect(user.email).toBe('case.user@example.com');
  expect(user.role).toBe(Roles.VIEWER);
  expect(user.status).toBe(UserStatus.ACTIVE);
});

test('createUser stores hashed password and rejects duplicate email', async () => {
  await createUser({
    name: 'Original User',
    email: 'duplicate@example.com',
    password: 'password123',
    role: Roles.ADMIN,
  });

  const persisted = await User.findOne({ email: 'duplicate@example.com' }).select('+passwordHash').lean();
  expect(persisted.passwordHash).toBeTruthy();
  expect(persisted.passwordHash).not.toBe('password123');

  await expect(
    createUser({
      name: 'Duplicate User',
      email: 'DUPLICATE@EXAMPLE.COM',
      password: 'password123',
      role: Roles.VIEWER,
    })
  ).rejects.toMatchObject({ message: 'Email already in use', statusCode: 409 });
});

test('listUsers supports pagination and role/status filters', async () => {
  await Promise.all([
    createUser({
      name: 'Admin One',
      email: 'admin.one@example.com',
      password: 'password123',
      role: Roles.ADMIN,
      status: UserStatus.ACTIVE,
    }),
    createUser({
      name: 'Analyst One',
      email: 'analyst.one@example.com',
      password: 'password123',
      role: Roles.ANALYST,
      status: UserStatus.ACTIVE,
    }),
    createUser({
      name: 'Viewer One',
      email: 'viewer.one@example.com',
      password: 'password123',
      role: Roles.VIEWER,
      status: UserStatus.INACTIVE,
    }),
  ]);

  const roleFiltered = await listUsers({ role: Roles.ADMIN, page: 1, limit: 10 });
  expect(roleFiltered.total).toBe(1);
  expect(roleFiltered.items[0].role).toBe(Roles.ADMIN);

  const statusFiltered = await listUsers({ status: UserStatus.INACTIVE, page: 1, limit: 10 });
  expect(statusFiltered.total).toBe(1);
  expect(statusFiltered.items[0].status).toBe(UserStatus.INACTIVE);

  const paged = await listUsers({ page: 2, limit: 1 });
  expect(paged.page).toBe(2);
  expect(paged.limit).toBe(1);
  expect(paged.total).toBe(3);
  expect(paged.pages).toBe(3);
  expect(paged.items).toHaveLength(1);
});

test('listUsers supports text search on name and email', async () => {
  await Promise.all([
    createUser({
      name: 'Alicia Stone',
      email: 'alicia@example.com',
      password: 'password123',
      role: Roles.ADMIN,
    }),
    createUser({
      name: 'Bob Ray',
      email: 'finance.bob@example.com',
      password: 'password123',
      role: Roles.ANALYST,
    }),
  ]);

  const byName = await listUsers({ search: 'Alicia' });
  expect(byName.total).toBe(1);
  expect(byName.items[0].name).toBe('Alicia Stone');

  const byEmail = await listUsers({ search: 'finance.bob' });
  expect(byEmail.total).toBe(1);
  expect(byEmail.items[0].email).toBe('finance.bob@example.com');
});

test('setUserRole and setUserStatus block removing the last active admin', async () => {
  const admin = await createUser({
    name: 'Only Admin',
    email: 'only-admin@example.com',
    password: 'password123',
    role: Roles.ADMIN,
    status: UserStatus.ACTIVE,
  });

  await expect(setUserRole(admin._id, Roles.VIEWER)).rejects.toMatchObject({
    message: 'At least one active Admin is required',
    statusCode: 400,
  });

  await expect(setUserStatus(admin._id, UserStatus.INACTIVE)).rejects.toMatchObject({
    message: 'At least one active Admin is required',
    statusCode: 400,
  });
});

test('setUserRole and setUserStatus include userId in not-found errors', async () => {
  const missingId = new mongoose.Types.ObjectId().toString();

  await expect(setUserRole(missingId, Roles.ANALYST)).rejects.toMatchObject({
    message: 'User not found',
    statusCode: 404,
    error: { userId: missingId },
  });

  await expect(setUserStatus(missingId, UserStatus.INACTIVE)).rejects.toMatchObject({
    message: 'User not found',
    statusCode: 404,
    error: { userId: missingId },
  });
});
