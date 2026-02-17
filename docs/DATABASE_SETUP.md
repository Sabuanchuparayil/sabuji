# Database setup

Each service uses its own PostgreSQL database. You must **create each database** before running Prisma (`db push` or `migrate`).

## Error: "User was denied access on the database"

If you see:

```text
Error: P1010: User `postgres` was denied access on the database `sabuji_auth.public`
```

the database likely **does not exist** yet. PostgreSQL returns an access-denied style error when the database is missing.

## Fix: create the database

1. Connect to PostgreSQL as a user that can create databases. Using the default database `postgres`:

   ```bash
   psql -d postgres
   ```

      **macOS / Homebrew:** The default role is often your **system username** (e.g. `sabuj`), not `postgres`. If you see `role "postgres" does not exist`, use your username instead:
   ```bash
   psql -U $(whoami) -d postgres
   ```
   Also set `AUTH_DATABASE_URL` in `.env` to use that user, e.g. `postgresql://sabuj@localhost:5432/sabuji_auth` (or include a password if you set one).

2. Create the auth database:

   ```sql
   CREATE DATABASE sabuji_auth;
   ```

3. If your `.env` uses a different user (not `postgres`), grant it access:

   ```sql
   GRANT ALL PRIVILEGES ON DATABASE sabuji_auth TO your_username;
   ```

4. Exit psql (`\q`), then from the repo:

   ```bash
   cd apps/auth-service && npx prisma db push
   ```

## All service databases

For a full local stack, create these databases (same steps as above, different names):

| Database        | Service        |
|----------------|----------------|
| `sabuji_auth`  | auth-service   |
| `sabuji_platform` | platform-service |
| `sabuji_clients`  | clients-service  |
| `sabuji_social`  | social-service   |

Example in one go in `psql`:

```sql
CREATE DATABASE sabuji_auth;
CREATE DATABASE sabuji_platform;
CREATE DATABASE sabuji_clients;
CREATE DATABASE sabuji_social;
```

Then run Prisma from each app (e.g. `cd apps/auth-service && npx prisma db push`, and similarly for platform, clients, social).

## Optional: script to create databases

**Run from the repo root** (not from `apps/auth-service`):

```bash
cd /path/to/Sabuji
./scripts/create-databases.sh
```

This creates the four databases by connecting to `localhost` with the user from `AUTH_DATABASE_URL`, or your **current system user** (e.g. on macOS/Homebrew where the `postgres` role often doesn't exist). You may be prompted for a password.
