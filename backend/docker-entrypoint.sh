#!/bin/sh
set -e
# Schemat z prisma/schema.prisma trafia do bazy przy starcie (to piaskownica, bez ręcznych migracji).
# Seed uruchamia się sam tylko wtedy, gdy baza jest pusta (patrz src/server.js).
npx prisma db push --skip-generate
exec node src/server.js
