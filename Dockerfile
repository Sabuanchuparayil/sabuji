# Build from monorepo root - Railway uses repo root as Docker context.
# This image is the bff (the root Next.js app); apps/*/Dockerfile cover the backend services.
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml prisma.config.ts ./
COPY packages/ ./packages/

RUN pnpm install --frozen-lockfile

COPY prisma/ ./prisma/
COPY public/ ./public/
COPY src/ ./src/
COPY next.config.js tsconfig.json postcss.config.js tailwind.config.ts ./

ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"
RUN pnpm exec prisma generate

# next build runs src/instrumentation.ts, which calls process.exit(1) when the
# production env contract is unmet. Railway injects the real values at runtime,
# so these placeholders only need to be non-empty for the build to get through.
ENV NODE_ENV=production \
    JWT_SECRET=build-placeholder \
    INTERNAL_SERVICE_TOKEN=build-placeholder \
    ENCRYPTION_KEY=build-placeholder \
    ENCRYPTION_SALT=build-placeholder \
    NEXTAUTH_URL=http://localhost:3000 \
    NEXTAUTH_SECRET=build-placeholder \
    AUTH_SERVICE_URL=http://localhost:4001 \
    PLATFORM_SERVICE_URL=http://localhost:4002 \
    CLIENTS_SERVICE_URL=http://localhost:4003 \
    SOCIAL_SERVICE_URL=http://localhost:4004
RUN pnpm exec next build

FROM node:22-alpine
RUN apk add --no-cache libc6-compat
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/prisma.config.ts ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/generated ./generated
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/next.config.js ./

ENV NODE_ENV=production
EXPOSE 3000
# No migrate step here: prisma/schema.prisma is the read-only root schema and owns no
# migrations. Each service in apps/* applies its own from its Dockerfile CMD.
CMD ["sh", "-c", "exec pnpm exec next start -p ${PORT:-3000}"]
