const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const openapi = require('./openapi');
const { errorHandler, notFoundHandler } = require('./middleware/error');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  if (config.env !== 'test') app.use(morgan('tiny'));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', env: config.env, version: '1.0.0' }));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  app.get('/api/openapi.json', (_req, res) => res.json(openapi));

  // limit prób logowania i resetu hasła (na środowisku test podnoszony zmienną LOGIN_RATE_LIMIT)
  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: config.loginRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Za dużo prób, spróbuj za minutę' },
  });
  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/forgot-password', authLimiter);

  if (config.enableTestEndpoints) app.use('/api/test', require('./routes/testing'));

  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/customers', require('./routes/customers'));
  app.use('/api/services', require('./routes/services'));
  app.use('/api/bookings', require('./routes/bookings'));
  app.use('/api', require('./routes/attachments'));
  app.use('/api', require('./routes/admin'));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
