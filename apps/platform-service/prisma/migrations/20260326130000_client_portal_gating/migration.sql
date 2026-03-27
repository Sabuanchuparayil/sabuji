-- Client portal (stakeholder Brand Portal) — plan + agency add-on + grandfather
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "clientPortalAddOn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "platform"."Agency" ADD COLUMN IF NOT EXISTS "clientPortalGrandfathered" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "platform"."PlanLimit" ADD COLUMN IF NOT EXISTS "clientPortal" BOOLEAN NOT NULL DEFAULT false;

-- All existing agencies retain portal access (policy: treat as enterprise for this feature)
UPDATE "platform"."Agency" SET "clientPortalGrandfathered" = true;

-- Enterprise SaaS plan includes client portal by default
UPDATE "platform"."PlanLimit" SET "clientPortal" = true WHERE "plan" = 'enterprise';
