# Build from monorepo root - set Railway Root Directory to repo root (.)
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/ ./packages/
COPY apps/auth-service/ ./apps/auth-service/

RUN pnpm install --frozen-lockfile
ENV AUTH_DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN pnpm --filter auth-service exec prisma generate
RUN pnpm --filter auth-service run build
RUN cp -r apps/auth-service/src/generated apps/auth-service/dist/

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/auth-service ./apps/auth-service

ENV NODE_ENV=production
WORKDIR /app/apps/auth-service
EXPOSE 4001
CMD ["sh", "-c", "if /app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma; then echo '[migrate] success'; else EC=$?; echo \"[migrate] WARNING: prisma migrate deploy exited with code $EC\"; sleep 2; /app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma || echo \"[migrate] retry also failed (code $?), starting anyway\"; fi; exec node dist/index.js"]
