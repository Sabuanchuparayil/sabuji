# What Changed? - Image Publishing Diagnosis

## The Situation

✅ **Yesterday**: Publishing posts with images to Facebook worked fine
❌ **Today**: Publishing with images fails with "resource failed" error
✅ **Today**: Publishing without images still works

This means **something changed in your environment**.

## Most Likely Causes

### 1. Railway Environment Variable Was Removed/Changed

**What to check:**
```bash
# Login to Railway
railway login

# Check if NEXT_PUBLIC_APP_URL exists
railway variables | grep APP_URL

# Check if S3 variables exist
railway variables | grep AWS
```

**What you need:**
- Either `NEXT_PUBLIC_APP_URL` set to your Railway public domain
- OR all S3 variables (`AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, etc.)

### 2. Railway Service Was Redeployed

When Railway redeploys, sometimes environment variables don't propagate correctly to all services.

**Fix:**
```bash
# Set/re-set the app URL for each service that generates images
cd /path/to/your/project

# For BFF (Next.js)
railway variables --service bff --set NEXT_PUBLIC_APP_URL="https://your-app.railway.app"

# For clients-service (generates images)
cd apps/clients-service
railway variables --set NEXT_PUBLIC_APP_URL="https://your-app.railway.app"
railway variables --set APP_URL="https://your-app.railway.app"
```

### 3. Railway Public Domain Changed

Railway sometimes changes public URLs when services are redeployed.

**Check:**
```bash
railway domain
```

If the domain is different from yesterday, you need to update `NEXT_PUBLIC_APP_URL` to match.

### 4. Local Storage Directory Was Cleared

If using Railway's ephemeral storage (not S3), files in `public/uploads/` can be lost on redeploy.

**This is a fundamental issue with Railway** - use S3/R2 instead!

## Quick Recovery Steps

### Option A: Set Public URL (Quick Fix)

```bash
# 1. Login
railway login

# 2. Get your current domain
DOMAIN=$(railway domain)
echo "Your domain is: $DOMAIN"

# 3. Set it for BFF
railway variables --service bff --set NEXT_PUBLIC_APP_URL="$DOMAIN"

# 4. Set it for clients-service
cd apps/clients-service
railway variables --set NEXT_PUBLIC_APP_URL="$DOMAIN"
railway variables --set APP_URL="$DOMAIN"

# 5. Redeploy
railway up
```

### Option B: Configure S3/R2 (Permanent Fix)

This is the **proper solution** for production:

```bash
# 1. Get your S3/R2 credentials

# 2. Set them in Railway
railway variables --set AWS_S3_BUCKET="your-bucket"
railway variables --set AWS_ACCESS_KEY_ID="AKIA..."
railway variables --set AWS_SECRET_ACCESS_KEY="..."
railway variables --set AWS_REGION="us-east-1"
railway variables --set AWS_S3_PUBLIC_URL="https://your-bucket.s3.us-east-1.amazonaws.com"

# 3. Do this for each service (BFF, clients-service, social-service)

# 4. Redeploy
railway up
```

## How to Verify What Changed

### Check Git History

```bash
# See recent commits
git log --oneline -10

# Check if .env or Railway configs changed
git diff HEAD~5 -- railway.json .env.example
```

### Check Railway Deployment Logs

```bash
# View recent deployments
railway logs --deployment

# Check for errors during startup
railway logs | grep -i "error\|warn\|storage\|s3\|upload"
```

### Check Current Variable State

```bash
# Save current variables to a file
railway variables > railway-vars-current.txt

# Compare with yesterday (if you have a backup)
diff railway-vars-yesterday.txt railway-vars-current.txt
```

## Manual Railway Dashboard Check

If CLI doesn't work:

1. Go to https://railway.app/dashboard
2. Select your project
3. For **each service** (BFF, clients-service, social-service):
   - Click on the service
   - Go to "Variables" tab
   - Check if these exist:
     - `NEXT_PUBLIC_APP_URL` (should be your Railway public URL)
     - OR `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, etc.

## Expected Variable Configuration

### For Railway without S3 (using local storage):

**BFF Service:**
```
NEXT_PUBLIC_APP_URL=https://your-app.railway.app
```

**Clients Service:**
```
NEXT_PUBLIC_APP_URL=https://your-app.railway.app
APP_URL=https://your-app.railway.app
```

**Social Service:**
```
BASE_URL=https://your-app.railway.app
```

### For Railway with S3 (recommended):

**All Services Need:**
```
AWS_S3_BUCKET=your-bucket
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
AWS_S3_PUBLIC_URL=https://your-bucket.s3.us-east-1.amazonaws.com
```

## Testing After Fix

```bash
# 1. Redeploy services
railway up

# 2. Wait for deployment (check Railway dashboard)

# 3. Test image URL generation
curl https://your-app.railway.app/api/test-upload

# 4. Try publishing a post with an image to Facebook

# 5. Check logs
railway logs --service social-service | grep -i "meta photo"
```

## Root Cause Analysis

If it was working yesterday and broke today without any code changes, it's almost certainly:

1. **Railway redeployed** and lost ephemeral storage (files in `public/uploads/`)
2. **Environment variable was modified/deleted** in Railway dashboard
3. **Railway changed your public domain** (rare but possible)
4. **S3 credentials expired** (if you were using temporary credentials)

## Long-term Solution

**Stop using local storage on Railway!** Railway uses ephemeral containers - files are lost on every redeploy.

**Use S3 or Cloudflare R2:**
- Files persist across redeploys
- Publicly accessible
- Scalable
- No "resource failed" errors

See: `FACEBOOK_IMAGE_PUBLISHING_FIX.md` for full S3/R2 setup guide.

## Need Help?

Run these commands and share the output:

```bash
# 1. Check Railway variables (sanitized)
railway variables | grep -v "SECRET\|KEY\|PASSWORD" > railway-vars.txt

# 2. Check Railway domain
railway domain

# 3. Check recent logs
railway logs --tail 100 > railway-logs.txt

# 4. Test storage configuration
node test-storage.js
```
