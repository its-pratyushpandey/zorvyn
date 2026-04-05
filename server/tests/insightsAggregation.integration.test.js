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

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  await Promise.all([User.syncIndexes(), Transaction.syncIndexes()]);

  [admin, analyst] = await Promise.all([
    createUser({
      name: 'Insights Admin',
      email: 'insights-admin@test.local',
      password: 'password123',
      role: Roles.ADMIN,
    }),
    createUser({
      name: 'Insights Analyst',
      email: 'insights-analyst@test.local',
      password: 'password123',
      role: Roles.ANALYST,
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

const seedTransactions = async () => {
  await Transaction.create([
    {
      createdBy: admin._id,
      amount: 1000,
      type: TransactionType.INCOME,
      category: 'Salary',
      date: new Date('2026-01-10T00:00:00.000Z'),
      description: 'January salary',
    },
    {
      createdBy: analyst._id,
      amount: 300,
      type: TransactionType.EXPENSE,
      category: 'Rent',
      date: new Date('2026-01-12T00:00:00.000Z'),
      description: 'January rent',
    },
    {
      createdBy: admin._id,
      amount: 200,
      type: TransactionType.EXPENSE,
      category: 'Food',
      date: new Date('2026-02-01T00:00:00.000Z'),
      description: 'Groceries',
    },
    {
      createdBy: analyst._id,
      amount: 400,
      type: TransactionType.INCOME,
      category: 'Bonus',
      date: new Date('2026-02-15T00:00:00.000Z'),
      description: 'Performance bonus',
    },
    {
      createdBy: admin._id,
      amount: 50,
      type: TransactionType.EXPENSE,
      category: 'Travel',
      date: new Date('2026-02-20T00:00:00.000Z'),
      description: 'Taxi',
    },
  ]);
};

test('dashboard returns correct totals, category totals, trends, and recent activity', async () => {
  await seedTransactions();

  const res = await request(app)
    .get('/api/v1/insights/dashboard')
    .set('X-User-Email', admin.email);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('Insights fetched');

  expect(res.body.data.totals.totalIncome).toBe(1400);
  expect(res.body.data.totals.totalExpenses).toBe(550);
  expect(res.body.data.totals.netBalance).toBe(850);

  expect(res.body.data.categoryTotals).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ category: 'Salary', type: TransactionType.INCOME, total: 1000 }),
      expect.objectContaining({ category: 'Rent', type: TransactionType.EXPENSE, total: 300 }),
      expect.objectContaining({ category: 'Food', type: TransactionType.EXPENSE, total: 200 }),
    ])
  );

  const januaryIncome = res.body.data.trends.find((item) => item.bucket === '2026-01' && item.type === TransactionType.INCOME);
  const februaryExpense = res.body.data.trends.find((item) => item.bucket === '2026-02' && item.type === TransactionType.EXPENSE);

  expect(januaryIncome).toBeTruthy();
  expect(januaryIncome.total).toBe(1000);
  expect(februaryExpense).toBeTruthy();
  expect(februaryExpense.total).toBe(250);

  expect(res.body.data.recentActivity).toHaveLength(5);
  expect(res.body.data.recentActivity[0].category).toBe('Travel');
});

test('dashboard date filters return correct subset totals', async () => {
  await seedTransactions();

  const res = await request(app)
    .get('/api/v1/insights/dashboard')
    .set('X-User-Email', admin.email)
    .query({ from: '2026-02-01', to: '2026-02-28' });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data.totals.totalIncome).toBe(400);
  expect(res.body.data.totals.totalExpenses).toBe(250);
  expect(res.body.data.totals.netBalance).toBe(150);
  expect(res.body.data.recentActivity).toHaveLength(3);
});

test('analytics returns grouped category and trend data for analyst role', async () => {
  await seedTransactions();

  const res = await request(app)
    .get('/api/v1/insights/analytics')
    .set('X-User-Email', analyst.email)
    .query({ granularity: 'week' });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('Analytics fetched');

  expect(res.body.data.categoryTotals).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ category: 'Salary', type: TransactionType.INCOME, total: 1000 }),
      expect.objectContaining({ category: 'Travel', type: TransactionType.EXPENSE, total: 50 }),
    ])
  );

  expect(Array.isArray(res.body.data.trends)).toBe(true);
  expect(res.body.data.trends.length).toBeGreaterThan(0);
  expect(res.body.data.trends[0].bucket).toMatch(/^\d{4}-\d{2}$/);
});

test('dashboard returns zeroed summary with no transactions', async () => {
  const res = await request(app)
    .get('/api/v1/insights/dashboard')
    .set('X-User-Email', admin.email);

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('No data available for insights');
  expect(res.body.data.totals).toEqual({
    totalIncome: 0,
    totalExpenses: 0,
    netBalance: 0,
  });
  expect(res.body.data.categoryTotals).toEqual([]);
  expect(res.body.data.trends).toEqual([]);
  expect(res.body.data.recentActivity).toEqual([]);
});

test('analytics returns empty arrays when no transactions match', async () => {
  const res = await request(app)
    .get('/api/v1/insights/analytics')
    .set('X-User-Email', analyst.email)
    .query({ from: '2026-01-01', to: '2026-01-31' });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.message).toBe('No data available for analytics');
  expect(res.body.data.categoryTotals).toEqual([]);
  expect(res.body.data.trends).toEqual([]);
});
