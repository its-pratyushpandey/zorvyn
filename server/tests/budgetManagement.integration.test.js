const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { app } = require('../src/app');
const { User } = require('../src/models/User');
const { Budget } = require('../src/models/Budget');
const { Roles } = require('../src/utils/constants');
const { createUser } = require('../src/services/userService');

let mongo;
let admin;
let analyst;
let viewer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  await Promise.all([User.syncIndexes(), Budget.syncIndexes()]);

  [admin, analyst, viewer] = await Promise.all([
    createUser({
      name: 'Budget Admin',
      email: 'budget-admin@test.local',
      password: 'password123',
      role: Roles.ADMIN,
    }),
    createUser({
      name: 'Budget Analyst',
      email: 'budget-analyst@test.local',
      password: 'password123',
      role: Roles.ANALYST,
    }),
    createUser({
      name: 'Budget Viewer',
      email: 'budget-viewer@test.local',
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
  await Budget.deleteMany({});
});

test('admin can create and list budgets', async () => {
  const createRes = await request(app)
    .post('/api/v1/budgets')
    .set('X-User-Email', admin.email)
    .send({
      category: 'Rent',
      month: '2026-04-01',
      limitAmount: 1200,
      notes: 'Monthly housing limit',
    });

  expect(createRes.status).toBe(201);
  expect(createRes.body.success).toBe(true);
  expect(createRes.body.data.budget.category).toBe('Rent');

  const listRes = await request(app)
    .get('/api/v1/budgets')
    .set('X-User-Email', admin.email)
    .query({ month: '2026-04-01' });

  expect(listRes.status).toBe(200);
  expect(listRes.body.success).toBe(true);
  expect(listRes.body.data.total).toBe(1);
  expect(listRes.body.data.items[0].limitAmount).toBe(1200);
});

test('non-admin roles cannot create budgets', async () => {
  const [analystRes, viewerRes] = await Promise.all([
    request(app)
      .post('/api/v1/budgets')
      .set('X-User-Email', analyst.email)
      .send({
        category: 'Travel',
        month: '2026-04-01',
        limitAmount: 400,
      }),
    request(app)
      .post('/api/v1/budgets')
      .set('X-User-Email', viewer.email)
      .send({
        category: 'Travel',
        month: '2026-04-01',
        limitAmount: 400,
      }),
  ]);

  expect(analystRes.status).toBe(403);
  expect(viewerRes.status).toBe(403);
});

test('all roles can list budgets', async () => {
  await Budget.create({
    createdBy: admin._id,
    category: 'Food',
    categoryKey: 'food',
    monthStart: new Date('2026-05-01T00:00:00.000Z'),
    limitAmount: 500,
    notes: 'Meals and groceries',
  });

  const [adminRes, analystRes, viewerRes] = await Promise.all([
    request(app).get('/api/v1/budgets').set('X-User-Email', admin.email),
    request(app).get('/api/v1/budgets').set('X-User-Email', analyst.email),
    request(app).get('/api/v1/budgets').set('X-User-Email', viewer.email),
  ]);

  expect(adminRes.status).toBe(200);
  expect(analystRes.status).toBe(200);
  expect(viewerRes.status).toBe(200);
  expect(adminRes.body.data.total).toBe(1);
  expect(analystRes.body.data.total).toBe(1);
  expect(viewerRes.body.data.total).toBe(1);
});

test('all roles can fetch an existing budget by id', async () => {
  const budget = await Budget.create({
    createdBy: admin._id,
    category: 'Insurance',
    categoryKey: 'insurance',
    monthStart: new Date('2026-06-01T00:00:00.000Z'),
    limitAmount: 220,
    notes: 'Insurance plan',
  });

  const [adminRes, analystRes, viewerRes] = await Promise.all([
    request(app).get(`/api/v1/budgets/${budget._id}`).set('X-User-Email', admin.email),
    request(app).get(`/api/v1/budgets/${budget._id}`).set('X-User-Email', analyst.email),
    request(app).get(`/api/v1/budgets/${budget._id}`).set('X-User-Email', viewer.email),
  ]);

  expect(adminRes.status).toBe(200);
  expect(analystRes.status).toBe(200);
  expect(viewerRes.status).toBe(200);

  expect(adminRes.body.data.budget.category).toBe('Insurance');
  expect(analystRes.body.data.budget._id).toBe(String(budget._id));
  expect(viewerRes.body.data.budget.limitAmount).toBe(220);
});

test('soft-deleted budgets are not accessible via budget detail endpoint', async () => {
  const budget = await Budget.create({
    createdBy: admin._id,
    category: 'Archive Test',
    categoryKey: 'archive test',
    monthStart: new Date('2026-07-01T00:00:00.000Z'),
    limitAmount: 180,
  });

  const deleteRes = await request(app)
    .delete(`/api/v1/budgets/${budget._id}`)
    .set('X-User-Email', admin.email);

  expect(deleteRes.status).toBe(200);

  const getRes = await request(app)
    .get(`/api/v1/budgets/${budget._id}`)
    .set('X-User-Email', viewer.email);

  expect(getRes.status).toBe(404);
  expect(getRes.body.success).toBe(false);
  expect(getRes.body.message).toBe('Budget not found');
});

test('admin can update and soft-delete budgets', async () => {
  const budget = await Budget.create({
    createdBy: admin._id,
    category: 'Utilities',
    categoryKey: 'utilities',
    monthStart: new Date('2026-05-01T00:00:00.000Z'),
    limitAmount: 300,
    notes: 'Bills',
  });

  const updateRes = await request(app)
    .patch(`/api/v1/budgets/${budget._id}`)
    .set('X-User-Email', admin.email)
    .send({ limitAmount: 350, notes: 'Updated bills budget' });

  expect(updateRes.status).toBe(200);
  expect(updateRes.body.success).toBe(true);
  expect(updateRes.body.data.budget.limitAmount).toBe(350);

  const deleteRes = await request(app)
    .delete(`/api/v1/budgets/${budget._id}`)
    .set('X-User-Email', admin.email);

  expect(deleteRes.status).toBe(200);
  expect(deleteRes.body.success).toBe(true);
  expect(deleteRes.body.data.budget.isDeleted).toBe(true);

  const listRes = await request(app)
    .get('/api/v1/budgets')
    .set('X-User-Email', admin.email);

  expect(listRes.status).toBe(200);
  expect(listRes.body.data.total).toBe(0);
});
