const { asyncHandler } = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { budgetService } = require('../services');

const createBudget = asyncHandler(async (req, res) => {
  const budget = await budgetService.createBudget(req.auth.userId, req.body);
  sendSuccess(res, 'Budget created', { budget }, 201);
});

const listBudgets = asyncHandler(async (req, res) => {
  const result = await budgetService.listBudgets(req.query);
  if (result.total === 0) {
    return sendSuccess(res, 'No budgets found', { ...result, items: [] });
  }

  sendSuccess(res, 'Budgets fetched', result);
});

const getBudget = asyncHandler(async (req, res) => {
  const budget = await budgetService.getBudgetById(req.params.id);
  sendSuccess(res, 'Budget fetched', { budget });
});

const updateBudget = asyncHandler(async (req, res) => {
  const budget = await budgetService.updateBudget(req.params.id, req.body);
  sendSuccess(res, 'Budget updated', { budget });
});

const deleteBudget = asyncHandler(async (req, res) => {
  const budget = await budgetService.softDeleteBudget(req.params.id);
  sendSuccess(res, 'Budget deleted', { budget });
});

module.exports = {
  createBudget,
  listBudgets,
  getBudget,
  updateBudget,
  deleteBudget,
};
