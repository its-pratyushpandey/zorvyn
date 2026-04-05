const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { TransactionType } = require('../src/utils/constants');
const { Transaction } = require('../src/models/Transaction');
const { listTransactions, createTransaction } = require('../src/services/transactionService');

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  // Ensure indexes (including text index) exist for $text search.
  await Transaction.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

afterEach(async () => {
  await Transaction.deleteMany({});
});

test('lists empty dataset with total=0', async () => {
  const result = await listTransactions({ page: 1, limit: 10 });
  expect(result.total).toBe(0);
  expect(result.items).toEqual([]);
});

test('creates and lists transactions', async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  await createTransaction(userId, {
    amount: 100,
    type: TransactionType.INCOME,
    category: 'Salary',
    date: new Date('2026-01-01'),
    description: 'Jan salary',
  });

  const result = await listTransactions({ createdBy: userId, page: 1, limit: 10 });
  expect(result.total).toBe(1);
  expect(result.items[0].category).toBe('Salary');
});

test('search returns full transaction documents', async () => {
  const userId = new mongoose.Types.ObjectId().toString();

  await createTransaction(userId, {
    amount: 100,
    type: TransactionType.INCOME,
    category: 'Salary',
    date: new Date('2026-01-01'),
    description: 'Jan salary',
  });

  await createTransaction(userId, {
    amount: 50,
    type: TransactionType.EXPENSE,
    category: 'Rent',
    date: new Date('2026-01-02'),
    description: 'Rent payment',
  });

  const result = await listTransactions({ createdBy: userId, search: 'salary', page: 1, limit: 10 });
  expect(result.total).toBe(1);
  expect(result.items[0].category).toBe('Salary');
  expect(result.items[0].amount).toBe(100);
  expect(result.items[0].type).toBe(TransactionType.INCOME);
});
