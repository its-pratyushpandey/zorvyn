const { Transaction } = require('../models/Transaction');
const { AppError } = require('../utils/appError');
const { clearInsightsCache } = require('./insightsCache');

const QUERY_TIMEOUT_MS = 5_000;
const MAX_PAGE_SIZE = 100;

const createTransaction = async (createdByUserId, dto) => {
  const tx = await Transaction.create({
    createdBy: createdByUserId,
    amount: dto.amount,
    type: dto.type,
    category: dto.category,
    date: dto.date,
    description: dto.description,
  });
  clearInsightsCache();
  return tx;
};

const getTransactionById = async (transactionId, { includeDeleted = false, createdBy } = {}) => {
  const query = { _id: transactionId };
  if (createdBy) query.createdBy = createdBy;
  if (!includeDeleted) query.isDeleted = false;
  const tx = await Transaction.findOne(query).lean().maxTimeMS(QUERY_TIMEOUT_MS);
  if (!tx) throw new AppError('Transaction not found', { statusCode: 404 });
  return tx;
};

const buildTransactionQuery = ({ createdBy, type, category, from, to, search, includeDeleted = false }) => {
  const q = {};
  if (createdBy) q.createdBy = createdBy;
  if (!includeDeleted) q.isDeleted = false;
  if (type) q.type = type;
  if (category) q.category = category;
  if (from || to) {
    q.date = {};
    if (from) q.date.$gte = from;
    if (to) q.date.$lte = to;
  }
  if (search) {
    q.$text = { $search: search };
  }
  return q;
};

const listTransactions = async ({ createdBy, type, category, from, to, search, page = 1, limit = 10, includeDeleted }) => {
  const safePage = Number.isFinite(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const normalizedLimit = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Number(limit) : 10;
  const safeLimit = Math.min(normalizedLimit, MAX_PAGE_SIZE);
  const skip = (safePage - 1) * safeLimit;
  const q = buildTransactionQuery({ createdBy, type, category, from, to, search, includeDeleted });

  const sort = search ? { score: { $meta: 'textScore' }, date: -1 } : { date: -1 };

  const findQuery = Transaction.find(q)
    .select('_id amount type category date description createdAt updatedAt')
    .sort(sort)
    .skip(skip)
    .limit(safeLimit)
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);
  // Sorting by textScore works without selecting the score field.

  const [items, total] = await Promise.all([findQuery, Transaction.countDocuments(q).maxTimeMS(QUERY_TIMEOUT_MS)]);

  return { items, page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) };
};

const updateTransaction = async (transactionId, dto, { createdBy } = {}) => {
  const filter = { _id: transactionId, isDeleted: false };
  if (createdBy) filter.createdBy = createdBy;

  const tx = await Transaction.findOneAndUpdate(
    filter,
    {
      $set: {
        ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.date !== undefined ? { date: dto.date } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
      },
    },
    { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }
  );
  if (!tx) throw new AppError('Transaction not found', { statusCode: 404 });
  clearInsightsCache();
  return tx;
};

const softDeleteTransaction = async (transactionId, { createdBy } = {}) => {
  const filter = { _id: transactionId, isDeleted: false };
  if (createdBy) filter.createdBy = createdBy;

  const tx = await Transaction.findOneAndUpdate(
    filter,
    { isDeleted: true, deletedAt: new Date() },
    { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }
  );
  if (!tx) throw new AppError('Transaction not found', { statusCode: 404 });
  clearInsightsCache();
  return tx;
};

module.exports = {
  createTransaction,
  getTransactionById,
  listTransactions,
  updateTransaction,
  softDeleteTransaction,
  buildTransactionQuery,
};
