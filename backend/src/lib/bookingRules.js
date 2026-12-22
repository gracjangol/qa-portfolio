const config = require('../config');

const TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['DONE', 'CANCELLED'],
  CANCELLED: [],
  DONE: [],
};

/** Czy zmiana statusu jest dozwolona (stan końcowy: CANCELLED, DONE). */
function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

function computeEnd(startsAt, durationMin) {
  return new Date(new Date(startsAt).getTime() + durationMin * 60000);
}

/** Dwa przedziały [start, end) nachodzą na siebie. */
function overlaps(a, b) {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

/** Godzina i minuta w strefie biznesowej, niezależnie od TZ serwera. */
function localParts(date, timeZone = config.businessHours.timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t).value;
  return { hour: Number(get('hour')) % 24, minute: Number(get('minute')), weekday: get('weekday') };
}

/**
 * Rezerwacja musi zaczynać się i kończyć w godzinach pracy (pon–pt, 8:00–18:00 czasu polskiego).
 * Zwraca listę błędów (pusta = OK).
 */
function validateBusinessHours(startsAt, endsAt, hours = config.businessHours) {
  const errors = [];
  const s = localParts(startsAt, hours.timeZone);
  const e = localParts(endsAt, hours.timeZone);
  if (s.weekday === 'Sat' || s.weekday === 'Sun') errors.push('Rezerwacje tylko w dni robocze');
  if (s.hour < hours.start) errors.push(`Początek przed ${hours.start}:00`);
  const endMinutes = e.hour * 60 + e.minute;
  const sameDay = s.weekday === e.weekday;
  if (!sameDay || endMinutes > hours.end * 60) errors.push(`Koniec po ${hours.end}:00`);
  return errors;
}

/** Znajduje kolizję z istniejącymi, nieanulowanymi rezerwacjami tego samego pracownika. */
function findConflict(candidate, existing) {
  return (
    existing.find(
      (b) =>
        b.id !== candidate.id &&
        b.staffId === candidate.staffId &&
        b.status !== 'CANCELLED' &&
        overlaps(candidate, b),
    ) || null
  );
}

module.exports = { canTransition, computeEnd, overlaps, validateBusinessHours, findConflict, localParts, TRANSITIONS };
