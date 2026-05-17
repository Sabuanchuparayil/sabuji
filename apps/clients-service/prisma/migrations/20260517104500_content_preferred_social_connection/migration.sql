-- Remember which OAuth connection the user queued from (fixes multi-account same-platform ambiguity)
ALTER TABLE "clients"."ContentItem" ADD COLUMN IF NOT EXISTS "preferredSocialConnectionId" TEXT;
