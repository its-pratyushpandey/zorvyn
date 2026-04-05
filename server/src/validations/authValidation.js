const Joi = require('joi');
const { Roles } = require('../utils/constants');

const roleSessionBody = Joi.object({
  role: Joi.string()
    .valid(...Object.values(Roles))
    .required(),
});

module.exports = {
  roleSessionBody,
};
