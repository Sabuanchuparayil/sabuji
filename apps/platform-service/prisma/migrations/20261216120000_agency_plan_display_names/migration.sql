-- Agency plan display names; slugs unchanged. Only rows still on the old default name are
-- updated, so names edited in Admin are kept. Keeps agency names apart from the business
-- product (app.sabujipro.com), which has its own Free / Growth / Scale / Pro plans.
UPDATE "platform"."PlanLimit" SET "displayName" = 'Launch' WHERE "plan" = 'free' AND "displayName" = 'Free';
UPDATE "platform"."PlanLimit" SET "displayName" = 'Solo' WHERE "plan" = 'starter' AND "displayName" = 'Starter';
UPDATE "platform"."PlanLimit" SET "displayName" = 'Team' WHERE "plan" = 'pro' AND "displayName" = 'Pro';
