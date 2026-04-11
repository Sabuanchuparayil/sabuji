-- Email verification + completion audit for Pulse chatbot leads
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3);
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "emailVerifyToken" TEXT;
ALTER TABLE "clients"."PulseLead" ADD COLUMN IF NOT EXISTS "registeredAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "PulseLead_emailVerifyToken_key" ON "clients"."PulseLead"("emailVerifyToken");
