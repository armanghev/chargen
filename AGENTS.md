<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# CharGen — agent context

**CharGen** is an AI character generator: users manage **projects**, generate **characters** with Google Gemini (image + metadata), store images on **Cloudflare R2**, and persist data in **Neon Postgres** via **Drizzle ORM**. Authentication is **Clerk**; some HTTP APIs also accept **Bearer API keys** scoped per user/project.

## Stack

| Area | Choice |
|------|--------|
| Framework | Next.js **16.x** (App Router), React **19** |
| Styling | Tailwind CSS **4** (`app/globals.css`, PostCSS) |
| Auth | `@clerk/nextjs` — `ClerkProvider` in `app/layout.tsx`, route protection in `proxy.ts` |
| Database | Neon serverless + `drizzle-orm` + `drizzle-kit` |
| AI | `@google/generative-ai` (`lib/gemini.ts`) |
| Object storage | AWS S3 client → Cloudflare R2 (`lib/r2.ts`) |
| Toasts | `sonner` |

## Repository layout

- **`app/`** — Routes and route handlers. Grouped segments: `(app)` authenticated app UI, `(auth)` sign-in/up. **`app/api/`** — REST handlers (e.g. characters, Clerk webhooks).
- **`components/`** — UI (including `components/landing/` for marketing).
- **`db/`** — `schema.ts`, `queries.ts`, Neon+Drizzle client (`index.ts`).
- **`drizzle/`** — Generated SQL migrations (from `drizzle-kit`).
- **`lib/`** — Shared logic: `gemini.ts`, `r2.ts`, `api-auth.ts`, `ensure-clerk-user.ts`, tests under `lib/__tests__/`.
- **`public/`** — Static assets (e.g. `public/landing/`).
- **`proxy.ts`** — Clerk middleware (`clerkMiddleware`, public route matcher). Treat as the auth boundary for HTTP; adjust matchers when adding public routes or API exceptions.
- **Authenticated workspace** — Primary UI lives under **`app/(app)/dashboard/`** (sidebar + gallery + composer). Legacy **`/projects/**`** URLs redirect to **`/dashboard/**`** via `next.config.ts`.

Path alias: **`@/*`** → project root (`tsconfig.json`).

## Auth & API access

- **Session**: Clerk protects non-public routes via `proxy.ts`. Public patterns include `/`, `/sign-in`, `/sign-up`, `/api/webhooks`, and `/api/characters` (API implements its own checks: session and/or Bearer token — see route handlers and `lib/api-auth.ts`).
- **API keys**: User-issued keys are stored hashed (`user_api_keys`); resolution and project scope live in `lib/api-auth.ts`.
- **Clerk webhooks**: `app/api/webhooks/clerk/route.ts` — verifies Svix signatures with `CLERK_WEBHOOK_SECRET`, syncs users into `users`.

## Data model (high level)

Defined in `db/schema.ts`: **`users`** (Clerk id as PK), **`projects`**, **`characters`** (optional `parentCharacterId` for variants), **`user_api_keys`**, join table for key↔project scope. Use Drizzle types and relations already declared there.

## Environment variables (common)

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Neon connection string |
| `GEMINI_API_KEY` | Google Generative AI |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | R2 uploads and public URLs |
| `REMOVE_BG_API_KEY` | Optional; background removal when set |
| `CLERK_WEBHOOK_SECRET` | Clerk webhook verification |
| Clerk publishable/secret keys | Standard Clerk Next.js setup |

Tests may use `CHARGEN_TEST_API_KEY`, `RUN_API_INTEGRATION` (see `lib/__tests__/`).

## Commands

```bash
pnpm dev             # Next dev
pnpm build           # Production build
pnpm lint            # ESLint (eslint-config-next)
pnpm test            # Vitest (once)
pnpm test:watch      # Vitest watch
pnpm db:generate     # Drizzle migrations from schema
pnpm db:migrate      # Apply migrations
pnpm db:studio       # Drizzle Studio
```

## Conventions for changes

- **Server Actions**: Co-located as `actions.ts` next to pages where used (e.g. `app/(app)/dashboard/.../actions.ts`).
- **Server Actions body size**: `next.config.ts` sets `experimental.serverActions.bodySizeLimit` — large payloads must stay justified.
- **New routes**: If a page should be reachable without login, add it to the public matcher in `proxy.ts` (and ensure API routes enforce auth correctly).
- **Schema changes**: Edit `db/schema.ts`, run `db:generate`, review `drizzle/` output, then `db:migrate` in appropriate environments.
- **Lint**: Run `pnpm lint` before finishing substantive edits.

## Testing

- **Vitest** config: `vitest.config.ts`, setup `vitest.setup.ts`.
- Unit/integration tests live under `lib/__tests__/`. Gemini/R2/API tests may skip or require env — read each file’s guards.
