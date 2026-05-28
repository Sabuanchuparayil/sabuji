# Billing & Subscription Stripe Configuration Fix

## Problem

When trying to add a product or upgrade subscription from an agency account, the system shows:
```
"Billing is not configured. Contact your administrator."
```

**Console Error:**
```
POST /api/billing/addon-checkout 503 (Service Unavailable)
```

## Root Cause

The Admin API Settings page only had a field for **`STRIPE_SECRET_KEY`** but was missing the **`STRIPE_PUBLISHABLE_KEY`** field.

Stripe requires **BOTH** keys:
- **Secret Key (sk_)**: Used for server-side operations (creating checkout sessions, processing payments)
- **Publishable Key (pk_)**: Used for client-side Stripe.js integration

## What Was Fixed

### 1. Backend Configuration (`apps/platform-service/src/routes/admin.ts`)
- **Added** `STRIPE_PUBLISHABLE_KEY` to platform settings definition
- **Updated** Stripe integration status check to require both keys

```typescript
// Before: Only checked secret key
stripe: { configured: has("STRIPE_SECRET_KEY"), label: "Billing (Stripe)" },

// After: Checks both keys
stripe: { configured: has("STRIPE_SECRET_KEY") && has("STRIPE_PUBLISHABLE_KEY"), label: "Billing (Stripe)" },
```

### 2. Admin UI (`src/app/admin/api-settings/page.tsx`)
- **Added** a new input field for `STRIPE_PUBLISHABLE_KEY` in the Platform Services section
- Now displays right after the `STRIPE_SECRET_KEY` field

### 3. Documentation (`.env.example`)
- **Added** `STRIPE_PUBLISHABLE_KEY` example to environment variables documentation

### 4. Pulse Scan Turnstile Fix (`src/app/(marketing)/pulse-scan/page.tsx`)
- **Added** preventive code to block Cloudflare Turnstile initialization (from previous issue)

## How to Configure Stripe (Admin Steps)

### Step 1: Get Your Stripe Keys

1. Go to [Stripe Dashboard](https://dashboard.stripe.com/)
2. Navigate to **Developers → API keys**
3. You'll see two keys:
   - **Secret key**: Starts with `sk_test_` (test mode) or `sk_live_` (production)
   - **Publishable key**: Starts with `pk_test_` (test mode) or `pk_live_` (production)

### Step 2: Configure in Admin Panel

1. Log in as Platform Admin
2. Go to **Admin → API Settings**
3. Scroll to **Platform Integrations → Platform Services** section
4. Find **Billing (Stripe) Secret Key**:
   - Click "Set key" (or "Update" if already set)
   - Paste your Secret key (xkeysib-...)
   - Click "Save"
5. Find **Billing (Stripe) Publishable Key** (new field below Secret Key):
   - Click "Set key"
   - Paste your Publishable key (pk_...)
   - Click "Save"

### Step 3: Verify Configuration

After setting both keys:
1. The **Platform Integrations** dashboard should show Stripe as "Configured"
2. Click the **"Test"** button next to Stripe to verify the connection
3. Try adding a product/subscription from an agency account

## Alternative: Configure via Environment Variables

If you prefer to use environment variables (Railway, Docker, etc.):

```bash
# Set on the main app service (Next.js BFF)
STRIPE_SECRET_KEY="sk_test_your_secret_key_here"
STRIPE_PUBLISHABLE_KEY="pk_test_your_publishable_key_here"
STRIPE_WEBHOOK_SECRET="whsec_your_webhook_secret_here"
```

**Note:** Admin panel values take precedence over environment variables.

## Testing the Fix

1. **Clear browser cache** and restart the dev server:
   ```bash
   rm -rf .next
   pnpm dev
   ```

2. **Log in as an agency user** (or create one)

3. **Go to Billing & Subscription**

4. **Try to add a product/pack**

5. **Expected result**: Should redirect to Stripe Checkout instead of showing the 503 error

## Stripe Webhook Configuration (Optional but Recommended)

For handling subscription events (renewals, cancellations, etc.):

1. Go to **Stripe Dashboard → Developers → Webhooks**
2. Click **"Add endpoint"**
3. Set endpoint URL: `https://yourdomain.com/api/billing/webhook`
4. Select events to listen for:
   - `checkout.session.completed`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Copy the **Signing secret** (starts with `whsec_`)
6. Add it to Admin Panel or set `STRIPE_WEBHOOK_SECRET` environment variable

## Summary

### Before Configuration:
- ❌ Only `STRIPE_SECRET_KEY` field in admin panel
- ❌ Billing returns 503 error
- ❌ Cannot add products or upgrade subscriptions
- ❌ **Email OTP also broken** (see `PULSE_EMAIL_OTP_FIX.md`)

### After Configuration:
- ✅ Both `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` fields available
- ✅ Proper Stripe integration status checking
- ✅ Billing checkout works correctly
- ✅ Agency accounts can purchase add-ons and upgrades

## Related Issues

If you're also experiencing email issues (Pulse Check OTP not sending), see:
- **`PULSE_EMAIL_OTP_FIX.md`** - How to configure Brevo email service

Both issues stem from the same root cause: **missing configuration in Admin API Settings**.

The platform requires these core services to be configured:
1. ✅ **Email (Brevo)** - For OTP codes, password resets, invitations
2. ✅ **Billing (Stripe)** - For subscriptions and payments
3. ⚠️ **AI Providers** - For content generation and strategy (separate configuration)

All can be configured in: **Admin → API Settings → Platform Services**

## Files Changed

1. `apps/platform-service/src/routes/admin.ts` - Added publishable key to settings
2. `src/app/admin/api-settings/page.tsx` - Added UI field for publishable key
3. `.env.example` - Documented the publishable key
4. `src/app/(marketing)/pulse-scan/page.tsx` - Fixed Turnstile blocking issue

## Need Help?

If billing still doesn't work after following these steps:

1. Check browser console for any new errors
2. Verify both Stripe keys are correct (test vs live mode must match)
3. Ensure the Stripe account is properly activated
4. Check the server logs for detailed error messages
5. Verify the user's agency has the necessary plan/permissions for billing features
