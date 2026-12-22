const cron = require('node-cron');
const config = require('./config');
const prisma = require('./db');
const { createApp } = require('./app');
const { seedIfEmpty } = require('./services/seed');
const { runReminders } = require('./services/reminders');

async function main() {
  const seeded = await seedIfEmpty();
  if (seeded) console.log('Baza była pusta, wykonano seed:', seeded);

  const app = createApp();
  const server = app.listen(config.port, () => console.log(`ReservaDesk API na :${config.port} (${config.env})`));

  if (config.enableCron) {
    // codziennie o 8:00 czasu polskiego
    cron.schedule('0 8 * * *', () => runReminders().then((r) => console.log('Przypomnienia:', r)).catch(console.error), { timezone: 'Europe/Warsaw' });
  }

  const stop = async () => {
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
