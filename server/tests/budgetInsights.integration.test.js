const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { app } = require('../src/app');
const { User } = require('../src/models/User');
const { Budget } = require('../src/models/Budget');
const { Transaction } = require('../src/models/Transaction');
const { Roles, TransactionType } = require('../src/utils/constants');
const { createUser } = require('../src/services/userService');

let mongo;
let admin;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  await Promise.all([User.syncIndexes(), Budget.syncIndexes(), Transaction.syncIndexes()]);

  admin = await createUser({
    name: 'Insights Budget Admin',
    email: 'insights-budget-admin@test.local',
    password: 'password123',
    role: Roles.ADMIN,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await Promise.all([Budget.deleteMany({}), Transaction.deleteMany({})]);
});

test('budget performance returns utilization and status counts', async () => {
  await Budget.create([
    {
      createdBy: admin._id,
      category: 'Rent',
      categoryKey: 'rent',
      monthStart: new Date('2026-04-01T00:00:00.000Z'),
      limitAmount: 1000,
    },
    {
      createdBy: admin._id,
      category: 'Food',
      categoryKey: 'food',
      monthStart: new Date('2026-04-01T00:00:00.000Z'),
      limitAmount: 500,
    },
  ]);

  await Transaction.create([
    {
      createdBy: admin._id,
      amount: 900,
      type: TransactionType.EXPENSE,
      category: 'Rent',
      date: new Date('2026-04-05T00:00:00.000Z'),
    },
    {
      createdBy: admin._id,
      amount: 620,
      type: TransactionType.EXPENSE,
      category: 'Food',
      date: new Date('2026-04-10T00:00:00.000Z'),
    },
    {
      createdBy: admin._id,
      amount: 250,
      type: TransactionType.EXPENSE,
      category: 'Travel',
      date: new Date('2026-04-11T00:00:00.000Z'),
    },
  ]);

  const res = await request(app)
    .get('/api/v1/insights/budgets')
    .set('X-User-Email', admin.email)
    .query({ month: '2026-04-01' });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('Budget performance fetched');

  expect(res.body.data.totals.totalBudgeted).toBe(1500);
  expect(res.body.data.totals.totalSpent).toBe(1520);
  expect(res.body.data.totals.totalRemaining).toBe(-20);
  expect(res.body.data.totals.utilizationPct).toBe(101.33);

  expect(res.body.data.statusCounts).toEqual({ onTrack: 0, atRisk: 1, overspent: 1 });
  expect(res.body.data.items).toHaveLength(2);

  const food = res.body.data.items.find((item) => item.category === 'Food');
  const rent = res.body.data.items.find((item) => item.category === 'Rent');

  expect(food.spentAmount).toBe(620);
  expect(food.utilizationPct).toBe(124);
  expect(food.status).toBe('overspent');

  expect(rent.spentAmount).toBe(900);
  expect(rent.utilizationPct).toBe(90);
  expect(rent.status).toBe('at-risk');
});

test('dashboard includes metrics and trend comparisons', async () => {
  await Transaction.create([
    {
      createdBy: admin._id,
      amount: 1000,
      type: TransactionType.INCOME,
      category: 'Salary',
      date: new Date('2026-03-05T00:00:00.000Z'),
    },
    {
      createdBy: admin._id,
      amount: 700,
      type: TransactionType.INCOME,
      category: 'Salary',
      date: new Date('2026-04-05T00:00:00.000Z'),
    },
    {
      createdBy: admin._id,
      amount: 500,
      type: TransactionType.EXPENSE,
      category: 'Bills',
      date: new Date('2026-03-20T00:00:00.000Z'),
    },
    {
      createdBy: admin._id,
      amount: 650,
      type: TransactionType.EXPENSE,
      category: 'Bills',
      date: new Date('2026-04-20T00:00:00.000Z'),
    },
  ]);

  const res = await request(app)
    .get('/api/v1/insights/dashboard')
    .set('X-User-Email', admin.email)
    .query({ granularity: 'month' });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data.metrics).toBeTruthy();
  expect(res.body.data.metrics.totalTransactions).toBe(4);
  expect(res.body.data.metrics.savingsRate).toBe(32.35);
  expect(res.body.data.metrics.comparisons.currentBucket).toBe('2026-04');
  expect(res.body.data.metrics.comparisons.previousBucket).toBe('2026-03');
  expect(res.body.data.metrics.comparisons.incomeChangePct).toBe(-30);
  expect(res.body.data.metrics.comparisons.expenseChangePct).toBe(30);
});
