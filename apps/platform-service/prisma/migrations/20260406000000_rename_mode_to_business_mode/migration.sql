-- Rename "mode" column to "business_mode" to avoid collision with PostgreSQL 16+
-- ordered-set aggregate function mode() which the Prisma PG adapter does not quote.
ALTER TABLE "platform"."Agency" RENAME COLUMN "mode" TO "business_mode";
