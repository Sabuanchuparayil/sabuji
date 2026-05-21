# Pulse Check OTP Email - SOLUTION

## Problem
Email OTP was returning 500 error because Plunk API was returning 401 Unauthorized.

## Root Cause
Your Plunk API key is for the **NEW Plunk platform** (`https://next-api.useplunk.com`), but the code was trying to use the **legacy platform** (`https://api.useplunk.com`) by default.

## Solution Applied

Added to `.env`:
```bash
PLUNK_API_BASE_URL="https://next-api.useplunk.com"
```

## Test Results

**Before (Legacy Platform):**
```
Status: 401
Error: "Incorrect Bearer token specified"
```

**After (New Platform):**
```
Status: 200
Success: Email sent successfully
```

## Next Steps

1. **Restart services** to pick up the new environment variable:
   ```bash
   # Stop the current dev server (Ctrl+C in terminal)
   rm -rf .next
   pnpm dev
   ```

2. **Test the OTP flow**:
   - Open homepage Pulse Check chat
   - Submit your details
   - Click "Send OTP"
   - Should now receive email successfully ✅

3. **Optional**: Fix the `www.` in email address:
   - Current: `noreply@www.sabujipro.com`
   - Better: `noreply@sabujipro.com` (remove www.)
   - Make sure domain is verified in Plunk Dashboard

## Why Other Emails Worked

If other emails were working, they might be:
- Using cached tokens/connections
- Going through a different code path
- Or they weren't actually working either

## Files Changed

- `.env` - Added `PLUNK_API_BASE_URL="https://next-api.useplunk.com"`

## Verification

After restart, the logs should show successful email sending instead of 401 errors.
