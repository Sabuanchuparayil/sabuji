# Platform Configuration Guide - Quick Start

This guide covers the essential configuration needed to make all platform features work.

## Issues Fixed

1. ✅ **Billing 503 Error** - Added missing `STRIPE_PUBLISHABLE_KEY` field
2. ✅ **Email OTP 500 Error** - Documented Brevo email configuration
3. ✅ **Turnstile Error** - Fixed Cloudflare cache issue in Pulse Scan

## Configuration Priority

Configure in this order:

### 1. Email Service (REQUIRED) 📧
**Without this**: No password resets, OTP codes, invitations, or transactional emails

**Quick Setup**:
```bash
# In Admin → API Settings → Platform Services
BREVO_API_KEY="xkeysib-..."
EMAIL_FROM="Your Brand <noreply@yourdomain.com>"
```

📖 **Full Guide**: `PULSE_EMAIL_OTP_FIX.md`

### 2. AI Providers (REQUIRED) 🤖
**Without this**: No content generation, strategy, discovery, or Pulse chat

**Quick Setup**:
```bash
# In Admin → API Settings → Add provider
# Then configure AI Action Assignments
Provider: Claude (Anthropic)
API Key: sk-ant-...
```

📖 **Location**: Admin → API Settings → LLM providers & task routing

### 3. Billing (Optional for MVP) 💳
**Without this**: Cannot purchase subscriptions or add-ons

**Quick Setup**:
```bash
# In Admin → API Settings → Platform Services
STRIPE_SECRET_KEY="xkeysib-..."
STRIPE_PUBLISHABLE_KEY="pk_..."
```

📖 **Full Guide**: `BILLING_STRIPE_FIX.md`

### 4. Storage (Optional - has fallback) 💾
**Without this**: Files stored locally (works but not scalable)

**Quick Setup**:
```bash
# In Admin → API Settings → File storage
AWS_S3_BUCKET="your-bucket"
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."
AWS_REGION="us-east-1"
```

### 5. OAuth Providers (Optional) 🔐
**Without this**: Only email/password login available

**Quick Setup**:
```bash
# In Admin → API Settings → User sign-in
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
```

## Essential Configuration Checklist

Go to: **Admin → API Settings**

### Platform Services ✅

- [ ] **`BREVO_API_KEY`** (secret key, from Brevo SMTP & API)
- [ ] **`EMAIL_FROM`** (verified sender domain)
- [ ] **`STRIPE_SECRET_KEY`** (if billing needed)
- [ ] **`STRIPE_PUBLISHABLE_KEY`** (NEW - if billing needed)

### AI Providers ✅

- [ ] Add at least one AI provider (Claude, GPT, or Gemini)
- [ ] Configure "AI Action Assignments" for each task:
  - Content generation
  - Discovery
  - Strategy
  - Pulse chat
  - Trend analysis
  - Intelligence

### Test Everything ✅

After configuration:

1. **Email Test**: 
   - Admin → API Settings → Platform Services
   - Click "Test" next to Brevo API Key
   - Should show "Connection OK"

2. **Billing Test**:
   - Try to add a product from agency account
   - Should redirect to Stripe Checkout (not 503 error)

3. **Pulse Check Test**:
   - Open homepage Pulse Check chat
   - Submit details
   - Should receive OTP email (not 500 error)
   - Verify OTP works
   - Chat should unlock

4. **AI Test**:
   - Admin → API Settings → LLM providers
   - Click "Test all providers"
   - Should show "Connection OK" for active providers

## Common Configuration Issues

### Issue: "Billing is not configured"
**Cause**: Missing Stripe keys  
**Fix**: Add both `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY`  
**Guide**: `BILLING_STRIPE_FIX.md`

### Issue: "Could not send verification email"
**Cause**: Missing Brevo configuration  
**Fix**: Add `BREVO_API_KEY` and `EMAIL_FROM`  
**Guide**: `PULSE_EMAIL_OTP_FIX.md`

### Issue: "AI is not configured" (503)
**Cause**: No AI providers configured  
**Fix**: Add provider in Admin → API Settings → Add provider  
**Guide**: Admin UI has inline instructions

