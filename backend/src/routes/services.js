const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { notFound, conflict } = require('../lib/errors');

const router = express.Router();
router.use(authenticate);

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  durationMin: z.number().int().min(15).max(240),
  priceCents: z.number().int().min(0).max(10_000_00),
  active: z.boolean().default(true),
});

router.get('/', async (req, res, next) => {
  try {
    const where = req.query.active === 'true' ? { active: true } : {};
    res.json(await prisma.service.findMany({ where, orderBy: { name: 'asc' } }));
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    res.status(201).json(await prisma.service.create({ data: schema.parse(req.body) }));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = schema.partial().parse(req.body);
    if (!(await prisma.service.findUnique({ where: { id } }))) throw notFound('Usługa nie istnieje');
    res.json(await prisma.service.update({ where: { id }, data }));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!(await prisma.service.findUnique({ where: { id } }))) throw notFound('Usługa nie istnieje');
    if ((await prisma.booking.count({ where: { serviceId: id } })) > 0) throw conflict('Usługa ma rezerwacje, wyłącz ją zamiast usuwać');
    await prisma.service.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
