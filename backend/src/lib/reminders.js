const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Które rezerwacje wymagają przypomnienia: PENDING/CONFIRMED, start w ciągu
 * najbliższych `windowMs` (domyślnie 24 h), przypomnienie jeszcze niewysłane.
 */
function selectForReminder(bookings, now = new Date(), windowMs = DAY_MS) {
  const t = now.getTime();
  return bookings.filter(
    (b) =>
      ['PENDING', 'CONFIRMED'].includes(b.status) &&
      !b.reminderSentAt &&
      b.startsAt.getTime() > t &&
      b.startsAt.getTime() <= t + windowMs,
  );
}

function buildReminderMail(booking, customer, service) {
  const when = booking.startsAt.toLocaleString('pl-PL', { timeZone: 'Europe/Warsaw' });
  return {
    to: customer.email,
    subject: `Przypomnienie o wizycie: ${service.name}`,
    body: `Dzień dobry ${customer.firstName},\n\nprzypominamy o wizycie "${service.name}" w terminie ${when}.\n\nReservaDesk`,
  };
}

module.exports = { selectForReminder, buildReminderMail, DAY_MS };
