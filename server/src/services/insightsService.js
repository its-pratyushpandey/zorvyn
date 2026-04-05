const mongoose = require('mongoose');
const { Transaction } = require('../models/Transaction');
const { Budget } = require('../models/Budget');
const { toUtcMonthStart } = require('../utils/date');
const { buildInsightsCacheKey, getOrSetInsightsCache } = require('./insightsCache');

const QUERY_TIMEOUT_MS = 5_000;

const roundTo = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round((Number(value || 0) + Number.EPSILON) * factor) / factor;
};

const toMonthKey = (dateValue) => {
  const date = new Date(dateValue);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const normalizeMonthStart = (value) => toUtcMonthStart(value);

const endOfUtcDay = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
};

const startOfCurrentUtcMonth = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
};

const nextUtcMonth = (monthStart) =>
  new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1, 0, 0, 0, 0));

const getTrendBucketSeries = (rows) => {
  const bucketMap = new Map();

  for (const row of rows || []) {
    const bucket = String(row.bucket || '');
    if (!bucket) continue;
    const current = bucketMap.get(bucket) || { bucket, income: 0, expense: 0, net: 0 };
    const amount = Number(row.total || 0);
    if (row.type === 'income') current.income += amount;
    if (row.type === 'expense') current.expense += amount;
    current.net = current.income - current.expense;
    bucketMap.set(bucket, current);
  }

  return Array.from(bucketMap.values()).sort((a, b) => a.bucket.localeCompare(b.bucket));
};

const calcPctChange = (current, previous) => {
  const curr = Number(current || 0);
  const prev = Number(previous || 0);
  if (prev === 0) return curr === 0 ? 0 : 100;
  return roundTo(((curr - prev) / Math.abs(prev)) * 100, 2);
};

const buildDashboardMetrics = ({ totals, trends, transactionStats }) => {
  const totalIncome = Number(totals?.totalIncome || 0);
  const totalExpenses = Number(totals?.totalExpenses || 0);
  const netBalance = Number(totals?.netBalance || 0);
  const txCount = Number(transactionStats?.totalTransactions || 0);

  const bucketSeries = getTrendBucketSeries(trends);
  const currentBucket = bucketSeries[bucketSeries.length - 1] || null;
  const previousBucket = bucketSeries[bucketSeries.length - 2] || null;

  return {
    totalTransactions: txCount,
    averageTransactionAmount: roundTo(transactionStats?.averageTransactionAmount || 0),
    largestExpense: roundTo(transactionStats?.largestExpense || 0),
    savingsRate: totalIncome > 0 ? roundTo((netBalance / totalIncome) * 100) : 0,
    expenseRatio: totalIncome > 0 ? roundTo((totalExpenses / totalIncome) * 100) : 0,
    averageIncomePerBucket:
      bucketSeries.length > 0
        ? roundTo(bucketSeries.reduce((sum, row) => sum + Number(row.income || 0), 0) / bucketSeries.length)
        : 0,
    averageExpensePerBucket:
      bucketSeries.length > 0
        ? roundTo(bucketSeries.reduce((sum, row) => sum + Number(row.expense || 0), 0) / bucketSeries.length)
        : 0,
    comparisons: {
      currentBucket: currentBucket?.bucket || null,
      previousBucket: previousBucket?.bucket || null,
      incomeChangePct: currentBucket && previousBucket ? calcPctChange(currentBucket.income, previousBucket.income) : 0,
      expenseChangePct: currentBucket && previousBucket ? calcPctChange(currentBucket.expense, previousBucket.expense) : 0,
      netChangePct: currentBucket && previousBucket ? calcPctChange(currentBucket.net, previousBucket.net) : 0,
    },
  };
};

const resolveBudgetWindow = ({ month, from, to } = {}) => {
  if (month) {
    const monthStart = normalizeMonthStart(month);
    return {
      budgetMonthFrom: monthStart,
      budgetMonthTo: monthStart,
      txFrom: monthStart,
      txTo: nextUtcMonth(monthStart),
      txToIsExclusive: true,
    };
  }

  if (from || to) {
    const budgetMonthFrom = from ? normalizeMonthStart(from) : null;
    const budgetMonthTo = to ? normalizeMonthStart(to) : null;
    return {
      budgetMonthFrom,
      budgetMonthTo,
      txFrom: from || null,
      txTo: to ? endOfUtcDay(to) : null,
      txToIsExclusive: false,
    };
  }

  const currentMonthStart = startOfCurrentUtcMonth();
  return {
    budgetMonthFrom: currentMonthStart,
    budgetMonthTo: currentMonthStart,
    txFrom: currentMonthStart,
    txTo: nextUtcMonth(currentMonthStart),
    txToIsExclusive: true,
  };
};

