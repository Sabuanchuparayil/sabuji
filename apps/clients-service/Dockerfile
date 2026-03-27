# Build from monorepo root - Railway uses repo root as Docker context
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/ ./packages/
COPY apps/clients-service/ ./apps/clients-service/

RUN pnpm install --frozen-lockfile
ENV CLIENTS_DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN pnpm --filter clients-service exec prisma generate
RUN pnpm --filter clients-service run build
RUN cp -r apps/clients-service/src/generated apps/clients-service/dist/

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/clients-service ./apps/clients-service

ENV NODE_ENV=production
WORKDIR /app/apps/clients-service
EXPOSE 4003
CMD ["sh", "-c", "if /app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma; then echo '[migrate] success'; else EC=$?; echo \"[migrate] WARNING: prisma migrate deploy exited with code $EC\"; sleep 2; /app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma || echo \"[migrate] retry also failed (code $?), starting anyway\"; fi; exec node dist/index.js"]
