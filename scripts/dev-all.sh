#!/usr/bin/env bash
# Start all services with increased file descriptor limit (fixes EMFILE on macOS).
# Run: ./scripts/dev-all.sh

ulimit -n 10240 2>/dev/null || true
pnpm run dev:auth & pnpm run dev:platform & pnpm run dev:clients & pnpm run dev:social & pnpm run dev:bff
wait
