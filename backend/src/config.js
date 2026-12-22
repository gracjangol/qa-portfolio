require('dotenv').config();

const bool = (v, d = false) => (v === undefined ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES || 2 * 1024 * 1024),
  allowedMime: ['image/jpeg', 'image/png', 'application/pdf'],
  enableTestEndpoints: bool(process.env.ENABLE_TEST_ENDPOINTS, false),
  resetToken: process.env.RESET_TOKEN || '',
  seedPassword: process.env.SEED_PASSWORD || 'Test1234!',
  enableCron: bool(process.env.ENABLE_CRON, false),
  loginRateLimit: Number(process.env.LOGIN_RATE_LIMIT || 20),
  businessHours: { start: 8, end: 18, timeZone: 'Europe/Warsaw' },
};

module.exports = config;
