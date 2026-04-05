const { TransactionType } = require('../utils/constants');

const DEMO_PREFIX = '[DEMO]';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const startOfDayUtc = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

const addDays = (d, days) => new Date(d.getTime() + days * 24 * 60 * 60 * 1000);

function buildDemoTransactions({ userId, days = 180, count = 45 }) {
  const incomeCategories = ['Salary', 'Freelance', 'Investments', 'Refund', 'Bonus'];
  const expenseCategories = ['Rent', 'Groceries', 'Utilities', 'Transport', 'Dining', 'Subscriptions', 'Health', 'Shopping'];
  const incomeDescriptions = ['Monthly payout', 'Client invoice', 'Dividend', 'Reimbursement', 'Performance bonus'];
  const expenseDescriptions = ['Monthly bill', 'Card payment', 'Online purchase', 'Local store', 'Auto-debit'];

  const now = startOfDayUtc(new Date());
  const start = addDays(now, -Math.max(7, days));

  const items = [];
  for (let i = 0; i < count; i += 1) {
    const isIncome = Math.random() < 0.35;
    const type = isIncome ? TransactionType.INCOME : TransactionType.EXPENSE;

    const category = isIncome ? pick(incomeCategories) : pick(expenseCategories);

    const date = addDays(start, Math.floor(Math.random() * (days + 1)));

    const amount = isIncome
      ? Math.round((200 + Math.random() * 4800) * 100) / 100
      : Math.round((10 + Math.random() * 900) * 100) / 100;

    const descriptionBase = isIncome ? pick(incomeDescriptions) : pick(expenseDescriptions);

    items.push({
      createdBy: userId,
      amount,
      type,
      category,
      date,
      description: `${DEMO_PREFIX} ${descriptionBase}`,
      isDeleted: false,
    });
  }

  return items;
}

module.exports = {
  DEMO_PREFIX,
  buildDemoTransactions,
};
