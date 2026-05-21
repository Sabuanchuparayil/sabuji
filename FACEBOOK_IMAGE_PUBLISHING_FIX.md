# Facebook Image Publishing Fix - "Resource Failed" Error

## Problem

When publishing a post **with an image** to Facebook, the publish fails with a "resource failed" error. Publishing **without an image** works fine.

## Root Cause

Facebook's Graph API requires a **publicly accessible HTTP(S) URL** to fetch images when publishing via the `/photos` endpoint. Looking at your setup:

1. **No cloud storage configured**: You don't have AWS S3 or Cloudflare R2 configured
2. **Images stored locally**: Without S3, images are saved to `public/uploads/` directory
3. **Localhost URLs**: The image URLs are generated as `http://localhost:3000/uploads/image.jpg`
4. **Facebook can't access localhost**: When Facebook tries to fetch the image from your localhost URL, it fails with "resource failed"

### Code Reference

```169:200:apps/social-service/src/platforms/meta.ts
if (content.imageUrl && !content.videoUrl) {
  const photoRes = await fetch(`${META_GRAPH}/${META_GRAPH_VER}/${targetId}/photos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      access_token: connection.accessToken,
      url: content.imageUrl,  // ← This URL must be publicly accessible
      caption: content.caption,
      published: true,
    }),
    signal: AbortSignal.timeout(60_000),
  });
```

### Local Storage Fallback

```85:94:apps/clients-service/src/lib/storage-public.ts
const baseDir = uploadDir
  ? path.isAbsolute(uploadDir)
    ? uploadDir
    : path.join(process.cwd(), uploadDir)
  : path.join(process.cwd(), "public", "uploads");
const fileKey = `${randomUUID()}${ext}`;
await mkdir(baseDir, { recursive: true });
await writeFile(path.join(baseDir, fileKey), buffer);
const appUrl = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
return { url: `${appUrl.replace(/\/$/, "")}/uploads/${fileKey}`, fileKey };
```

## Solution

You have **three options** depending on your deployment environment:

### Option 1: Configure Cloud Storage (RECOMMENDED for Production)

#### A. Using AWS S3

1. **Create an S3 bucket**:
   - Go to AWS S3 Console
   - Create a new bucket (e.g., `sabuji-media-prod`)
   - Make the bucket **public** or configure a bucket policy for public read access
   - Enable CORS if needed

2. **Create IAM user with S3 access**:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "s3:PutObject",
           "s3:GetObject",
           "s3:DeleteObject"
         ],
         "Resource": "arn:aws:s3:::sabuji-media-prod/*"
       }
     ]
   }
   ```

3. **Configure in Admin Panel**:
   - Go to **Admin → API Settings → File storage**
   - Add the following:
     ```
     AWS_S3_BUCKET=sabuji-media-prod
     AWS_ACCESS_KEY_ID=AKIA...
     AWS_SECRET_ACCESS_KEY=...
     AWS_REGION=us-east-1
     AWS_S3_PUBLIC_URL=https://sabuji-media-prod.s3.us-east-1.amazonaws.com
     ```

4. **OR add to `.env`** (if not using Admin Panel):
   ```bash
   AWS_S3_BUCKET="sabuji-media-prod"
   AWS_ACCESS_KEY_ID="AKIA..."
   AWS_SECRET_ACCESS_KEY="..."
   AWS_REGION="us-east-1"
   AWS_S3_PUBLIC_URL="https://sabuji-media-prod.s3.us-east-1.amazonaws.com"
   ```

#### B. Using Cloudflare R2 (S3-compatible, cheaper)

1. **Create R2 bucket**:
   - Go to Cloudflare Dashboard → R2
   - Create a new bucket
   - Enable public access
   - Get the S3 API endpoint (e.g., `https://<account-id>.r2.cloudflarestorage.com`)

2. **Create API token**:
   - Create an R2 API token with Read & Write permissions

3. **Configure in Admin Panel** (same as S3):
   ```
   AWS_S3_BUCKET=sabuji-media-prod
   AWS_ACCESS_KEY_ID=<R2-access-key>
   AWS_SECRET_ACCESS_KEY=<R2-secret-key>
   AWS_REGION=auto
   AWS_S3_PUBLIC_URL=https://<your-bucket>.r2.dev
   ```

4. **Set custom R2 endpoint** (in `storage-public.ts` if needed):
   ```typescript
   const client = new S3Client({
     region,
     endpoint: "https://<account-id>.r2.cloudflarestorage.com",
     credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
   });
   ```

### Option 2: Use Localhost with Tunneling (DEVELOPMENT ONLY)

If you're testing locally and want to publish to Facebook:

1. **Install a tunnel service**:
   ```bash
   # Option A: Cloudflared
   brew install cloudflared  # macOS
   cloudflared tunnel --url http://localhost:3000
   
   # Option B: ngrok
   brew install ngrok  # macOS
   ngrok http 3000
   ```

2. **Copy the public URL** (e.g., `https://abc123.trycloudflare.com` or `https://xyz.ngrok.io`)

3. **Add to `.env`**:
   ```bash
   NEXT_PUBLIC_APP_URL="https://abc123.trycloudflare.com"
   ```

