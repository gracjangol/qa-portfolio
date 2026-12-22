const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { notFound, badRequest, conflict } = require('../lib/errors');
const { validatePasswordStrength } = require('../lib/tokens');
const { runReminders } = require('../services/reminders');

const router = express.Router();
router.use(['/staff', '/dashboard', '/admin'], authenticate);

// Lista pracowników: potrzebna formularzowi rezerwacji (też dla klienta)
router.get('/staff', async (_req, res, next) => {
  try {
    res.json(await prisma.user.findMany({ where: { role: { in: ['ADMIN', 'STAFF'] }, active: true }, select: { id: true, name: true, role: true }, orderBy: { name: 'asc' } }));
  } catch (err) {
    next(err);
  }
});

router.get('/dashboard', requireRole('ADMIN', 'STAFF'), async (_req, res, next) => {
  try {
    const now = new Date();
    const [customers, upcoming, pending, done] = await Promise.all([
      prisma.customer.count(),
      prisma.booking.count({ where: { startsAt: { gt: now }, status: { in: ['PENDING', 'CONFIRMED'] } } }),
      prisma.booking.count({ where: { status: 'PENDING' } }),
      prisma.booking.count({ where: { status: 'DONE' } }),
    ]);
    res.json({ customers, upcoming, pending, done });
  } catch (err) {
    next(err);
  }
});

const userSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  name: z.string().trim().min(2).max(80),
  password: z.string(),
  role: z.enum(['ADMIN', 'STAFF', 'CLIENT']),
  customerId: z.number().int().positive().optional(),
});

router.get('/admin/users', requireRole('ADMIN'), async (_req, res, next) => {
  try {
    res.json(await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, active: true, customerId: true }, orderBy: { id: 'asc' } }));
  } catch (err) {
    next(err);
  }
});

router.post('/admin/users', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const input = userSchema.parse(req.body);
    const errors = validatePasswordStrength(input.password);
    if (errors.length) throw badRequest('Hasło zbyt słabe', errors);
    if (input.role === 'CLIENT' && !input.customerId) throw badRequest('Konto CLIENT wymaga customerId');
    const user = await prisma.user.create({
      data: { email: input.email, name: input.name, role: input.role, customerId: input.customerId ?? null, passwordHash: await bcrypt.hash(input.password, 8) },
      select: { id: true, email: true, name: true, role: true, active: true, customerId: true },
    });
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
});

router.patch('/admin/users/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    if (!(await prisma.user.findUnique({ where: { id } }))) throw notFound('Użytkownik nie istnieje');
    if (id === req.user.id && !active) throw conflict('Nie możesz dezaktywować własnego konta');
    res.json(await prisma.user.update({ where: { id }, data: { active }, select: { id: true, email: true, active: true } }));
  } catch (err) {
    next(err);
  }
});

router.post('/admin/reminders/run', requireRole('ADMIN'), async (_req, res, next) => {
  try {
    res.json(await runReminders());
  } catch (err) {
    next(err);
  }
});

module.exports = router;
