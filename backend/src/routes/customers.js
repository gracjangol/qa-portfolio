const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { notFound, conflict } = require('../lib/errors');
const { parsePagination, parseSort, pageResult } = require('../lib/pagination');

const router = express.Router();
router.use(authenticate);

const phone = z.string().regex(/^\+?[0-9 ]{7,15}$/, 'Niepoprawny numer telefonu');
const baseSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email(),
  phone: phone.optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'VIP']).default('ACTIVE'),
  notes: z.string().max(1000).optional().nullable(),
});
const updateSchema = baseSchema.partial();

const SORTABLE = ['id', 'lastName', 'firstName', 'email', 'status', 'createdAt'];

router.get('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const pg = parsePagination(req.query);
    const where = {};
    if (req.query.status && ['ACTIVE', 'INACTIVE', 'VIP'].includes(req.query.status)) where.status = req.query.status;
    if (req.query.q) {
      const q = String(req.query.q).trim();
      where.OR = [{ firstName: { contains: q } }, { lastName: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }];
    }
    const [items, total] = await Promise.all([
      prisma.customer.findMany({ where, orderBy: parseSort(req.query, SORTABLE, { lastName: 'asc' }), skip: pg.skip, take: pg.take }),
      prisma.customer.count({ where }),
    ]);
    res.json(pageResult(items, total, pg));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const c = await prisma.customer.findUnique({ where: { id: Number(req.params.id) }, include: { attachments: true } });
    if (!c) throw notFound('Klient nie istnieje');
    res.json(c);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = baseSchema.parse(req.body);
    res.status(201).json(await prisma.customer.create({ data }));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = updateSchema.parse(req.body);
    if (!(await prisma.customer.findUnique({ where: { id } }))) throw notFound('Klient nie istnieje');
    res.json(await prisma.customer.update({ where: { id }, data }));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!(await prisma.customer.findUnique({ where: { id } }))) throw notFound('Klient nie istnieje');
    if ((await prisma.booking.count({ where: { customerId: id } })) > 0) {
      throw conflict('Klient ma rezerwacje, nie można go usunąć. Ustaw status INACTIVE.');
    }
    await prisma.customer.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
