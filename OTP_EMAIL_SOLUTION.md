# Pulse Check OTP Email - SOLUTION

## Problem
Email OTP was returning 500 error because the transactional email provider was misconfigured or missing.

## Root Cause
The platform previously used Plunk with separate legacy/new API hosts. The app now uses **Brevo** (`https://api.brevo.com/v3/smtp/email`) with a single endpoint and `BREVO_API_KEY`.

## Solution

1. Create a Brevo account and verify your sending domain.
2. Copy your API key from **SMTP & API → API Keys** in Brevo.
3. In **Admin → API Settings**, set:
   - **`BREVO_API_KEY`** — your Brevo API key
   - **`EMAIL_FROM`** — verified sender (e.g. `Sabuji <noreply@sabujipro.com>`)
4. Click **Test** next to the Brevo key to verify connectivity.

## Test the OTP flow

1. Open homepage Pulse Check chat
2. Submit your details
3. Click "Send OTP"
4. You should receive the verification email

## Optional env fallback

```bash
BREVO_API_KEY="xkeysib-..."
EMAIL_FROM="Sabuji <noreply@sabujipro.com>"
```

Admin panel values override environment variables.

## Verification

After saving settings, auth/clients logs should show successful Brevo sends instead of missing-key warnings or 401 errors.
