# Build from monorepo root - Railway uses repo root as Docker context
FROM node:22-alpine AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/ ./packages/
COPY apps/intelligence-service/ ./apps/intelligence-service/

RUN pnpm install --frozen-lockfile
RUN pnpm --filter intelligence-service run build

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/intelligence-service ./apps/intelligence-service

ENV NODE_ENV=production
WORKDIR /app/apps/intelligence-service
EXPOSE 4007
CMD ["node", "dist/index.js"]
