const prisma = require('../db');

/**
 * Aplikacja nigdy nie wysyła prawdziwej poczty. Wiadomość trafia do tabeli
 * OutboxEmail, a testy czytają ją przez GET /api/test/outbox.
 */
async function sendMail({ to, subject, body }) {
  return prisma.outboxEmail.create({ data: { to, subject, body } });
}

module.exports = { sendMail };
