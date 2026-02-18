# Clients DB migrations

- **Always run Prisma commands from this directory:** `apps/clients-service` (so `CLIENTS_DATABASE_URL` from `.env` is used). Running from repo root uses the root Prisma schema and `DATABASE_URL`.

## If you get P3005 ("database schema is not empty")

Your database already has tables but no Prisma migration history. Apply the new columns manually, then mark migrations as applied:

1. From `apps/clients-service`, run the SQL (replace with your actual connection details if needed):

   ```bash
   psql "$CLIENTS_DATABASE_URL" -f prisma/apply-new-columns.sql
   ```

   Or open `prisma/apply-new-columns.sql` and run its contents in your DB client (TablePlus, pgAdmin, etc.) against the **clients** database.

2. Mark the two migrations as applied so Prisma stops complaining:

   ```bash
   npx prisma migrate resolve --applied "20250217000000_add_discovery_fields"
   npx prisma migrate resolve --applied "20250217000001_add_content_pillars_and_extras"
   ```

3. Regenerate the client (optional):

   ```bash
   npx prisma generate
   ```

After this, future migrations can be applied with `npx prisma migrate deploy` from `apps/clients-service`.