const buildBaseMatch = ({ createdBy, from, to } = {}) => {
  const match = { isDeleted: false };
  if (createdBy) {
    match.createdBy = mongoose.Types.ObjectId.isValid(createdBy)
      ? new mongoose.Types.ObjectId(createdBy)
      : createdBy;
  }
  if (from || to) {
    match.date = {};
    if (from) match.date.$gte = from;
    if (to) match.date.$lte = to;
  }
  return match;
};

const getTotals = async (params) => {
  const match = buildBaseMatch(params);

  const result = await Transaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalIncome: {
          $sum: {
            $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0],
          },
        },
        totalExpenses: {
          $sum: {
            $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        totalIncome: 1,
        totalExpenses: 1,
        netBalance: { $subtract: ['$totalIncome', '$totalExpenses'] },
      },
    },
  ]).option({ maxTimeMS: QUERY_TIMEOUT_MS });

  return result[0] || { totalIncome: 0, totalExpenses: 0, netBalance: 0 };
};

const getCategoryTotals = async (params) => {
  const match = buildBaseMatch(params);

  const result = await Transaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: { category: '$category', type: '$type' },
        total: { $sum: '$amount' },
      },
    },
    {
      $project: {
        _id: 0,
        category: '$_id.category',
        type: '$_id.type',
        total: 1,
      },
    },
    { $sort: { total: -1 } },
  ]).option({ maxTimeMS: QUERY_TIMEOUT_MS });

  return result;
};

const getTrends = async (params, { granularity = 'month' } = {}) => {
  const match = buildBaseMatch(params);

  const dateFormat = granularity === 'week' ? '%G-%V' : '%Y-%m';

  const result = await Transaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: { bucket: { $dateToString: { format: dateFormat, date: '$date' } }, type: '$type' },
        total: { $sum: '$amount' },
      },
    },
    {
      $project: {
        _id: 0,
        bucket: '$_id.bucket',
        type: '$_id.type',
        total: 1,
      },
    },
    { $sort: { bucket: 1 } },
  ]).option({ maxTimeMS: QUERY_TIMEOUT_MS });

  return result;
};

const getRecentActivity = async (params, { limit = 10 } = {}) => {
  const match = buildBaseMatch(params);

  // Defined as "recent transactions" (not audit-log actions)
  return Transaction.find(match)
    .sort({ date: -1 })
    .limit(limit)
    .select('_id amount type category date description createdBy')
    .lean()
    .maxTimeMS(QUERY_TIMEOUT_MS);
};

