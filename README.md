# Studyflash Support Platform

Internal support tool that turns incoming emails into tickets, enriches them with user context, and offers AI-assisted triage and replies.

## Excalidraw schemes

[System Architecture](https://excalidraw.com/#json=Ta2cb3mt9Wr-y4jlO-C4B,X7LfKzQW4i4DQhaR6_28GQ)
[Process Flows](https://excalidraw.com/#json=PdmL_0sCc0FLwiGJ67bAV,duISxSgn9pjQCWSjHL61rA)

## Setup

```bash
docker compose up -d      # start postgres
npm install
npm run setup              # run migrations + seed data
npm run dev                # http://localhost:3000
```

Copy `.env.example` to `.env` and fill in values. The app works without Outlook/OpenAI keys — those features just won't be available.

## Stack

- **Next.js 14** (App Router) — frontend + API in one app, keeps things simple for an internal tool
- **PostgreSQL + Prisma** — relational data (tickets, messages, assignments), type-safe queries
- **Microsoft Graph API** — Outlook integration via webhooks + manual sync fallback
- **OpenAI (gpt-4o-mini)** — categorization, language detection, reply drafts (on-demand, not automatic)
- **Tailwind CSS** — styling
- **Docker Compose** — local Postgres instance

## Scripts

| Script | What it does |
|--------|-------------|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run setup` | DB setup + seed |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:push` | Push schema changes |
| `npm run db:seed` | Seed sample tickets |
| `npm run db:studio` | Prisma Studio (DB browser) |

## Notes

- No auth — internal tool, add SSO before deploying to prod
- AI runs on-demand (click "AI Analyze"), not automatically on every ticket
- Sentry/PostHog enrichment works with valid API keys; user DB enrichment is stubbed (depends on Studyflash schema)
- No real-time updates yet — list refreshes on filter change
