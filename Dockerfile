FROM node:22-slim AS base
WORKDIR /app
# Prisma migration mühərriki openssl tələb edir.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY prisma.config.ts tsconfig.json tsconfig.build.json ./
COPY prisma ./prisma
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM base
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json prisma.config.ts ./
COPY prisma ./prisma
USER node
EXPOSE 3000
# Əvvəl migration-lar tətbiq olunur, sonra server qalxır.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/server.js"]
