const prisma = require('./db');
const { seed } = require('./services/seed');

seed({ reset: true })
  .then((r) => console.log('Seed OK:', r))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
