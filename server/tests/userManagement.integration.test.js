const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { app } = require('../src/app');
const { User } = require('../src/models/User');
const { Transaction } = require('../src/models/Transaction');
const { Roles } = require('../src/utils/constants');
const { createUser } = require('../src/services/userService');

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all([User.syncIndexes(), Transaction.syncIndexes()]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await Promise.all([User.deleteMany({}), Transaction.deleteMany({})]);
});

const seedUsers = async ({ includeSecondAdmin = false } = {}) => {
  const primaryAdmin = await createUser({
    name: 'Primary Admin',
    email: 'primary-admin@test.local',
    password: 'password123',
    role: Roles.ADMIN,
  });

  const viewer = await createUser({
    name: 'Viewer User',
    email: 'viewer-user@test.local',
    password: 'password123',
    role: Roles.VIEWER,
  });

  let secondaryAdmin = null;
  if (includeSecondAdmin) {
    secondaryAdmin = await createUser({
      name: 'Secondary Admin',
      email: 'secondary-admin@test.local',
      password: 'password123',
      role: Roles.ADMIN,
    });
  }

  return { primaryAdmin, secondaryAdmin, viewer };
};

test('prevents demoting the last active admin', async () => {
  const { primaryAdmin } = await seedUsers();

  const res = await request(app)
    .patch(`/api/v1/users/${primaryAdmin._id}/role`)
    .set('X-User-Email', primaryAdmin.email)
    .send({ role: Roles.VIEWER });

  expect(res.status).toBe(400);
  expect(res.body.success).toBe(false);
  expect(res.body.message).toBe('At least one active Admin is required');
});

test('admin can fetch a user by id', async () => {
  const { primaryAdmin, viewer } = await seedUsers();

  const res = await request(app)
    .get(`/api/v1/users/${viewer._id}`)
    .set('X-User-Email', primaryAdmin.email);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('User fetched');
  expect(res.body.data.user._id).toBe(String(viewer._id));
  expect(res.body.data.user.email).toBe(viewer.email);
});

test('returns 404 for unknown user id on user detail endpoint', async () => {
  const { primaryAdmin } = await seedUsers();
  const missingId = new mongoose.Types.ObjectId();

  const res = await request(app)
    .get(`/api/v1/users/${missingId}`)
    .set('X-User-Email', primaryAdmin.email);

  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
  expect(res.body.message).toBe('User not found');
  expect(res.body.error.userId).toBe(String(missingId));
});

test('prevents deactivating the last active admin', async () => {
  const { primaryAdmin } = await seedUsers();

  const res = await request(app)
    .patch(`/api/v1/users/${primaryAdmin._id}/status`)
    .set('X-User-Email', primaryAdmin.email)
    .send({ status: 'inactive' });

  expect(res.status).toBe(400);
  expect(res.body.success).toBe(false);
  expect(res.body.message).toBe('At least one active Admin is required');
});

test('allows admin status updates when another active admin exists', async () => {
  const { primaryAdmin } = await seedUsers({ includeSecondAdmin: true });

  const res = await request(app)
    .patch(`/api/v1/users/${primaryAdmin._id}/status`)
    .set('X-User-Email', primaryAdmin.email)
    .send({ status: 'inactive' });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data.user.status).toBe('inactive');
});

test('rejects invalid transaction date range filters', async () => {
  const { primaryAdmin } = await seedUsers();

  const res = await request(app)
    .get('/api/v1/transactions')
    .set('X-User-Email', primaryAdmin.email)
    .query({ from: '2026-06-10', to: '2026-06-01' });

  expect(res.status).toBe(400);
  expect(res.body.success).toBe(false);
  expect(res.body.message).toBe('Invalid query parameters');
  expect(res.body.error?.[0]?.message).toContain('"from" must be less than or equal to "to"');
});

test('rejects invalid insights date range filters', async () => {
  const { primaryAdmin } = await seedUsers();

  const res = await request(app)
    .get('/api/v1/insights/dashboard')
    .set('X-User-Email', primaryAdmin.email)
    .query({ from: '2026-06-10', to: '2026-06-01' });

  expect(res.status).toBe(400);
  expect(res.body.success).toBe(false);
  expect(res.body.message).toBe('Invalid query parameters');
  expect(res.body.error?.[0]?.message).toContain('"from" must be less than or equal to "to"');
});
