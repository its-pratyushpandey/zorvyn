const { Budget } = require('../models/Budget');
const { AppError } = require('../utils/appError');
const { toUtcMonthStart, normalizeCategoryKey } = require('../utils/date');
const { clearInsightsCache } = require('./insightsCache');

const QUERY_TIMEOUT_MS = 5_000;
const MAX_PAGE_SIZE = 100;

const normalizeCategory = (value) => String(value || '').trim();

const normalizeMonthStart = (value) => {
  try {
    return toUtcMonthStart(value);
  } catch {
    throw new AppError('Invalid month value', { statusCode: 400 });
  }
};

const buildListQuery = ({ month, from, to, category, includeDeleted = false }) => {
  const query = {};
  if (!includeDeleted) query.isDeleted = false;

  if (category) {
    query.categoryKey = normalizeCategoryKey(category);
  }

  if (month) {
    query.monthStart = normalizeMonthStart(month);
    return query;
  }

  if (from || to) {
    query.monthStart = {};
    if (from) query.monthStart.$gte = normalizeMonthStart(from);
    if (to) query.monthStart.$lte = normalizeMonthStart(to);
  }

  return query;
};

const createBudget = async (createdByUserId, dto) => {
  const category = normalizeCategory(dto.category);
  const categoryKey = normalizeCategoryKey(dto.category);
  const monthStart = normalizeMonthStart(dto.month);

  const existing = await Budget.findOne({
    categoryKey,
    monthStart,
    isDeleted: false,
  })
    .select('_id')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);

  if (existing) {
    throw new AppError('Budget already exists for category and month', {
      statusCode: 409,
      error: {
        category,
        monthStart,
      },
    });
  }

  const budget = await Budget.create({
    createdBy: createdByUserId,
    category,
    categoryKey,
    monthStart,
    limitAmount: dto.limitAmount,
    notes: dto.notes,
  });

  clearInsightsCache();
  return budget;
};

const listBudgets = async ({ page = 1, limit = 10, month, from, to, category, includeDeleted = false }) => {
  const safePage = Number.isFinite(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const normalizedLimit = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Number(limit) : 10;
  const safeLimit = Math.min(normalizedLimit, MAX_PAGE_SIZE);
  const skip = (safePage - 1) * safeLimit;

  const query = buildListQuery({ month, from, to, category, includeDeleted });

  const [items, total] = await Promise.all([
    Budget.find(query)
      .select('_id category categoryKey monthStart limitAmount notes isDeleted deletedAt createdAt updatedAt')
      .sort({ monthStart: -1, category: 1 })
      .skip(skip)
      .limit(safeLimit)
      .lean()
      .maxTimeMS(QUERY_TIMEOUT_MS),
    Budget.countDocuments(query).maxTimeMS(QUERY_TIMEOUT_MS),
  ]);

  return {
    items,
    page: safePage,
    limit: safeLimit,
    total,
    pages: Math.ceil(total / safeLimit),
  };
};

const getBudgetById = async (budgetId, { includeDeleted = false } = {}) => {
  const query = { _id: budgetId };
  if (!includeDeleted) query.isDeleted = false;

  const budget = await Budget.findOne(query).lean().maxTimeMS(QUERY_TIMEOUT_MS);
  if (!budget) throw new AppError('Budget not found', { statusCode: 404 });
  return budget;
};

const updateBudget = async (budgetId, dto) => {
  const existing = await Budget.findOne({ _id: budgetId, isDeleted: false }).lean().maxTimeMS(QUERY_TIMEOUT_MS);
  if (!existing) throw new AppError('Budget not found', { statusCode: 404 });

  const nextCategory = dto.category !== undefined ? normalizeCategory(dto.category) : existing.category;
  const nextCategoryKey = dto.category !== undefined ? normalizeCategoryKey(dto.category) : existing.categoryKey;
  const nextMonthStart = dto.month !== undefined ? normalizeMonthStart(dto.month) : existing.monthStart;

  const identityChanged =
    nextCategoryKey !== existing.categoryKey ||
    String(new Date(nextMonthStart).getTime()) !== String(new Date(existing.monthStart).getTime());

  if (identityChanged) {
    const duplicate = await Budget.findOne({
      _id: { $ne: budgetId },
      categoryKey: nextCategoryKey,
      monthStart: nextMonthStart,
      isDeleted: false,
    })
      .select('_id')
      .lean()
      .maxTimeMS(QUERY_TIMEOUT_MS);

    if (duplicate) {
      throw new AppError('Budget already exists for category and month', {
        statusCode: 409,
      });
    }
  }

  const updated = await Budget.findOneAndUpdate(
    { _id: budgetId, isDeleted: false },
    {
      $set: {
        ...(dto.category !== undefined ? { category: nextCategory, categoryKey: nextCategoryKey } : {}),
        ...(dto.month !== undefined ? { monthStart: nextMonthStart } : {}),
        ...(dto.limitAmount !== undefined ? { limitAmount: dto.limitAmount } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      },
    },
    { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }
  );

  if (!updated) throw new AppError('Budget not found', { statusCode: 404 });
  clearInsightsCache();
  return updated;
};

const softDeleteBudget = async (budgetId) => {
  const deleted = await Budget.findOneAndUpdate(
    { _id: budgetId, isDeleted: false },
    {
      $set: {
        isDeleted: true,
        deletedAt: new Date(),
      },
    },
    { new: true, lean: true, maxTimeMS: QUERY_TIMEOUT_MS }
  );

  if (!deleted) throw new AppError('Budget not found', { statusCode: 404 });
  clearInsightsCache();
  return deleted;
};

module.exports = {
  normalizeMonthStart,
  normalizeCategoryKey,
  buildListQuery,
  createBudget,
  listBudgets,
  getBudgetById,
  updateBudget,
  softDeleteBudget,
};
