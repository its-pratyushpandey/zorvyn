const { Budget } = require('../models/Budget');
const { normalizeCategoryKey, toUtcMonthStart } = require('../utils/date');
const { DEMO_PREFIX } = require('./seedHelpers');

const DEFAULT_MONTH_OFFSETS = Object.freeze([-1, 0, 1]);

const DEFAULT_BUDGET_TEMPLATES = Object.freeze([
  { category: 'Rent', limitAmount: 1600 },
  { category: 'Groceries', limitAmount: 500 },
  { category: 'Utilities', limitAmount: 300 },
  { category: 'Transport', limitAmount: 220 },
  { category: 'Dining', limitAmount: 260 },
  { category: 'Subscriptions', limitAmount: 120 },
  { category: 'Health', limitAmount: 180 },
  { category: 'Shopping', limitAmount: 350 },
]);

const addUtcMonths = (monthStart, offset) =>
  new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + offset, 1, 0, 0, 0, 0));

const parseMonthOffsets = (rawValue) => {
  if (!rawValue) return [...DEFAULT_MONTH_OFFSETS];

  const parsed = String(rawValue)
    .split(',')
    .map((v) => Number(v.trim()))
    .filter((v) => Number.isFinite(v))
    .map((v) => Math.trunc(v));

  if (parsed.length === 0) return [...DEFAULT_MONTH_OFFSETS];
  return [...new Set(parsed)].sort((a, b) => a - b);
};

const randomizeLimitAmount = (baseAmount) => {
  const factor = 0.9 + Math.random() * 0.2;
  return Math.round(baseAmount * factor * 100) / 100;
};

const buildDemoBudgetDocs = ({ ownerUserId, monthOffsets }) => {
  const nowMonthStart = toUtcMonthStart(new Date());

  const docs = [];
  for (const offset of monthOffsets) {
    const monthStart = addUtcMonths(nowMonthStart, offset);

    for (const template of DEFAULT_BUDGET_TEMPLATES) {
      docs.push({
        createdBy: ownerUserId,
        category: template.category,
        categoryKey: normalizeCategoryKey(template.category),
        monthStart,
        limitAmount: randomizeLimitAmount(template.limitAmount),
        notes: `${DEMO_PREFIX} Auto-seeded budget line`,
        isDeleted: false,
      });
    }
  }

  return docs;
};

const isDemoBudget = (budget) => String(budget?.notes || '').startsWith(DEMO_PREFIX);

const purgeDemoBudgets = async () => {
  const result = await Budget.deleteMany({ notes: { $regex: `^\\${DEMO_PREFIX}` } });
  return result.deletedCount || 0;
};

const seedDemoBudgets = async ({ ownerUserId, purge = false, logger }) => {
  if (!ownerUserId) {
    throw new Error('ownerUserId is required for demo budget seeding');
  }

  if (purge) {
    const deletedCount = await purgeDemoBudgets();
    logger?.info('Purged existing demo budgets', { deleted: deletedCount });
  }

  const monthOffsets = parseMonthOffsets(process.env.DEMO_BUDGET_MONTH_OFFSETS);
  const docs = buildDemoBudgetDocs({ ownerUserId, monthOffsets });

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const doc of docs) {
    const existing = await Budget.findOne({
      categoryKey: doc.categoryKey,
      monthStart: doc.monthStart,
      isDeleted: false,
    })
      .select('_id notes')
      .lean();

    if (!existing) {
      await Budget.create(doc);
      inserted += 1;
      continue;
    }

    if (isDemoBudget(existing)) {
      await Budget.findByIdAndUpdate(existing._id, {
        $set: {
          createdBy: doc.createdBy,
          category: doc.category,
          limitAmount: doc.limitAmount,
          notes: doc.notes,
          isDeleted: false,
          deletedAt: null,
        },
      });
      updated += 1;
      continue;
    }

    skipped += 1;
  }

  const summary = {
    planned: docs.length,
    inserted,
    updated,
    skipped,
    months: monthOffsets,
  };

  logger?.info('Seeded demo budgets', summary);
  return summary;
};

module.exports = {
  seedDemoBudgets,
};
