const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const prisma = require('../db');
const config = require('../config');

// Dane w pełni zmyślone i deterministyczne: ten sam seed daje ten sam stan bazy.
const FIRST = ['Anna', 'Piotr', 'Maria', 'Jan', 'Katarzyna', 'Tomasz', 'Ewa', 'Marek', 'Joanna', 'Paweł', 'Agnieszka', 'Michał', 'Magdalena', 'Krzysztof', 'Barbara'];
const LAST = ['Nowak', 'Kowalski', 'Wiśniewska', 'Wójcik', 'Kamińska', 'Lewandowski', 'Zielińska', 'Szymański', 'Woźniak', 'Dąbrowska', 'Kozłowski', 'Jankowska'];
const SERVICES = [
  { name: 'Konsultacja wstępna', durationMin: 30, priceCents: 15000 },
  { name: 'Konsultacja rozszerzona', durationMin: 60, priceCents: 28000 },
  { name: 'Przegląd roczny', durationMin: 60, priceCents: 35000 },
  { name: 'Wizyta kontrolna', durationMin: 30, priceCents: 12000 },
  { name: 'Szkolenie podstawowe', durationMin: 45, priceCents: 22000 },
  { name: 'Wsparcie zdalne', durationMin: 30, priceCents: 9000 },
];

const ASCII = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();

async function clearAll() {
  await prisma.attachment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.outboxEmail.deleteMany();
  await prisma.user.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.service.deleteMany();
  const dir = path.resolve(config.uploadDir);
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { force: true, recursive: true });
  }
}

/** Czwartek-piątek-poniedziałek itd.: zwraca n-ty dzień roboczy od `base` (może być ujemne). */
function businessDay(base, offset) {
  const d = new Date(base);
  const step = offset < 0 ? -1 : 1;
  let left = Math.abs(offset);
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + step);
    if (![0, 6].includes(d.getUTCDay())) left -= 1;
  }
  return d;
}

async function seed({ reset = true } = {}) {
  if (reset) await clearAll();
  const passwordHash = await bcrypt.hash(config.seedPassword, 8);

  const admin = await prisma.user.create({ data: { email: 'admin@reservadesk.test', name: 'Adam Administrator', passwordHash, role: 'ADMIN' } });
  const staff1 = await prisma.user.create({ data: { email: 'staff1@reservadesk.test', name: 'Sylwia Pracownik', passwordHash, role: 'STAFF' } });
  const staff2 = await prisma.user.create({ data: { email: 'staff2@reservadesk.test', name: 'Stefan Pracownik', passwordHash, role: 'STAFF' } });
  const staff = [staff1, staff2];

  const services = [];
  for (const s of SERVICES) services.push(await prisma.service.create({ data: s }));

  const customers = [];
  for (let i = 0; i < 40; i += 1) {
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7) % LAST.length];
    customers.push(
      await prisma.customer.create({
        data: {
          firstName: first,
          lastName: last,
          email: `${ASCII(first)}.${ASCII(last)}${i + 1}@example.test`,
          phone: `+48 500 ${String(100 + i).padStart(3, '0')} ${String(200 + i * 3).padStart(3, '0')}`,
          status: i % 10 === 0 ? 'VIP' : i % 7 === 0 ? 'INACTIVE' : 'ACTIVE',
          notes: i % 5 === 0 ? 'Preferuje kontakt mailowy.' : null,
        },
      }),
    );
  }

  // Dwóch klientów z kontem w aplikacji (rola CLIENT)
  await prisma.user.create({ data: { email: 'client1@reservadesk.test', name: `${customers[0].firstName} ${customers[0].lastName}`, passwordHash, role: 'CLIENT', customerId: customers[0].id } });
  await prisma.user.create({ data: { email: 'client2@reservadesk.test', name: `${customers[1].firstName} ${customers[1].lastName}`, passwordHash, role: 'CLIENT', customerId: customers[1].id } });

  // 60 rezerwacji: dni robocze od -20 do +20 od dziś, pełne godziny 9-16 czasu UTC, bez kolizji
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const used = new Set();
  for (let i = 0; i < 60; i += 1) {
    const st = staff[i % 2];
    let dayOffset = ((i * 3) % 41) - 20;
    let hour = 9 + (i % 8);
    let key = `${st.id}-${dayOffset}-${hour}`;
    while (used.has(key)) {
      hour = hour >= 16 ? 9 : hour + 1;
      if (hour === 9) dayOffset += 1;
      key = `${st.id}-${dayOffset}-${hour}`;
    }
    used.add(key);
    const service = services[i % services.length];
    const start = businessDay(today, dayOffset);
    start.setUTCHours(hour, 0, 0, 0);
    const end = new Date(start.getTime() + service.durationMin * 60000);
    const past = start < new Date();
    const status = past ? (i % 7 === 0 ? 'CANCELLED' : 'DONE') : i % 3 === 0 ? 'PENDING' : 'CONFIRMED';
    await prisma.booking.create({
      data: {
        customerId: customers[i % customers.length].id,
        serviceId: service.id,
        staffId: st.id,
        startsAt: start,
        endsAt: end,
        status,
        notes: i % 4 === 0 ? 'Zgłoszone telefonicznie.' : null,
      },
    });
  }

  return { admin: admin.email, customers: customers.length, services: services.length, bookings: 60 };
}

async function seedIfEmpty() {
  if ((await prisma.user.count()) === 0) return seed({ reset: false });
  return null;
}

module.exports = { seed, seedIfEmpty, businessDay };
