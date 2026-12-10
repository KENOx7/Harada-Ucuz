#!/bin/sh
set -e

# 1) Migration-lar
npx prisma migrate deploy

# 2) ADMIN_EMAIL verilibsə ilk ADMIN yaradılır (Render-in pulsuz planında shell yoxdur).
#    Seed təkrar işləyəndə heç nə dəyişmir; xəta olsa server yenə qalxır.
if [ -n "$ADMIN_EMAIL" ]; then
  node dist/prisma/seed.js || echo "XƏBƏRDARLIQ: ADMIN yaradılmadı"
fi

# 3) Server
exec node dist/src/server.js