const getDashboardSummary = async (params, options = {}) => {
  const match = buildBaseMatch(params);
  const granularity = options.granularity || 'month';
  const dateFormat = granularity === 'week' ? '%G-%V' : '%Y-%m';
  const recentLimit =
    Number.isFinite(Number(options.recentLimit)) && Number(options.recentLimit) > 0
      ? Math.min(Number(options.recentLimit), 100)
      : 10;

  const cacheKey = buildInsightsCacheKey('dashboard-summary', {
    params,
    granularity,
    recentLimit,
  });
  return getOrSetInsightsCache(cacheKey, async () => {
    const result = await Transaction.aggregate([
      { $match: match },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalIncome: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'income'] }, '$amount', 0],
                  },
                },
                totalExpenses: {
                  $sum: {
                    $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalIncome: 1,
                totalExpenses: 1,
                netBalance: { $subtract: ['$totalIncome', '$totalExpenses'] },
              },
            },
          ],
          trends: [
            {
              $group: {
                _id: { bucket: { $dateToString: { format: dateFormat, date: '$date' } }, type: '$type' },
                total: { $sum: '$amount' },
              },
            },
            {
              $project: {
                _id: 0,
                bucket: '$_id.bucket',
                type: '$_id.type',
                total: 1,
              },
            },
            { $sort: { bucket: 1 } },
          ],
          categoryTotals: [
            {
              $group: {
                _id: { category: '$category', type: '$type' },
                total: { $sum: '$amount' },
              },
            },
            {
              $project: {
                _id: 0,
                category: '$_id.category',
                type: '$_id.type',
                total: 1,
              },
            },
            { $sort: { total: -1 } },
          ],
          recentActivity: [
            { $sort: { date: -1 } },
            { $limit: recentLimit },
            {
              $project: {
                _id: 1,
                amount: 1,
                type: 1,
                category: 1,
                date: 1,
                description: 1,
                createdBy: 1,
              },
            },
          ],
          transactionStats: [
            {
              $group: {
                _id: null,
                totalTransactions: { $sum: 1 },
                averageTransactionAmount: { $avg: '$amount' },
                largestExpense: {
                  $max: {
                    $cond: [{ $eq: ['$type', 'expense'] }, '$amount', 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalTransactions: 1,
                averageTransactionAmount: 1,
                largestExpense: 1,
              },
            },
          ],
        },
      },
      {
        $project: {
          totals: {
            $ifNull: [
              { $arrayElemAt: ['$totals', 0] },
              { totalIncome: 0, totalExpenses: 0, netBalance: 0 },
            ],
          },
          trends: 1,
          categoryTotals: 1,
          recentActivity: 1,
          transactionStats: {
            $ifNull: [
              { $arrayElemAt: ['$transactionStats', 0] },
              {
                totalTransactions: 0,
                averageTransactionAmount: 0,
                largestExpense: 0,
              },
            ],
          },
        },
      },
    ]).option({ maxTimeMS: QUERY_TIMEOUT_MS });

    const base =
      result[0] || {
        totals: { totalIncome: 0, totalExpenses: 0, netBalance: 0 },
        trends: [],
        categoryTotals: [],
        recentActivity: [],
        transactionStats: {
          totalTransactions: 0,
          averageTransactionAmount: 0,
          largestExpense: 0,
        },
      };

    return {
      totals: base.totals,
      trends: base.trends,
      categoryTotals: base.categoryTotals,
      recentActivity: base.recentActivity,
      metrics: buildDashboardMetrics({
        totals: base.totals,
        trends: base.trends,
        transactionStats: base.transactionStats,
      }),
    };
  });
};

const getAnalyticsInsights = async (params, options = {}) => {
  const granularity = options.granularity || 'month';
  const dateFormat = granularity === 'week' ? '%G-%V' : '%Y-%m';
  const match = buildBaseMatch(params);

  const cacheKey = buildInsightsCacheKey('analytics-insights', {
    params,
    granularity,
  });

  return getOrSetInsightsCache(cacheKey, async () => {
    const result = await Transaction.aggregate([
      { $match: match },
      {
        $facet: {
          categoryTotals: [
            {
              $group: {
                _id: { category: '$category', type: '$type' },
                total: { $sum: '$amount' },
              },
            },
            {
              $project: {
                _id: 0,
                category: '$_id.category',
                type: '$_id.type',
                total: 1,
              },
            },
            { $sort: { total: -1 } },
          ],
          trends: [
            {
              $group: {
                _id: { bucket: { $dateToString: { format: dateFormat, date: '$date' } }, type: '$type' },
                total: { $sum: '$amount' },
              },
            },
            {
              $project: {
                _id: 0,
                bucket: '$_id.bucket',
                type: '$_id.type',
                total: 1,
              },
            },
            { $sort: { bucket: 1 } },
          ],
        },
      },
      {
        $project: {
          categoryTotals: 1,
          trends: 1,
        },
      },
    ]).option({ maxTimeMS: QUERY_TIMEOUT_MS });

    return {
      categoryTotals: result[0]?.categoryTotals || [],
      trends: result[0]?.trends || [],
    };
  });
};

