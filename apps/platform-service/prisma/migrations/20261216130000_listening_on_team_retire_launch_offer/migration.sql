-- Social listening is sold on Team (slug "pro") and Enterprise.
UPDATE "platform"."PlanLimit" SET "socialListening" = true WHERE "plan" IN ('pro', 'enterprise');

-- The $19 Launch / Referral offer is retired. Existing Stripe discounts run out on their own;
-- this stops new redemptions.
UPDATE "platform"."DiscountCoupon" SET "isActive" = false WHERE "code" IN ('LAUNCH19', 'REFERRAL19');
