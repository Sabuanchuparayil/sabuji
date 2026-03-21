-- Email verification flag for gating certain flows (default true for existing users)
ALTER TABLE "auth"."User" ADD COLUMN IF NOT EXISTS "emailVerified" BOOLEAN NOT NULL DEFAULT true;