const getBudgetPerformance = async ({ month, from, to } = {}) => {
  const cacheKey = buildInsightsCacheKey('budget-performance', { month, from, to });
  return getOrSetInsightsCache(cacheKey, async () => {
    const { budgetMonthFrom, budgetMonthTo, txFrom, txTo, txToIsExclusive } = resolveBudgetWindow({ month, from, to });

    const budgetQuery = { isDeleted: false };
    if (budgetMonthFrom || budgetMonthTo) {
      budgetQuery.monthStart = {};
      if (budgetMonthFrom) budgetQuery.monthStart.$gte = budgetMonthFrom;
      if (budgetMonthTo) budgetQuery.monthStart.$lte = budgetMonthTo;
    }

    const budgets = await Budget.find(budgetQuery)
      .select('_id category categoryKey monthStart limitAmount notes')
      .sort({ monthStart: -1, category: 1 })
      .lean()
      .maxTimeMS(QUERY_TIMEOUT_MS);

    if (budgets.length === 0) {
      return {
        window: {
          from: txFrom || null,
          to: txTo || null,
        },
        totals: {
          totalBudgeted: 0,
          totalSpent: 0,
          totalRemaining: 0,
          utilizationPct: 0,
        },
        statusCounts: {
          onTrack: 0,
          atRisk: 0,
          overspent: 0,
        },
        items: [],
      };
    }

    const txMatch = {
      isDeleted: false,
      type: 'expense',
    };
    if (txFrom || txTo) {
      txMatch.date = {};
      if (txFrom) txMatch.date.$gte = txFrom;
      if (txTo) {
        if (txToIsExclusive) txMatch.date.$lt = txTo;
        else txMatch.date.$lte = txTo;
      }
    }

    const expenses = await Transaction.aggregate([
      { $match: txMatch },
      {
        $group: {
          _id: {
            monthBucket: { $dateToString: { format: '%Y-%m', date: '$date' } },
            categoryKey: { $toLower: '$category' },
          },
          spentAmount: { $sum: '$amount' },
        },
      },
      {
        $project: {
          _id: 0,
          monthBucket: '$_id.monthBucket',
          categoryKey: '$_id.categoryKey',
          spentAmount: 1,
        },
      },
    ]).option({ maxTimeMS: QUERY_TIMEOUT_MS });

    const spentByBudgetKey = new Map();
    for (const row of expenses) {
      const key = `${row.monthBucket}:${row.categoryKey}`;
      spentByBudgetKey.set(key, Number(row.spentAmount || 0));
    }

    const items = budgets.map((budget) => {
      const monthBucket = toMonthKey(budget.monthStart);
      const key = `${monthBucket}:${budget.categoryKey}`;
      const spentAmount = Number(spentByBudgetKey.get(key) || 0);
      const limitAmount = Number(budget.limitAmount || 0);
      const remainingAmount = roundTo(limitAmount - spentAmount);
      const utilizationPct = limitAmount > 0 ? roundTo((spentAmount / limitAmount) * 100) : 0;
      const status = utilizationPct > 100 ? 'overspent' : utilizationPct >= 85 ? 'at-risk' : 'on-track';

      return {
        ...budget,
        spentAmount: roundTo(spentAmount),
        remainingAmount,
        utilizationPct,
        status,
      };
    });

    const totals = items.reduce(
      (acc, item) => {
        acc.totalBudgeted += Number(item.limitAmount || 0);
        acc.totalSpent += Number(item.spentAmount || 0);
        return acc;
      },
      { totalBudgeted: 0, totalSpent: 0 }
    );

    const totalRemaining = roundTo(totals.totalBudgeted - totals.totalSpent);
    const utilizationPct = totals.totalBudgeted > 0 ? roundTo((totals.totalSpent / totals.totalBudgeted) * 100) : 0;

    const statusCounts = items.reduce(
      (acc, item) => {
        if (item.status === 'overspent') acc.overspent += 1;
        else if (item.status === 'at-risk') acc.atRisk += 1;
        else acc.onTrack += 1;
        return acc;
      },
      { onTrack: 0, atRisk: 0, overspent: 0 }
    );

    return {
      window: {
        from: txFrom || null,
        to: txTo || null,
      },
      totals: {
        totalBudgeted: roundTo(totals.totalBudgeted),
        totalSpent: roundTo(totals.totalSpent),
        totalRemaining,
        utilizationPct,
      },
      statusCounts,
      items,
    };
  });
};

module.exports = {
  getTotals,
  getCategoryTotals,
  getTrends,
  getRecentActivity,
  getDashboardSummary,
  getAnalyticsInsights,
  getBudgetPerformance,
};
