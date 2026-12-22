const prisma = require('../db');
const { sendMail } = require('./mailer');
const { selectForReminder, buildReminderMail } = require('../lib/reminders');

/** Wysyła (do skrzynki wychodzącej) przypomnienia o wizytach z najbliższych 24 h. */
async function runReminders(now = new Date()) {
  const upcoming = await prisma.booking.findMany({
    where: {
      status: { in: ['PENDING', 'CONFIRMED'] },
      reminderSentAt: null,
      startsAt: { gt: now, lte: new Date(now.getTime() + 24 * 3600 * 1000) },
    },
    include: { customer: true, service: true },
  });
  const due = selectForReminder(upcoming, now);
  for (const b of due) {
    await sendMail(buildReminderMail(b, b.customer, b.service));
    await prisma.booking.update({ where: { id: b.id }, data: { reminderSentAt: now } });
  }
  return { sent: due.length, bookingIds: due.map((b) => b.id) };
}

module.exports = { runReminders };
