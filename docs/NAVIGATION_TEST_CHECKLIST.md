# Navigation & Sign-Out Test Checklist

Use this checklist to verify menus and buttons work without unexpected sign-outs.

## Pre-requisites

- Log in as **Agency Partner** (non-platform-admin)
- Log in as **Platform Admin** (for admin section)
- Ensure backend services are running (auth, platform, clients)

---

## Agency Partner Dashboard

| # | Action | Expected | Pass? |
|---|--------|----------|-------|
| 1 | Click **Pulse Dashboard** | Stays on dashboard | |
| 2 | Click **Brands** | Shows client list | |
| 3 | Click **Add New Brand** | Opens New Brand form (no sign-out) | |
| 4 | Fill form, click **Create & start discovery** | Creates client, goes to discovery | |
| 5 | Click **Back to clients** | Returns to Brands list | |
| 6 | Click **Team Hub** (if visible) | Shows team page (no sign-out) | |
| 7 | Click **Credits & Plans** (if visible) | Shows usage page (no sign-out) | |
| 8 | Click **Settings** | Shows settings page | |
| 9 | Click **Sign out** | Signs out, goes to home | |

---

## Add New Brand Flow (Critical)

| # | Action | Expected | Pass? |
|---|--------|----------|-------|
| 1 | From Brands → **Add New Brand** | New Brand form loads | |
| 2 | From Dashboard (no brands) → **Add your first brand** | New Brand form loads | |
| 3 | From Brand detail (no strategy) → **Run discovery to generate strategy** | Discovery flow loads | |
| 4 | Submit New Brand form | Client created, discovery starts | |

---

## Platform Admin

| # | Action | Expected | Pass? |
|---|--------|----------|-------|
| 1 | Click **Glob Admin** (from dashboard) | Admin page loads (no sign-out) | |
| 2 | Click **Pulse Dashboard** (from admin) | Dashboard loads (no sign-out) | |
| 3 | Click **Partners** | Partners list | |
| 4 | Click **Plans** | Plans page | |
| 5 | Click **API Settings** | API Settings page | |
| 6 | Click **Roles & Permissions** | Roles page | |
| 7 | Click **Audit Logs** | Audit logs page | |
| 8 | Click **Sign out** | Signs out | |

---

## Brand Detail Page

| # | Action | Expected | Pass? |
|---|--------|----------|-------|
| 1 | Click a brand card | Brand detail loads | |
| 2 | Switch tabs (Overview, Strategy, Content, etc.) | Tab content loads | |
| 3 | Click **View full analytics dashboard** | Analytics page loads | |
| 4 | Click **Run discovery** (if no strategy) | Onboarding discovery loads | |

---

## Brand Portal (if applicable)

| # | Action | Expected | Pass? |
|---|--------|----------|-------|
| 1 | Go to /portal/login, sign in | Portal client list | |
| 2 | Click a client | Client portal dashboard | |
| 3 | Navigate tabs (Requirements, Social, Brand, etc.) | Tab content loads | |

---

## Fixes Applied (for reference)

- **Onboarding layout**: Redirect to `/dashboard` (not login) when session null
- **Team layout**: Redirect to `/dashboard` when session null
- **Admin layout**: Redirect to `/dashboard` when session null
- **Add New Brand links**: Use `<a href>` (full page) for dashboard→onboarding
- **Run discovery link**: Use `<a href>` in client detail page
- **Admin↔Dashboard**: `fullPage: true` on Pulse Dashboard and Glob Admin sidebar items
