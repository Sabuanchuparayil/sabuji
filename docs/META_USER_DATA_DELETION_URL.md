# Meta: User data deletion URL (Sabuji)

Meta requires a **Data deletion instructions URL** for apps that access user data (e.g. Facebook Login, Instagram APIs).

## URL to enter in Meta Developer Console

Use your production marketing origin:

```text
https://www.sabujipro.com/data-deletion
```

(If you use another public host, replace the origin; the path is always `/data-deletion`.)

## Where to paste it

1. Open [Meta for Developers](https://developers.facebook.com/) → your app.
2. **Settings** → **Basic** (or **App settings**), or **Use cases** / **Permissions** depending on layout.
3. Find **User data deletion** / **Data deletion instructions URL**.
4. Save changes.

The live page is implemented at [`src/app/(marketing)/data-deletion/page.tsx`](../src/app/(marketing)/data-deletion/page.tsx) and explains:

- In-app deletion: **Settings → Delete account** (`/dashboard/settings`).
- Email fallback: **privacy@sabujipro.com**.

No code change is required when the canonical site origin (`CANONICAL_SITE_ORIGIN` in `@sabuji/shared`) matches your public domain.
