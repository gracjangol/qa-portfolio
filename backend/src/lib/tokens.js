const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

/** Token resetu hasła: do użytkownika leci surowy, w bazie leży tylko hash SHA-256. */
function createResetToken(ttlMs = 60 * 60 * 1000, now = new Date()) {
  const token = crypto.randomBytes(24).toString('hex');
  return { token, hash: hashToken(token), expiresAt: new Date(now.getTime() + ttlMs) };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Min. 8 znaków, mała i wielka litera, cyfra. */
function validatePasswordStrength(pw) {
  const errors = [];
  if (typeof pw !== 'string' || pw.length < 8) errors.push('Minimum 8 znaków');
  if (!/[a-z]/.test(pw || '')) errors.push('Brak małej litery');
  if (!/[A-Z]/.test(pw || '')) errors.push('Brak wielkiej litery');
  if (!/\d/.test(pw || '')) errors.push('Brak cyfry');
  return errors;
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  createResetToken,
  hashToken,
  safeEqual,
  validatePasswordStrength,
};
