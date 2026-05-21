# Pulse Check Email OTP Configuration Fix

## Problem

When users submit their details in the Pulse Check chat and try to send an OTP (One-Time Password) verification email, they get this error:

```
"we saved your request but couldn't send a verification code: 
Could not send verification email. Try again later. 
Tap Resend code below."
```

**Console Error:**
```
POST /api/public/pulse-leads/send-email-otp 500 (Internal Server Error)
```

## Root Cause

The email service (Plunk) is **not configured**. The OTP email function requires two settings:

1. **`PLUNK_API_KEY`** - API key for sending transactional emails
2. **`EMAIL_FROM`** - Sender email address (must be verified in Plunk)

When either of these is missing, the system saves the user's request but cannot send the verification email, resulting in the 500 error.

## Code Analysis

From `apps/clients-service/src/lib/pulse-lead-messaging.ts`:

```typescript
export async function sendPulseLeadOtpEmail(lead: { email: string; name: string; otp: string }): Promise<boolean> {
  const { key, baseUrl, from, brand } = await emailSendContext();
  if (!key?.trim() || !from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[pulse-lead] OTP email not sent: PLUNK_API_KEY or EMAIL_FROM missing");
    }
    return false;  // ← This causes the 500 error
  }
  // ... send email logic
}
```

## How to Fix - Configure Plunk Email Service

### Step 1: Create a Plunk Account

