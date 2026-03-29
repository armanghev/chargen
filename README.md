# CharGen

CharGen is a web app for generating AI character sheets: a portrait image plus a name and personality traits, organized into **projects**. Users sign in with [Clerk](https://clerk.com), generate images with **Google Gemini** (and Imagen where configured), store files on **Cloudflare R2**, and persist metadata in **Neon Postgres** via **Drizzle ORM**.

Anonymous visitors see a marketing landing page; signed-in users use `/dashboard` and the generator.

## Stack

| Area | Technology |
|------|------------|
| Framework | [Next.js](https://nextjs.org) 16 (App Router), React 19 |
| Styling | Tailwind CSS 4 |
| Auth | `@clerk/nextjs` (see `proxy.ts` for public routes) |
| Database | Neon + Drizzle + `drizzle-kit` |
| AI | `@google/generative-ai` (`lib/gemini.ts`) |
| Storage | AWS S3 client → Cloudflare R2 (`lib/r2.ts`) |
| Toasts | `sonner` |

## Prerequisites

- [Node.js](https://nodejs.org) LTS
- [pnpm](https://pnpm.io) (version pinned in `package.json` via `packageManager`)

## Setup

```bash
pnpm install
cp .env.example .env.local
```

Fill `.env.local` with real values from the Clerk dashboard, Neon, Cloudflare R2, and Google AI Studio. See `.env.example` for every variable.

For local Clerk user sync, configure a webhook endpoint (e.g. via ngrok) pointing at `/api/webhooks/clerk` and set `CLERK_WEBHOOK_SECRET`.

## Commands

| Command | Purpose |
|---------|---------|
| `pnpm dev` | Development server |
| `pnpm build` | Production build |
| `pnpm start` | Run production server |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest (once) |
| `pnpm test:watch` | Vitest watch mode |
| `pnpm db:generate` | Generate Drizzle migrations from `db/schema.ts` |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:studio` | Drizzle Studio |

## Environment variables

Required and optional keys are documented in **`.env.example`**. In short:

- **Clerk** — publishable + secret keys, URLs, webhook secret.
- **`DATABASE_URL`** — Neon connection string.
- **R2** — account ID, credentials, bucket, public URL.
- **`GEMINI_API_KEY`** — Google Generative AI.
- **`REMOVE_BG_API_KEY`** — optional background removal.

## API access

Create **API keys** under **Settings → API keys** (`/settings/api-keys`). Keys are hashed in the database; you can scope them to all projects or selected projects. Use `Authorization: Bearer <token>` on `GET /api/characters` and `GET /api/characters/[id]`.

Optional integration tests can set `CHARGEN_TEST_API_KEY` and `RUN_API_INTEGRATION=1` (see `lib/__tests__/api.test.ts`).

## Documentation

- Agent-oriented context: [`AGENTS.md`](./AGENTS.md)
- Product requirements: [`tasks/prd-character-generator.md`](./tasks/prd-character-generator.md)

## Deploy

Deploy to [Vercel](https://vercel.com) (or any Node host): set the same environment variables, run `pnpm build`, and register the Clerk webhook URL for production.
