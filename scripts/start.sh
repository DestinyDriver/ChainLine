#!/bin/sh
# Container entrypoint: apply migrations, load sample data on first run, start the app.
set -e
npx prisma migrate deploy
node scripts/seed-if-empty.mjs
exec npx next start -p 3000
