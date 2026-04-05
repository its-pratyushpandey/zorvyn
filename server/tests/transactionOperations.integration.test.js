const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { app } = require('../src/app');
const { Roles, TransactionType } = require('../src/utils/constants');
const { User } = require('../src/models/User');
const { Transaction } = require('../src/models/Transaction');
const { createUser } = require('../src/services/userService');

let mongo;
let admin;
let analyst;
let viewer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  await Promise.all([User.syncIndexes(), Transaction.syncIndexes()]);

  [admin, analyst, viewer] = await Promise.all([
    createUser({
      name: 'Admin',
      email: 'tx-admin@test.local',
      password: 'password123',
      role: Roles.ADMIN,
    }),
    createUser({
      name: 'Analyst',
      email: 'tx-analyst@test.local',
      password: 'password123',
      role: Roles.ANALYST,
    }),
    createUser({
      name: 'Viewer',
      email: 'tx-viewer@test.local',
      password: 'password123',
      role: Roles.VIEWER,
    }),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await Transaction.deleteMany({});
});

const createSampleTransaction = async (overrides = {}) =>
  Transaction.create({
    createdBy: admin._id,
    amount: 100,
    type: TransactionType.EXPENSE,
    category: 'Testing',
    date: new Date('2026-04-01T00:00:00.000Z'),
    description: 'Base transaction',
    ...overrides,
  });

test('admin can update an existing transaction', async () => {
  const tx = await createSampleTransaction();

  const res = await request(app)
    .patch(`/api/v1/transactions/${tx._id}`)
    .set('X-User-Email', admin.email)
    .send({
      amount: 250,
      type: TransactionType.INCOME,
      category: 'Updated',
      description: 'Updated description',
    });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data.transaction.amount).toBe(250);
  expect(res.body.data.transaction.type).toBe(TransactionType.INCOME);
  expect(res.body.data.transaction.category).toBe('Updated');
  expect(res.body.data.transaction.description).toBe('Updated description');
});

test('analyst and viewer cannot update transactions', async () => {
  const tx = await createSampleTransaction();

  const [analystRes, viewerRes] = await Promise.all([
    request(app)
      .patch(`/api/v1/transactions/${tx._id}`)
      .set('X-User-Email', analyst.email)
      .send({ amount: 99 }),
    request(app)
      .patch(`/api/v1/transactions/${tx._id}`)
      .set('X-User-Email', viewer.email)
      .send({ amount: 88 }),
  ]);

  expect(analystRes.status).toBe(403);
  expect(viewerRes.status).toBe(403);
});

test('returns 404 when updating a non-existent transaction', async () => {
  const missingId = new mongoose.Types.ObjectId();

  const res = await request(app)
    .patch(`/api/v1/transactions/${missingId}`)
    .set('X-User-Email', admin.email)
    .send({ amount: 123 });

  expect(res.status).toBe(404);
  expect(res.body.success).toBe(false);
  expect(res.body.message).toBe('Transaction not found');
});

test('admin can soft-delete and deleted transaction is hidden from read endpoints', async () => {
  const tx = await createSampleTransaction();

  const deleteRes = await request(app)
    .delete(`/api/v1/transactions/${tx._id}`)
    .set('X-User-Email', admin.email);

  expect(deleteRes.status).toBe(200);
  expect(deleteRes.body.success).toBe(true);
  expect(deleteRes.body.data.transaction.isDeleted).toBe(true);
  expect(deleteRes.body.data.transaction.deletedAt).toBeTruthy();

  const listRes = await request(app)
    .get('/api/v1/transactions')
    .set('X-User-Email', viewer.email);

  expect(listRes.status).toBe(200);
  expect(listRes.body.success).toBe(true);
  expect(listRes.body.data.total).toBe(0);
  expect(listRes.body.data.items).toEqual([]);

  const getRes = await request(app)
    .get(`/api/v1/transactions/${tx._id}`)
    .set('X-User-Email', analyst.email);

  expect(getRes.status).toBe(404);
  expect(getRes.body.success).toBe(false);
});

test('analyst and viewer cannot delete transactions', async () => {
  const tx = await createSampleTransaction();

  const [analystRes, viewerRes] = await Promise.all([
    request(app)
      .delete(`/api/v1/transactions/${tx._id}`)
      .set('X-User-Email', analyst.email),
    request(app)
      .delete(`/api/v1/transactions/${tx._id}`)
      .set('X-User-Email', viewer.email),
  ]);

  expect(analystRes.status).toBe(403);
  expect(viewerRes.status).toBe(403);
});
