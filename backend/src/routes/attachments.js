const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const prisma = require('../db');
const config = require('../config');
const { authenticate, requireRole } = require('../middleware/auth');
const { notFound, forbidden, badRequest } = require('../lib/errors');

const router = express.Router();
router.use(['/bookings/:bookingId/attachments', '/attachments'], authenticate);

fs.mkdirSync(path.resolve(config.uploadDir), { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.resolve(config.uploadDir)),
    // nazwa na dysku jest losowa, oryginalna trafia tylko do bazy (brak path traversal)
    filename: (_req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '')),
  }),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) =>
    config.allowedMime.includes(file.mimetype) ? cb(null, true) : cb(badRequest('Dozwolone typy: JPG, PNG, PDF')),
});

async function canAccessBooking(user, bookingId) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) throw notFound('Rezerwacja nie istnieje');
  if (user.role === 'CLIENT' && booking.customerId !== user.customerId) throw forbidden();
  return booking;
}

// POST /api/bookings/:bookingId/attachments  (pole formularza: file)
router.post('/bookings/:bookingId/attachments', async (req, res, next) => {
  try {
    const bookingId = Number(req.params.bookingId);
    await canAccessBooking(req.user, bookingId);
    upload.single('file')(req, res, async (err) => {
      try {
        if (err) throw err;
        if (!req.file) throw badRequest('Brak pliku (pole "file")');
        const att = await prisma.attachment.create({
          data: {
            bookingId,
            originalName: path.basename(req.file.originalname),
            storedName: req.file.filename,
            mimeType: req.file.mimetype,
            size: req.file.size,
            uploadedById: req.user.id,
          },
        });
        res.status(201).json(att);
      } catch (e) {
        next(e);
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/attachments/:id/download', async (req, res, next) => {
  try {
    const att = await prisma.attachment.findUnique({ where: { id: Number(req.params.id) } });
    if (!att) throw notFound('Załącznik nie istnieje');
    if (att.bookingId) await canAccessBooking(req.user, att.bookingId);
    else if (req.user.role === 'CLIENT') throw forbidden();
    const file = path.resolve(config.uploadDir, att.storedName);
    if (!fs.existsSync(file)) throw notFound('Plik nie istnieje na dysku');
    res.setHeader('Content-Type', att.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(att.originalName)}"`);
    fs.createReadStream(file).pipe(res);
  } catch (err) {
    next(err);
  }
});

router.delete('/attachments/:id', requireRole('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const att = await prisma.attachment.findUnique({ where: { id: Number(req.params.id) } });
    if (!att) throw notFound('Załącznik nie istnieje');
    await prisma.attachment.delete({ where: { id: att.id } });
    fs.rmSync(path.resolve(config.uploadDir, att.storedName), { force: true });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
