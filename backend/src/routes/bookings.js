const express = require('express');
const PDFDocument = require('pdfkit');
const { z } = require('zod');
const prisma = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { notFound, forbidden, conflict, badRequest } = require('../lib/errors');
const { parsePagination, parseSort, pageResult } = require('../lib/pagination');
const { toCsv } = require('../lib/csv');
const { canTransition, computeEnd, validateBusinessHours, findConflict } = require('../lib/bookingRules');

const router = express.Router();
router.use(authenticate);

const STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'DONE'];
const SORTABLE = ['id', 'startsAt', 'status', 'createdAt'];
const include = { customer: true, service: true, staff: { select: { id: true, name: true, email: true } } };

const createSchema = z.object({
  customerId: z.number().int().positive().optional(),
  serviceId: z.number().int().positive(),
  staffId: z.number().int().positive(),
  startsAt: z.string().datetime(),
  notes: z.string().max(1000).optional().nullable(),
});
const updateSchema = z.object({
  serviceId: z.number().int().positive().optional(),
  staffId: z.number().int().positive().optional(),
  startsAt: z.string().datetime().optional(),
  status: z.enum(STATUSES).optional(),
  notes: z.string().max(1000).optional().nullable(),
});

function buildWhere(req) {
  const where = {};
  if (req.user.role === 'CLIENT') where.customerId = req.user.customerId ?? -1;
  else if (req.query.customerId) where.customerId = Number(req.query.customerId);
  if (req.query.status && STATUSES.includes(req.query.status)) where.status = req.query.status;
  if (req.query.staffId) where.staffId = Number(req.query.staffId);
  if (req.query.from || req.query.to) {
    where.startsAt = {};
    if (req.query.from) where.startsAt.gte = new Date(req.query.from);
    if (req.query.to) where.startsAt.lte = new Date(req.query.to);
  }
  return where;
}

async function loadBookingFor(req, id) {
  const booking = await prisma.booking.findUnique({ where: { id }, include });
  if (!booking) throw notFound('Rezerwacja nie istnieje');
  if (req.user.role === 'CLIENT' && booking.customerId !== req.user.customerId) throw forbidden();
  return booking;
}

async function assertSlotFree(candidate) {
  const nearby = await prisma.booking.findMany({
    where: { staffId: candidate.staffId, status: { not: 'CANCELLED' }, startsAt: { lt: candidate.endsAt }, endsAt: { gt: candidate.startsAt } },
  });
  const hit = findConflict(candidate, nearby);
  if (hit) throw conflict('Pracownik jest zajęty w tym terminie', { conflictingBookingId: hit.id });
}

router.get('/', async (req, res, next) => {
  try {
    const pg = parsePagination(req.query);
    const where = buildWhere(req);
    const [items, total] = await Promise.all([
      prisma.booking.findMany({ where, include, orderBy: parseSort(req.query, SORTABLE, { startsAt: 'desc' }), skip: pg.skip, take: pg.take }),
      prisma.booking.count({ where }),
    ]);
    res.json(pageResult(items, total, pg));
  } catch (err) {
    next(err);
  }
});

