const Joi = require('joi');
const { Roles, UserStatus } = require('../utils/constants');
const { objectId, paginationQuery } = require('./commonValidation');

const createUserBody = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid(...Object.values(Roles)).required(),
});

const listUsersQuery = paginationQuery.keys({
  role: Joi.string().valid(...Object.values(Roles)).optional(),
  status: Joi.string().valid(...Object.values(UserStatus)).optional(),
  search: Joi.string().trim().min(1).max(80).optional(),
});

const userIdParams = Joi.object({
  id: objectId.required(),
});

const setRoleBody = Joi.object({
  role: Joi.string().valid(...Object.values(Roles)).required(),
});

const setStatusBody = Joi.object({
  status: Joi.string().valid(...Object.values(UserStatus)).required(),
});

module.exports = {
  createUserBody,
  listUsersQuery,
  userIdParams,
  setRoleBody,
  setStatusBody,
};
