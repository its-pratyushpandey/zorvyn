const Joi = require('joi');
const { TransactionType } = require('../utils/constants');
const { objectId, paginationQuery } = require('./commonValidation');

const transactionIdParams = Joi.object({
  id: objectId.required(),
});

const createTransactionBody = Joi.object({
  amount: Joi.number().min(0).required(),
  type: Joi.string().valid(...Object.values(TransactionType)).required(),
  category: Joi.string().trim().min(1).max(50).required(),
  date: Joi.date().required(),
  description: Joi.string().trim().max(300).allow('').optional(),
});

const updateTransactionBody = Joi.object({
  amount: Joi.number().min(0).optional(),
  type: Joi.string().valid(...Object.values(TransactionType)).optional(),
  category: Joi.string().trim().min(1).max(50).optional(),
  date: Joi.date().optional(),
  description: Joi.string().trim().max(300).allow('').optional(),
}).min(1);

const listTransactionsQuery = paginationQuery
  .keys({
    type: Joi.string().valid(...Object.values(TransactionType)).optional(),
    category: Joi.string().trim().min(1).max(50).optional(),
    from: Joi.date().optional(),
    to: Joi.date().optional(),
    search: Joi.string().trim().min(1).max(80).optional(),
  })
  .custom((value, helpers) => {
    if (value.from && value.to && value.from > value.to) {
      return helpers.error('date.range.invalid');
    }
    return value;
  })
  .messages({
    'date.range.invalid': '"from" must be less than or equal to "to"',
  });

module.exports = {
  transactionIdParams,
  createTransactionBody,
  updateTransactionBody,
  listTransactionsQuery,
};
