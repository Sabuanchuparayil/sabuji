# Social Media AI Platform

AI-powered social media management platform: discovery, strategy generation, content creation, and analytics.

## Tech stack

- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, React Query, Recharts
- **Backend:** Next.js API Routes, Prisma, PostgreSQL
- **Auth:** NextAuth.js v5 (Credentials)
- **AI:** Claude API (Anthropic)

## Prerequisites

- Node.js 18+
- PostgreSQL (e.g. [Supabase](https://supabase.com) free tier)
- [Claude API key](https://console.anthropic.com)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Environment variables

Copy the example env and fill in values:

```bash
cp env.example .env.local
```

Required for MVP:

- **DATABASE_URL** – PostgreSQL connection string (from Supabase or your DB host)
- **NEXTAUTH_URL** – `http://localhost:3000` (or your app URL)
- **NEXTAUTH_SECRET** – Random string, e.g. `openssl rand -hex 32`
- **CLAUDE_API_KEY** – From Anthropic console

Optional (for social integrations): Facebook, Twitter, Google, TikTok keys (see `env.example`).

### 3. Database

```bash
npx prisma generate
npx prisma db push
```

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project structure

- `src/app` – App Router pages and API routes
- `src/components` – Discovery chat, strategy display, content calendar
- `src/lib` – DB client, auth, AI content generator, form validation
- `prisma/schema.prisma` – Database schema

## Main flows

1. **Sign up / Login** – `/auth/signup`, `/auth/login`
2. **Create client** – Dashboard → Create New Client → form + discovery chat
3. **Discovery** – Answer 10 questions; data is saved and used for strategy
4. **Strategy** – After discovery, trigger strategy generation (POST `/api/clients/[id]/strategy`) with discovery data to generate and save strategy
5. **Content** – From client Content tab, “Generate content” calls Claude to create a post and saves it to the calendar
6. **Analytics** – Client → Analytics tab or `/dashboard/[clientId]/analytics` (uses performance metrics when available)

## Deployment

- Set `NEXTAUTH_URL` to your production URL
- Use a production PostgreSQL database
- Run `npx prisma db push` or migrations on the production DB
- Ensure all env vars are set in your host (Vercel, etc.)

## Git

Initialize and make an initial commit when ready:

```bash
git init
git add .
git commit -m "Initial commit: Social Media AI Platform"
```

## License

Private / MIT as needed.
