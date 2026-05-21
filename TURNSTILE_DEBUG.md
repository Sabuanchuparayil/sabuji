# Debugging Cloudflare Turnstile Errors

## Problem
Getting Turnstile errors even though Cloudflare was removed from the codebase:
```
Uncaught TurnstileError: Invalid value for parameter "size", expected "compact", "flexible", or "normal", got "invisible".
```

## Verified: No Turnstile in Codebase
✅ No Turnstile references in any source files
✅ No external Cloudflare scripts in layouts
✅ No Turnstile environment variables
✅ Clean service worker (only caches static assets)
✅ CSP headers block external Cloudflare scripts

## Solutions

### 1. Clear Browser Cache & Hard Reload
**Chrome/Edge:**
1. Open DevTools (F12)
2. Right-click the refresh button
3. Select "Empty Cache and Hard Reload"

**Or manually:**
- Chrome: `chrome://settings/clearBrowserData`
- Choose "Cached images and files"
- Select "All time"
- Clear data

### 2. Clear Next.js Build Cache
```bash
# Delete Next.js cache
rm -rf .next

# Delete service worker cache (in browser)
# Open DevTools > Application > Storage > Clear site data

# Rebuild
pnpm install
pnpm dev
```

### 3. Unregister Service Worker
In browser DevTools:
1. Open DevTools (F12)
2. Go to Application tab
3. Click "Service Workers"
4. Click "Unregister" for all service workers
5. Refresh page

### 4. Check for Browser Extensions
Try loading the page in **Incognito/Private mode** (extensions disabled):
- If it works in incognito → Browser extension is the cause
- Likely culprits: Privacy Badger, uBlock Origin, or security extensions

### 5. Check Network Level Cloudflare
```bash
# Check if your domain is behind Cloudflare DNS
nslookup yourdomain.com

# Check HTTP headers for Cloudflare
curl -I https://yourdomain.com | grep -i cloudflare
```

If you see Cloudflare headers (`cf-ray`, `cf-cache-status`), your hosting provider has Cloudflare enabled at the network level, independent of your code.

### 6. Clear localStorage & sessionStorage
In browser console:
```javascript
localStorage.clear();
sessionStorage.clear();
location.reload();
```

### 7. Check if Script is Being Injected
In browser DevTools Console, run:
```javascript
// Check for Turnstile scripts
document.querySelectorAll('script').forEach(script => {
  if (script.src.includes('cloudflare') || script.src.includes('turnstile')) {
    console.log('Found Cloudflare script:', script.src);
    console.log('Parent element:', script.parentElement);
  }
});

// Check for Turnstile widgets
document.querySelectorAll('.cf-turnstile, [data-sitekey]').forEach(el => {
  console.log('Found Turnstile widget:', el);
});
```

## Immediate Fix

If you need to fix this immediately, you can add a script to prevent Turnstile from initializing:

```javascript
// Add to src/app/(marketing)/pulse-scan/page.tsx in useEffect
useEffect(() => {
  // Block Turnstile if it somehow gets injected
  if (window.turnstile) {
    delete window.turnstile;
  }
}, []);
```

## Final Check
Run the scan in:
1. ✅ Incognito mode (no extensions)
2. ✅ Different browser (Firefox, Safari)
3. ✅ Different device/network

If it works in any of these, you've identified the source.