1. Go to [useplunk.com](https://useplunk.com) and sign up
2. Complete the account setup
3. Verify your sending domain (e.g., `yourdomain.com`)

### Step 2: Get Your Plunk API Key

1. In Plunk Dashboard, go to **Settings → API Keys**
2. Copy your **Secret API Key** (starts with `sk_`)
3. ⚠️ **Important**: Use the **Secret key** (sk_), NOT the Public key (pk_)

### Step 3: Configure in Admin Panel

#### Option A: Via Admin UI (Recommended)

1. Log in as Platform Admin
2. Go to **Admin → API Settings**
3. Scroll to **Platform Integrations → Platform Services** section
4. Find **`PLUNK_API_KEY`**:
   - Click "Set key"
   - Paste your Plunk Secret API key (sk_...)
   - Click "Save"
5. Find **`EMAIL_FROM`** (below Plunk API Key):
   - Click "Set"
   - Enter sender email in format: `Your Brand <noreply@yourdomain.com>`
   - Example: `Sabuji <noreply@sabujipro.com>`
   - ⚠️ **Must match a verified domain in Plunk!**
   - Click "Save"
6. **(Optional)** **`PLUNK_API_BASE_URL`**:
   - Leave blank for default (`https://api.useplunk.com`)
   - OR set to `https://next-api.useplunk.com` if your Plunk account is on the new platform
   - The admin panel has a "Test" button that will tell you which host your key matches

#### Option B: Via Environment Variables

Add to your environment (Railway, .env, etc.):

```bash
# Plunk Email Service
PLUNK_API_KEY="sk_your_secret_key_here"
EMAIL_FROM="Your Brand <noreply@yourdomain.com>"

# Optional: Only set if your Plunk account is on the new platform
# PLUNK_API_BASE_URL="https://next-api.useplunk.com"
```

**Note:** Admin panel values override environment variables.

### Step 4: Verify Domain in Plunk

1. In Plunk Dashboard, go to **Settings → Domains**
2. Add your domain (e.g., `yourdomain.com`)
3. Follow Plunk's instructions to add DNS records (SPF, DKIM, etc.)
4. Wait for verification (usually takes a few minutes)
5. ✅ Your domain should show as "Verified"

### Step 5: Test the Configuration

1. Go to **Admin → API Settings → Platform Services**
2. Find **`PLUNK_API_KEY`**
3. Click the **"Test"** button
4. Should show: ✅ "Connection OK"
5. If it fails, check:
   - API key is correct (starts with `sk_`)
   - Base URL matches your Plunk platform (legacy vs new)

### Step 6: Test the Pulse Check Flow

1. Open your website homepage
2. Open the Pulse Check chat
3. Fill in the details (name, email, business info)
4. Submit the form
5. Try to send the OTP email
6. **Expected result**: Email should be sent successfully
7. Check your inbox for the 6-digit verification code

## Email Templates Used

### 1. OTP Verification Email
- **Subject**: `{6-digit code} is your {Brand} verification code`
- **Content**: Displays the 6-digit code with expiration notice (10 minutes)

### 2. Email Verification (Alternative Flow)
- **Subject**: `Confirm your email — {Brand}`
- **Content**: Link to verify email address

### 3. Registration Email (After Approval)
- **Subject**: `Complete your {Brand} registration`
- **Content**: Link to create account after admin approval

## Plunk Platform Detection

Plunk has **two API hosts**:
- **Legacy**: `https://api.useplunk.com` (default)
- **New Platform**: `https://next-api.useplunk.com`

Your API key **only works on the platform that issued it**. If you get 401 errors despite having the correct key, you're using the wrong base URL.

### How to Check Which Platform You're On:

1. Try the default (leave `PLUNK_API_BASE_URL` blank)
2. If emails fail with 401 errors, set `PLUNK_API_BASE_URL="https://next-api.useplunk.com"`
3. Or use the **Test** button in Admin Settings - it will tell you which host your key matches

## Related Settings

All these can be configured in **Admin → API Settings → Platform Services**:

| Setting | Required | Purpose |
|---------|----------|---------|
| `PLUNK_API_KEY` | ✅ Yes | Plunk Secret API key (sk_...) |
| `EMAIL_FROM` | ✅ Yes | Sender email (must be verified in Plunk) |
| `PLUNK_API_BASE_URL` | ⚠️ Optional | Only if on Plunk's new platform |

## Common Issues & Solutions

### Issue 1: "Could not send verification email"
**Cause**: `PLUNK_API_KEY` or `EMAIL_FROM` not configured  
**Solution**: Follow Step 3 above

### Issue 2: 401 Unauthorized from Plunk
**Cause**: API key is for a different Plunk platform (legacy vs new)  
**Solution**: Set `PLUNK_API_BASE_URL` to the correct host

### Issue 3: Emails not delivered
**Cause**: Sender domain not verified in Plunk  
**Solution**: Complete Step 4 (domain verification)

### Issue 4: "From" email address rejected
**Cause**: Email domain doesn't match verified domain in Plunk  
**Solution**: Use an email address from your verified domain

### Issue 5: Test button shows "Failed"
**Possible causes**:
- Invalid API key
- Wrong base URL for your Plunk platform
- Network/firewall blocking Plunk API
- Plunk service temporarily down

## After Configuration

Once email is properly configured, the Pulse Check flow will work:

1. ✅ User fills out Pulse Check chat form
2. ✅ System saves the lead in database
3. ✅ System sends 6-digit OTP to user's email
4. ✅ User enters OTP in chat to verify email
5. ✅ User can now chat with the AI assistant
6. ✅ Admin can approve the lead
7. ✅ System sends registration link to user

## Testing Checklist

- [ ] Plunk account created and domain verified
- [ ] `PLUNK_API_KEY` configured in Admin Settings
- [ ] `EMAIL_FROM` configured in Admin Settings
- [ ] Test button shows "Connection OK"
- [ ] Pulse Check form submits successfully
- [ ] OTP email arrives in inbox (check spam folder too)
- [ ] 6-digit code works to verify email
- [ ] Chat functionality unlocks after verification

## Additional Email Features

The same Plunk configuration is used for:

1. **Pulse Lead OTP** (6-digit verification codes)
2. **Email verification links** (alternative to OTP)
3. **Registration emails** (after admin approval)
4. **Password reset emails** (auth system)
5. **Magic link logins** (passwordless auth)
6. **Team invitations** (multi-user workspaces)
7. **Transactional notifications** (system alerts)

## Files Involved

### Backend Email Logic:
- `apps/clients-service/src/lib/pulse-lead-messaging.ts` - Email sending functions
- `apps/clients-service/src/routes/pulse-leads-public.ts` - API endpoint handlers

### Frontend:
- `src/components/marketing/PulseChatbot.tsx` - Chat UI and OTP flow
- `src/app/api/public/pulse-leads/[[...path]]/route.ts` - API proxy

### Configuration:
- `apps/platform-service/src/routes/admin.ts` - Platform settings definition
- `src/app/admin/api-settings/page.tsx` - Admin UI

## Summary

### Before Configuration:
- ❌ OTP emails fail with 500 error
- ❌ Users cannot verify their email
- ❌ Pulse Check chat flow broken
- ❌ No transactional emails sent

### After Configuration:
- ✅ OTP emails sent successfully
- ✅ Email verification works
- ✅ Full Pulse Check flow functional
- ✅ All transactional emails operational

## Need Help?

If emails still don't work:

1. Check Plunk Dashboard → Logs for delivery status
2. Verify sender domain DNS records are correct
3. Check spam/junk folder
4. Ensure firewall allows connections to Plunk API
5. Check server logs for detailed error messages
6. Try the alternative email verification flow (link instead of OTP)

## Related Documentation

- `BILLING_STRIPE_FIX.md` - Stripe configuration (similar process)
- Plunk Docs: https://docs.useplunk.com
- Admin Settings: `/admin/api-settings`
