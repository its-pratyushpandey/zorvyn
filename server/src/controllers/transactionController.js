const { asyncHandler } = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { transactionService } = require('../services');

const createTransaction = asyncHandler(async (req, res) => {
  const tx = await transactionService.createTransaction(req.auth.userId, req.body);
  sendSuccess(res, 'Transaction created', { transaction: tx }, 201);
});

const listTransactions = asyncHandler(async (req, res) => {
  const result = await transactionService.listTransactions({
    ...req.query,
  });
  if (result.total === 0) {
    return sendSuccess(res, 'No transactions found', { ...result, items: [] });
  }

  sendSuccess(res, 'Transactions fetched', result);
});

const getTransaction = asyncHandler(async (req, res) => {
  const tx = await transactionService.getTransactionById(req.params.id);
  sendSuccess(res, 'Transaction fetched', { transaction: tx });
});

const updateTransaction = asyncHandler(async (req, res) => {
  const updated = await transactionService.updateTransaction(req.params.id, req.body);
  sendSuccess(res, 'Transaction updated', { transaction: updated });
});

const deleteTransaction = asyncHandler(async (req, res) => {
  const deleted = await transactionService.softDeleteTransaction(req.params.id);
  sendSuccess(res, 'Transaction deleted', { transaction: deleted });
});

module.exports = {
  createTransaction,
  listTransactions,
  getTransaction,
  updateTransaction,
  deleteTransaction,
};
