const Joi = require('joi');

const insightsQuery = Joi.object({
  from: Joi.date().optional(),
  to: Joi.date().optional(),
  granularity: Joi.string().valid('week', 'month').default('month'),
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

const budgetPerformanceQuery = Joi.object({
  month: Joi.date().optional(),
  from: Joi.date().optional(),
  to: Joi.date().optional(),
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
  insightsQuery,
  budgetPerformanceQuery,
};
