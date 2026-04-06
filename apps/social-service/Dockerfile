# Build from monorepo root - Railway uses repo root as Docker context
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/ ./packages/
COPY apps/social-service/ ./apps/social-service/

RUN pnpm install --frozen-lockfile
ENV SOCIAL_DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN pnpm --filter social-service exec prisma generate
RUN pnpm --filter social-service run build
RUN cp -r apps/social-service/src/generated apps/social-service/dist/

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/social-service ./apps/social-service

ENV NODE_ENV=production
WORKDIR /app/apps/social-service
EXPOSE 4004
CMD ["sh", "-c", "set -e; echo '[migrate] prisma migrate deploy (social)'; /app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma || { echo '[migrate] retry after 2s...'; sleep 2; /app/node_modules/.bin/prisma migrate deploy --schema=prisma/schema.prisma; }; exec node dist/index.js"]
