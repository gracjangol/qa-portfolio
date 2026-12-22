const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../db');
const config = require('../config');
const { authenticate } = require('../middleware/auth');
const { unauthorized, badRequest } = require('../lib/errors');
const { signAccessToken, createResetToken, hashToken, validatePasswordStrength } = require('../lib/tokens');
const { sendMail } = require('../services/mailer');

const router = express.Router();

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const forgotSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({ token: z.string().min(10), password: z.string() });
const changeSchema = z.object({ currentPassword: z.string(), newPassword: z.string() });

const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, customerId: u.customerId });

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Ten sam komunikat dla złego maila i złego hasła (brak enumeracji kont)
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw unauthorized('Nieprawidłowy e-mail lub hasło');
    }
    res.json({ token: signAccessToken(user), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => res.json(publicUser(req.user)));

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = forgotSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user && user.active) {
      const { token, hash, expiresAt } = createResetToken();
      await prisma.user.update({ where: { id: user.id }, data: { resetTokenHash: hash, resetTokenExp: expiresAt } });
      await sendMail({
        to: user.email,
        subject: 'Reset hasła ReservaDesk',
        body: `Aby ustawić nowe hasło, wejdź na: ${config.appUrl}/reset-password?token=${token}\nLink działa 1 godzinę.`,
      });
    }
    // Zawsze 200, niezależnie od tego, czy konto istnieje
    res.json({ message: 'Jeśli konto istnieje, wysłaliśmy instrukcję resetu hasła' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = resetSchema.parse(req.body);
    const errors = validatePasswordStrength(password);
    if (errors.length) throw badRequest('Hasło zbyt słabe', errors);
    const user = await prisma.user.findFirst({ where: { resetTokenHash: hashToken(token), resetTokenExp: { gt: new Date() } } });
    if (!user) throw badRequest('Token nieprawidłowy lub wygasły');
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(password, 8), resetTokenHash: null, resetTokenExp: null },
    });
    res.json({ message: 'Hasło zmienione' });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changeSchema.parse(req.body);
    if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) throw badRequest('Obecne hasło jest nieprawidłowe');
    const errors = validatePasswordStrength(newPassword);
    if (errors.length) throw badRequest('Hasło zbyt słabe', errors);
    await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 8) } });
    res.json({ message: 'Hasło zmienione' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
