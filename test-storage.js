// Storage Configuration Test
// Run with: node test-storage.js

const s3Bucket = process.env.AWS_S3_BUCKET;
const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;

console.log('\n' + '='.repeat(60));
console.log('📦 Storage Configuration Check');
console.log('='.repeat(60) + '\n');

console.log('Current Configuration:');
console.log('-----------------------------');
console.log('AWS_S3_BUCKET:', s3Bucket || '❌ NOT SET');
console.log('NEXT_PUBLIC_APP_URL:', appUrl || '❌ NOT SET (defaults to http://localhost:3000)');
console.log('');

console.log('Diagnosis:');
console.log('-----------------------------');

if (s3Bucket && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
  console.log('✅ GOOD: Cloud storage (S3/R2) is configured');
  console.log('   Images will be stored on:', s3Bucket);
  console.log('   Facebook CAN access these images\n');
} else if (appUrl && !appUrl.includes('localhost') && !appUrl.includes('127.0.0.1')) {
  console.log('⚠️  WARNING: Using local storage with public URL');
  console.log('   Images stored in: public/uploads/');
  console.log('   Images served at:', appUrl + '/uploads/*');
  console.log('   Facebook might be able to access if:', appUrl, 'is publicly accessible');
  console.log('   ⚠️  This works for production but NOT recommended for scale\n');
} else {
  console.log('❌ PROBLEM: Images will use localhost URLs');
  console.log('   Current URL:', appUrl || 'http://localhost:3000');
  console.log('   Facebook CANNOT access localhost URLs');
  console.log('   This is why Facebook image publishing fails!\n');
  
  console.log('Solutions:');
  console.log('-----------------------------');
  console.log('1. RECOMMENDED: Configure cloud storage (S3 or Cloudflare R2)');
  console.log('   - Go to Admin → API Settings → File storage');
  console.log('   - Add: AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY');
  console.log('');
  console.log('2. DEVELOPMENT: Use a tunnel to expose localhost');
  console.log('   - Install: brew install cloudflared  (or ngrok)');
  console.log('   - Run: cloudflared tunnel --url http://localhost:3000');
  console.log('   - Add tunnel URL to .env: NEXT_PUBLIC_APP_URL="https://xxx.trycloudflare.com"');
  console.log('');
  console.log('3. PRODUCTION: Set your production URL');
  console.log('   - Add to .env: NEXT_PUBLIC_APP_URL="https://your-domain.com"');
  console.log('');
}

console.log('📖 Full documentation: FACEBOOK_IMAGE_PUBLISHING_FIX.md\n');
