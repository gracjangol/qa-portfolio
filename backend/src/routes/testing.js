const express = require('express');
const prisma = require('../db');
const config = require('../config');
const { forbidden } = require('../lib/errors');
const { safeEqual } = require('../lib/tokens');
const { seed } = require('../services/seed');
const { runReminders } = require('../services/reminders');

/**
 * Endpointy pomocnicze tylko dla środowiska TEST (ENABLE_TEST_ENDPOINTS=true).
 * Każde wywołanie wymaga nagłówka x-reset-token zgodnego z RESET_TOKEN.
 */
const router = express.Router();

router.use((req, _res, next) => {
  if (!config.resetToken || !safeEqual(req.headers['x-reset-token'] || '', config.resetToken)) return next(forbidden('Zły token testowy'));
  return next();
});

router.post('/reset', async (_req, res, next) => {
  try {
    res.json({ ok: true, ...(await seed({ reset: true })) });
  } catch (err) {
    next(err);
  }
});

router.get('/outbox', async (req, res, next) => {
  try {
    const where = req.query.to ? { to: String(req.query.to).toLowerCase() } : {};
    res.json(await prisma.outboxEmail.findMany({ where, orderBy: { id: 'desc' }, take: 50 }));
  } catch (err) {
    next(err);
  }
});

// Uruchomienie przypomnień z dowolnym "teraz" (do testów zadań cyklicznych)
router.post('/reminders/run', async (req, res, next) => {
  try {
    const now = req.body?.now ? new Date(req.body.now) : new Date();
    res.json(await runReminders(now));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