4. **Restart your dev server**:
   ```bash
   pnpm dev
   ```

Now images will be accessible at `https://abc123.trycloudflare.com/uploads/image.jpg` and Facebook can fetch them.

### Option 3: Fix Production Deployment

If you're already deployed to production (e.g., Railway, Vercel):

1. **Set the correct production URL in `.env` or Railway variables**:
   ```bash
   NEXT_PUBLIC_APP_URL="https://your-production-domain.com"
   ```

2. **Ensure Next.js serves static files**:
   - Files in `public/uploads/` should be accessible at `/uploads/*`
   - This is automatic with Next.js, but verify by visiting:
     ```
     https://your-production-domain.com/uploads/test-image.jpg
     ```

3. **Important for multi-service architecture**:
   - Your setup has a BFF (Next.js) and a `clients-service`
   - Images uploaded by `clients-service` need to be accessible via the BFF's public URL
   - Ensure both services share the same `NEXT_PUBLIC_APP_URL` and that the BFF serves files from the correct upload directory

## Verification

After configuring storage:

1. **Test image upload**:
   - Create a new post with an image in the Studio
   - Check the image URL in the database (`Content` table, `imageUrl` column)
   - It should be:
     - **S3/R2**: `https://your-bucket.s3.region.amazonaws.com/images/uuid.jpg` ✓
     - **NOT localhost**: `http://localhost:3000/uploads/image.jpg` ✗

2. **Test Facebook publishing**:
   - Schedule or publish the post to a connected Facebook page
   - It should publish successfully with the image

3. **Check publish job logs** (if it still fails):
   ```bash
   # In Railway or your deployment platform, check social-service logs
   # Look for errors mentioning "Meta photo publish failed"
   ```

## Common Issues

### Issue: "Meta photo publish failed: 400 Bad Request"
**Possible causes**:
- Image URL is not publicly accessible
- Image format not supported (Facebook supports JPG, PNG, GIF, BMP)
- Image too large (Facebook max: 4MB for photos)
- SSL certificate issues on your storage URL

**Fix**:
- Test the image URL in a browser (incognito mode)
- Ensure the URL returns `200 OK` and the image loads
- Check image size and format

### Issue: Images still use localhost URL after configuring S3
**Cause**: Old environment variables cached or services not restarted

**Fix**:
```bash
# If using Railway:
railway restart

# If local development:
# Stop all services (Ctrl+C)
rm -rf .next  # Clear Next.js cache
pnpm dev
```

### Issue: "Access Denied" when uploading to S3
**Cause**: IAM permissions incorrect or bucket policy blocks public access

**Fix**:
1. Verify IAM user has `s3:PutObject` permission
2. Check bucket CORS configuration
3. Ensure bucket is not set to "Block all public access" if using public URLs

## Files Involved

- `apps/clients-service/src/lib/storage-public.ts` - Image storage logic
- `apps/social-service/src/platforms/meta.ts` - Facebook publishing logic (lines 169-200)
- `apps/social-service/src/workers/publishJobRunner.ts` - Publish job execution
- `apps/platform-service/src/routes/admin.ts` - Storage settings definition (lines 1243-1248)

## Related Documentation

- `PLATFORM_CONFIGURATION_GUIDE.md` - Section 4: Storage configuration
- [Meta Graph API - Photo Publishing](https://developers.facebook.com/docs/graph-api/reference/page/photos/)
- [AWS S3 Public Access](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)
- [Cloudflare R2 Documentation](https://developers.cloudflare.com/r2/)

## Quick Reference

### Environment Variables

```bash
# For cloud storage (S3/R2):
AWS_S3_BUCKET="your-bucket-name"
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."
AWS_REGION="us-east-1"
AWS_S3_PUBLIC_URL="https://your-bucket.s3.region.amazonaws.com"

# For local/tunnel (dev only):
NEXT_PUBLIC_APP_URL="https://your-tunnel-url.com"

# For production:
NEXT_PUBLIC_APP_URL="https://your-production-domain.com"
```

### Testing Storage Configuration

Create a test script `test-storage.js`:

```javascript
// Run with: node test-storage.js
const fs = require('fs');
const path = require('path');

// Check if storage is configured
const s3Bucket = process.env.AWS_S3_BUCKET;
const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;

console.log('Storage Configuration Check:');
console.log('-----------------------------');
console.log('S3 Bucket:', s3Bucket || '❌ NOT CONFIGURED');
console.log('App URL:', appUrl || '❌ USING DEFAULT (http://localhost:3000)');
console.log('');

if (s3Bucket) {
  console.log('✅ Cloud storage configured - images will be publicly accessible');
} else if (appUrl && !appUrl.includes('localhost')) {
  console.log('⚠️  Local storage with public URL - ensure /uploads/* is accessible');
} else {
  console.log('❌ PROBLEM: Images will use localhost URLs - Facebook cannot access them');
  console.log('   Fix: Configure S3/R2 or set NEXT_PUBLIC_APP_URL to a public URL');
}
```

Run with:
```bash
cd /Users/sabuj/Desktop/Social\ media\ manager-SabuJi/Sabuji
node test-storage.js
```