### Issue: Turnstile errors after removing Cloudflare
**Cause**: Browser cache  
**Fix**: Hard refresh browser, clear Next.js cache  
**Guide**: `TURNSTILE_DEBUG.md`

## Files Changed in This Fix

### Backend:
- `apps/platform-service/src/routes/admin.ts` - Added `STRIPE_PUBLISHABLE_KEY`
- `apps/clients-service/src/lib/pulse-lead-messaging.ts` - Email sending logic
- `apps/clients-service/src/routes/pulse-leads-public.ts` - OTP endpoint

### Frontend:
- `src/app/admin/api-settings/page.tsx` - Added Stripe publishable key field
- `src/app/(marketing)/pulse-scan/page.tsx` - Fixed Turnstile blocking

### Documentation:
- `.env.example` - Added `STRIPE_PUBLISHABLE_KEY` example
- `BILLING_STRIPE_FIX.md` - Stripe configuration guide
- `PULSE_EMAIL_OTP_FIX.md` - Email configuration guide
- `TURNSTILE_DEBUG.md` - Cloudflare debugging guide
- `PLATFORM_CONFIGURATION_GUIDE.md` - This file (master checklist)

## Quick Start Commands

### Development:
```bash
# Clear cache and restart
rm -rf .next
pnpm dev
```

### Access Admin Panel:
```
http://localhost:3000/admin/api-settings
```

### View Integration Status:
```
Admin → API Settings → Platform Integrations
```

## Environment Variables vs Admin Panel

**Admin Panel** (Recommended):
- ✅ Can be changed without restart
- ✅ Stored securely in database
- ✅ Takes precedence over env vars
- ✅ Easy to test and verify

**Environment Variables** (Fallback):
- ⚠️ Requires service restart to change
- ⚠️ Harder to test
- ✅ Good for initial deployment
- ✅ Can be used for secrets management (Railway, AWS, etc.)

**Best Practice**: Set critical keys via environment variables, configure everything else via Admin Panel.

## Production Deployment Checklist

Before going live:

### Security ✅
- [ ] All secrets use environment variables (not hardcoded)
- [ ] `NODE_ENV=production` set
- [ ] JWT secrets are strong (32+ characters)
- [ ] Database uses SSL
- [ ] Admin panel protected (only platform admins can access)

### Services ✅
- [ ] Email sending works (test with real email)
- [ ] Billing checkout works (test with Stripe test mode)
- [ ] AI providers respond (test all task types)
- [ ] File uploads work (S3 or local storage configured)

### DNS & Domain ✅
- [ ] Domain verified in Brevo (for email sending)
- [ ] SSL certificate installed
- [ ] OAuth redirect URIs updated with production domain
- [ ] Stripe webhook endpoint configured with production URL

### Monitoring ✅
- [ ] Check server logs for errors
- [ ] Monitor email delivery in Brevo dashboard
- [ ] Monitor Stripe dashboard for payment issues
- [ ] Set up error tracking (Sentry if configured)

## Support Resources

- **Brevo Docs**: https://docs.brevo.com
- **Stripe Docs**: https://stripe.com/docs
- **Admin Settings**: `/admin/api-settings`
- **Integration Status**: `/admin/api-settings` → Platform Integrations

## Getting Help

If something doesn't work:

1. Check the specific guide for detailed troubleshooting
2. Check server logs for error messages
3. Use the "Test" buttons in Admin Settings
4. Verify environment variables are set correctly
5. Check third-party service dashboards (Brevo, Stripe) for issues

## Next Steps

After basic configuration:

1. **Configure branding** (logo, colors, tagline)
2. **Set up OAuth providers** (Google, Facebook)
3. **Configure social media integrations** (Meta, Twitter, LinkedIn)
4. **Set up webhooks** (Stripe, WhatsApp)
5. **Configure rate limits** (Admin → Rate Limits)
6. **Add AI provider fallbacks** (multiple providers for reliability)

All of these are documented in: **Admin → API Settings** (with inline help text)
