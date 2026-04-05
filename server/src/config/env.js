const dotenv = require('dotenv');
const Joi = require('joi');

dotenv.config();

const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().default(5000),

  MONGODB_URI: Joi.string().uri().required(),

  CORS_ORIGIN: Joi.string().when('NODE_ENV', {
    is: 'production',
    then: Joi.required(),
    otherwise: Joi.string().default('http://localhost:5173'),
  }),

  JWT_SECRET: Joi.string()
    .min(32)
    .when('NODE_ENV', {
      is: 'production',
      then: Joi.required(),
      otherwise: Joi.string().default('dev_only_change_me_dev_only_change_me_dev_only_change_me'),
    }),
  JWT_EXPIRES_IN: Joi.string().default('7d'),
}).unknown(true);

const { value: env, error } = schema.validate(process.env, { abortEarly: false });
if (error) {
  console.error('Invalid environment configuration:', error.message);
  process.exit(1);
}

module.exports = { env };
