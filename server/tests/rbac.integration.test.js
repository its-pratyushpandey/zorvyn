const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { app } = require('../src/app');
const { Roles, TransactionType } = require('../src/utils/constants');
const { User } = require('../src/models/User');
const { Transaction } = require('../src/models/Transaction');
const { createUser } = require('../src/services/userService');

let mongo;

let adminEmail;
let analystEmail;
let viewerEmail;
let adminId;
let viewerId;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  await Promise.all([User.syncIndexes(), Transaction.syncIndexes()]);

  const [admin, analyst, viewer] = await Promise.all([
    createUser({
      name: 'Admin',
      email: 'admin@test.local',
      password: 'password123',
      role: Roles.ADMIN,
    }),
    createUser({
      name: 'Analyst',
      email: 'analyst@test.local',
      password: 'password123',
      role: Roles.ANALYST,
    }),
    createUser({
      name: 'Viewer',
      email: 'viewer@test.local',
      password: 'password123',
      role: Roles.VIEWER,
    }),
  ]);

  adminEmail = admin.email;
  analystEmail = analyst.email;
  viewerEmail = viewer.email;
  adminId = admin._id;
  viewerId = viewer._id;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await Transaction.deleteMany({});
});

const txPayload = {
  amount: 12.34,
  type: TransactionType.EXPENSE,
  category: 'Test',
  date: new Date('2026-04-02').toISOString(),
  description: 'RBAC test transaction',
};

test('blocks unauthenticated transaction create (401)', async () => {
  const res = await request(app).post('/api/v1/transactions').send(txPayload);
  expect(res.status).toBe(401);
  expect(res.body.success).toBe(false);
});

test('forbids Viewer creating transactions (403)', async () => {
  const res = await request(app)
    .post('/api/v1/transactions')
    .set('X-User-Email', viewerEmail)
    .send(txPayload);

  expect(res.status).toBe(403);
  expect(res.body.success).toBe(false);
});

test('allows Admin creating transactions (201)', async () => {
  const res = await request(app)
    .post('/api/v1/transactions')
    .set('X-User-Email', adminEmail)
    .send(txPayload);

  expect(res.status).toBe(201);
  expect(res.body.success).toBe(true);
  expect(res.body.data?.transaction?.category).toBe('Test');
});

test('forbids Viewer from analytics endpoint (403)', async () => {
  const res = await request(app)
    .get('/api/v1/insights/analytics')
    .set('X-User-Email', viewerEmail);

  expect(res.status).toBe(403);
  expect(res.body.success).toBe(false);
});

test('allows Analyst to access analytics endpoint (200)', async () => {
  const res = await request(app)
    .get('/api/v1/insights/analytics')
    .set('X-User-Email', analystEmail);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data).toBeTruthy();
});

test('allows Viewer to access dashboard insights (200)', async () => {
  const res = await request(app)
    .get('/api/v1/insights/dashboard')
    .set('X-User-Email', viewerEmail);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data).toBeTruthy();
});

test('allows all roles to read shared transactions list', async () => {
  await Transaction.create([
    {
      createdBy: adminId,
      amount: 100,
      type: TransactionType.INCOME,
      category: 'Admin Income',
      date: new Date('2026-04-01T00:00:00.000Z'),
      description: 'Admin record',
    },
    {
      createdBy: viewerId,
      amount: 40,
      type: TransactionType.EXPENSE,
      category: 'Viewer Expense',
      date: new Date('2026-04-02T00:00:00.000Z'),
      description: 'Viewer record',
    },
  ]);

  const res = await request(app)
    .get('/api/v1/transactions')
    .set('X-User-Email', viewerEmail);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data.total).toBe(2);
  expect(res.body.data.items).toHaveLength(2);
  const categories = res.body.data.items.map((item) => item.category).sort();
  expect(categories).toEqual(['Admin Income', 'Viewer Expense']);
});

test('allows read access to an existing transaction by id for non-admin roles', async () => {
  const adminTx = await Transaction.create({
    createdBy: adminId,
    amount: 75,
    type: TransactionType.EXPENSE,
    category: 'Admin Only',
    date: new Date('2026-04-03T00:00:00.000Z'),
    description: 'Private record',
  });

  const res = await request(app)
    .get(`/api/v1/transactions/${adminTx._id}`)
    .set('X-User-Email', viewerEmail);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data.transaction.category).toBe('Admin Only');
});

test('returns shared dashboard aggregates for every authorized role', async () => {
  await Transaction.create([
    {
      createdBy: adminId,
      amount: 500,
      type: TransactionType.INCOME,
      category: 'Salary',
      date: new Date('2026-04-01T00:00:00.000Z'),
      description: 'Admin salary',
    },
    {
      createdBy: viewerId,
      amount: 120,
      type: TransactionType.INCOME,
      category: 'Refund',
      date: new Date('2026-04-02T00:00:00.000Z'),
      description: 'Viewer refund',
    },
  ]);

  const [viewerRes, adminRes] = await Promise.all([
    request(app)
      .get('/api/v1/insights/dashboard')
      .set('X-User-Email', viewerEmail),
    request(app)
      .get('/api/v1/insights/dashboard')
      .set('X-User-Email', adminEmail),
  ]);

  expect(viewerRes.status).toBe(200);
  expect(viewerRes.body.success).toBe(true);
  expect(viewerRes.body.data.totals.totalIncome).toBe(620);

  expect(adminRes.status).toBe(200);
  expect(adminRes.body.success).toBe(true);
  expect(adminRes.body.data.totals.totalIncome).toBe(620);
});
