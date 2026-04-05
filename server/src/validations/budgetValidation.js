const Joi = require('joi');
const { objectId, paginationQuery } = require('./commonValidation');

const budgetIdParams = Joi.object({
  id: objectId.required(),
});

const createBudgetBody = Joi.object({
  category: Joi.string().trim().min(1).max(50).required(),
  month: Joi.date().required(),
  limitAmount: Joi.number().positive().required(),
  notes: Joi.string().trim().max(300).allow('').optional(),
});

const updateBudgetBody = Joi.object({
  category: Joi.string().trim().min(1).max(50).optional(),
  month: Joi.date().optional(),
  limitAmount: Joi.number().positive().optional(),
  notes: Joi.string().trim().max(300).allow('').optional(),
}).min(1);

const listBudgetsQuery = paginationQuery
  .keys({
    category: Joi.string().trim().min(1).max(50).optional(),
    month: Joi.date().optional(),
    from: Joi.date().optional(),
    to: Joi.date().optional(),
    includeDeleted: Joi.boolean().optional(),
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
  budgetIdParams,
  createBudgetBody,
  updateBudgetBody,
  listBudgetsQuery,
};
