const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { app } = require('../src/app');
const { User } = require('../src/models/User');
const { Roles, UserStatus } = require('../src/utils/constants');
const { hashPassword } = require('../src/services/passwordService');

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

test('creates a role session and resolves me via bearer token', async () => {
  const sessionRes = await request(app)
    .post('/api/v1/auth/session')
    .send({ role: Roles.ANALYST });

  expect(sessionRes.status).toBe(200);
  expect(sessionRes.body.success).toBe(true);
  expect(sessionRes.body.data?.accessToken).toBeTruthy();
  expect(sessionRes.body.data?.user?.role).toBe(Roles.ANALYST);

  const meRes = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${sessionRes.body.data.accessToken}`);

  expect(meRes.status).toBe(200);
  expect(meRes.body.success).toBe(true);
  expect(meRes.body.data?.user?.role).toBe(Roles.ANALYST);
});

test('blocks role session when mapped user is inactive', async () => {
  const viewerEmail = String(process.env.VIEWER_EMAIL || 'viewer@example.com').trim().toLowerCase();
  const passwordHash = await hashPassword(process.env.VIEWER_PASSWORD || 'change-me-now');

  await User.create({
    name: 'Viewer',
    email: viewerEmail,
    passwordHash,
    role: Roles.VIEWER,
    status: UserStatus.INACTIVE,
  });

  const res = await request(app)
    .post('/api/v1/auth/session')
    .send({ role: Roles.VIEWER });

  expect(res.status).toBe(403);
  expect(res.body.success).toBe(false);
});