router.get('/export.csv', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const rows = await prisma.booking.findMany({ where: buildWhere(req), include, orderBy: { startsAt: 'asc' }, take: 5000 });
    const csv = toCsv(rows, [
      { key: 'id', header: 'ID' },
      { header: 'Klient', get: (b) => `${b.customer.firstName} ${b.customer.lastName}` },
      { header: 'Usługa', get: (b) => b.service.name },
      { header: 'Pracownik', get: (b) => b.staff.name },
      { key: 'startsAt', header: 'Początek' },
      { key: 'endsAt', header: 'Koniec' },
      { key: 'status', header: 'Status' },
      { header: 'Cena PLN', get: (b) => (b.service.priceCents / 100).toFixed(2) },
    ]);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rezerwacje.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const b = await loadBookingFor(req, Number(req.params.id));
    const attachments = await prisma.attachment.findMany({ where: { bookingId: b.id }, orderBy: { id: 'asc' } });
    res.json({ ...b, attachments });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/protocol.pdf', async (req, res, next) => {
  try {
    const b = await loadBookingFor(req, Number(req.params.id));
    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="protokol-${b.id}.pdf"`);
    doc.pipe(res);
    doc.fontSize(18).text(`Protokol wizyty #${b.id}`, { align: 'center' }).moveDown();
    doc.fontSize(12);
    doc.text(`Klient: ${b.customer.firstName} ${b.customer.lastName} (${b.customer.email})`);
    doc.text(`Usluga: ${b.service.name}`);
    doc.text(`Pracownik: ${b.staff.name}`);
    doc.text(`Termin: ${b.startsAt.toISOString()} - ${b.endsAt.toISOString()}`);
    doc.text(`Status: ${b.status}`);
    doc.text(`Cena: ${(b.service.priceCents / 100).toFixed(2)} PLN`);
    if (b.notes) doc.moveDown().text(`Uwagi: ${b.notes}`);
    doc.end();
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const input = createSchema.parse(req.body);
    let customerId = input.customerId;
    if (req.user.role === 'CLIENT') {
      if (!req.user.customerId) throw forbidden('Konto nie jest powiązane z klientem');
      customerId = req.user.customerId; // klient rezerwuje tylko dla siebie
    }
    if (!customerId) throw badRequest('customerId jest wymagane');

    const [customer, service, staff] = await Promise.all([
      prisma.customer.findUnique({ where: { id: customerId } }),
      prisma.service.findUnique({ where: { id: input.serviceId } }),
      prisma.user.findUnique({ where: { id: input.staffId } }),
    ]);
    if (!customer) throw badRequest('Klient nie istnieje');
    if (!service || !service.active) throw badRequest('Usługa nie istnieje lub jest wyłączona');
    if (!staff || staff.role === 'CLIENT' || !staff.active) throw badRequest('Niepoprawny pracownik');

    const startsAt = new Date(input.startsAt);
    if (startsAt <= new Date()) throw badRequest('Termin musi być w przyszłości');
    const endsAt = computeEnd(startsAt, service.durationMin);
    const hoursErrors = validateBusinessHours(startsAt, endsAt);
    if (hoursErrors.length) throw badRequest('Termin poza godzinami pracy', hoursErrors);

    const candidate = { staffId: staff.id, startsAt, endsAt };
    await assertSlotFree(candidate);

    const created = await prisma.booking.create({
      data: { customerId, serviceId: service.id, staffId: staff.id, startsAt, endsAt, notes: input.notes ?? null },
      include,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const current = await loadBookingFor(req, id);
    const input = updateSchema.parse(req.body);

    if (req.user.role === 'CLIENT') {
      // klient może wyłącznie anulować własną rezerwację
      const onlyCancel = Object.keys(input).length === 1 && input.status === 'CANCELLED';
      if (!onlyCancel) throw forbidden('Klient może tylko anulować rezerwację');
    }

    const data = {};
    if (input.status && input.status !== current.status) {
      if (!canTransition(current.status, input.status)) throw conflict(`Niedozwolona zmiana statusu ${current.status} → ${input.status}`);
      data.status = input.status;
    }
    if (input.notes !== undefined) data.notes = input.notes;

    const reschedule = input.startsAt || input.serviceId || input.staffId;
    if (reschedule) {
      if (['CANCELLED', 'DONE'].includes(current.status)) throw conflict('Nie można zmienić terminu zakończonej lub anulowanej rezerwacji');
      const service = input.serviceId ? await prisma.service.findUnique({ where: { id: input.serviceId } }) : current.service;
      if (!service) throw badRequest('Usługa nie istnieje');
      const startsAt = input.startsAt ? new Date(input.startsAt) : current.startsAt;
      if (startsAt <= new Date()) throw badRequest('Termin musi być w przyszłości');
      const endsAt = computeEnd(startsAt, service.durationMin);
      const hoursErrors = validateBusinessHours(startsAt, endsAt);
      if (hoursErrors.length) throw badRequest('Termin poza godzinami pracy', hoursErrors);
      const staffId = input.staffId ?? current.staffId;
      await assertSlotFree({ id, staffId, startsAt, endsAt });
      Object.assign(data, { startsAt, endsAt, staffId, serviceId: service.id, reminderSentAt: null });
    }

    res.json(await prisma.booking.update({ where: { id }, data, include }));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!(await prisma.booking.findUnique({ where: { id } }))) throw notFound('Rezerwacja nie istnieje');
    await prisma.booking.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
