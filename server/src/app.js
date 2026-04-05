const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');
const compression = require('compression');
const swaggerUi = require('swagger-ui-express');

const { env } = require('./config/env');
const { v1Routes } = require('./routes/v1');
const { errorHandler } = require('./middlewares/errorHandler');
const { swaggerSpec } = require('./docs/swagger');

const app = express();

app.set('trust proxy', 1);

app.use(helmet());
app.use(compression());

app.use(
  cors({
    origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
    credentials: true,
  })
);

app.use(express.json({ limit: '100kb' }));

app.use(mongoSanitize());
app.use(xss());
app.use(hpp());

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

if (env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.get('/health', (_req, res) => res.json({ success: true, message: 'OK', data: { status: 'up' } }));

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use('/api/v1', v1Routes);

app.use(errorHandler);

module.exports = { app };
