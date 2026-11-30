#!/bin/sh
set -e

# Point Prisma at the persistent volume DB
export DATABASE_URL="file:/app/data/civitas.db"

echo "[civitas] Initializing database..."

# Push schema (creates the SQLite file if missing)
npx prisma db push --skip-generate 2>&1 || true

# Seed with demo data only if DB is empty
node -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.report.count().then(c => {
  if (c === 0) {
    console.log('[civitas] Empty DB â€” seeding demo data...');
    require('child_process').execSync('node node_modules/tsx/dist/esm/cli.mjs prisma/seed.ts', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: 'file:/app/data/civitas.db' } });
  } else {
    console.log('[civitas] DB has ' + c + ' reports, skipping seed.');
  }
  return p.\$disconnect();
}).catch(e => {
  console.log('[civitas] Seed skipped:', e.message || e);
  return p.\$disconnect();
});
" 2>&1 || true

echo "[civitas] Starting Civitas Lens on port ${PORT:-3000}..."
exec node server.js
