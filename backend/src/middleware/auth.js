const prisma = require('../db');
const { unauthorized, forbidden } = require('../lib/errors');
const { verifyAccessToken } = require('../lib/tokens');

/** Wymaga ważnego JWT i aktywnego konta. Ustawia req.user. */
async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw unauthorized('Token nieważny lub wygasły');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.active) throw unauthorized('Konto nieaktywne');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user?.role) ? next() : next(forbidden());

module.exports = { authenticate, requireRole };
