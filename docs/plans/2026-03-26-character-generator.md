# CharGen Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Next.js app where authenticated users generate AI character sheets (image + name + traits) using Gemini, organize them into projects, and export/access them via download, API, or zip.

**Architecture:** App Router Next.js with Clerk for auth, Drizzle + Neon for data, Cloudflare R2 for image storage. Generation happens entirely server-side via server actions. The REST API is separately auth-gated with a global bearer token.

**Tech Stack:** Next.js 14+ (App Router), TypeScript, Clerk, Drizzle ORM, Neon PostgreSQL, Cloudflare R2 (`@aws-sdk/client-s3`), `@google/generative-ai`, `jszip`, Tailwind CSS, Vitest

---

## Task 1: Scaffold Next.js project

**Files:**
- Create: project root via `create-next-app`

**Step 1: Scaffold**

```bash
cd /Users/armanghevondyan/Desktop/vibecoding/chargen
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias="@/*" --yes
```

**Step 2: Install all dependencies at once**

```bash
npm install \
  @clerk/nextjs \
  drizzle-orm \
  @neondatabase/serverless \
  @aws-sdk/client-s3 \
  @google/generative-ai \
  jszip \
  sonner

npm install -D \
  drizzle-kit \
  vitest \
  @vitejs/plugin-react \
  vite-tsconfig-paths \
  dotenv
```

**Step 3: Verify dev starts**

```bash
npm run dev
```
Expected: server starts on `http://localhost:3000` with no errors.

**Step 4: Commit**

```bash
git init
git add .
git commit -m "chore: scaffold Next.js project with all dependencies"
```

---

## Task 2: Environment variables

**Files:**
- Create: `.env.local` (gitignored)
- Create: `.env.example`

**Step 1: Create `.env.example`**

```bash
# .env.example
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/projects
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/projects
CLERK_WEBHOOK_SECRET=whsec_...

# Neon PostgreSQL
DATABASE_URL=postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=chargen
R2_PUBLIC_URL=https://pub-xxx.r2.dev

# Gemini
GEMINI_API_KEY=

# Internal API
CHARGEN_API_KEY=
```

**Step 2: Copy to `.env.local` and fill in real values**

```bash
cp .env.example .env.local
# Now open .env.local and fill in real values from:
# - Clerk Dashboard: https://dashboard.clerk.com
# - Neon Console: https://console.neon.tech
# - Cloudflare R2: https://dash.cloudflare.com
# - Google AI Studio: https://aistudio.google.com
```

**Step 3: Add `.env.local` to `.gitignore`**

Verify `.gitignore` contains `.env.local` (create-next-app adds it by default).

**Step 4: Commit**

```bash
git add .env.example .gitignore
git commit -m "chore: add environment variable template"
```

---

## Task 3: Vitest config

**Files:**
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`

**Step 1: Create `vitest.config.ts`**

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
  },
})
```

**Step 2: Create `vitest.setup.ts`**

```typescript
// vitest.setup.ts
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })
```

**Step 3: Add test script to `package.json`**

In `package.json`, add to `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

**Step 4: Verify vitest runs**

```bash
npm test
```
Expected: "No test files found" — that's fine for now.

**Step 5: Commit**

```bash
git add vitest.config.ts vitest.setup.ts package.json
git commit -m "chore: configure vitest"
```

---

## Task 4: Drizzle schema + Neon connection

**Files:**
- Create: `src/db/schema.ts`
- Create: `src/db/index.ts`
- Create: `drizzle.config.ts`

**Step 1: Create `src/db/schema.ts`**

```typescript
// src/db/schema.ts
import {
  pgTable,
  text,
  timestamp,
  jsonb,
  uuid,
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

export const users = pgTable('users', {
  id: text('id').primaryKey(), // Clerk user ID
  email: text('email').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const characters = pgTable('characters', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  traits: jsonb('traits').$type<string[]>().notNull().default([]),
  promptUsed: text('prompt_used').notNull(),
  modelUsed: text('model_used').notNull(),
  imageUrl: text('image_url').notNull(),
  r2Key: text('r2_key').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
})

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  characters: many(characters),
}))

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  characters: many(characters),
}))

export const charactersRelations = relations(characters, ({ one }) => ({
  project: one(projects, { fields: [characters.projectId], references: [projects.id] }),
  user: one(users, { fields: [characters.userId], references: [users.id] }),
}))
```

**Step 2: Create `src/db/index.ts`**

```typescript
// src/db/index.ts
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'

const sql = neon(process.env.DATABASE_URL!)
export const db = drizzle(sql, { schema })

export * from './schema'
```

**Step 3: Create `drizzle.config.ts`**

```typescript
// drizzle.config.ts
import type { Config } from 'drizzle-kit'

export default {
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config
```

**Step 4: Add migrate script to `package.json`**

```json
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:studio": "drizzle-kit studio"
```

**Step 5: Typecheck**

```bash
npx tsc --noEmit
```
Expected: no errors.

**Step 6: Commit**

```bash
git add src/db/ drizzle.config.ts package.json
git commit -m "feat: add Drizzle schema and Neon connection"
```

---

## Task 5: Run database migration

**Files:**
- Generate: `drizzle/` migration folder

**Step 1: Generate migration**

```bash
npm run db:generate
```
Expected: creates `drizzle/0000_initial.sql` with CREATE TABLE statements.

**Step 2: Run migration against Neon**

```bash
npm run db:migrate
```
Expected: "Migration applied" for each table. If you see auth errors, verify `DATABASE_URL` in `.env.local`.

**Step 3: Commit migration files**

```bash
git add drizzle/
git commit -m "feat: add initial database migration"
```

---

## Task 6: Clerk middleware + auth layout

**Files:**
- Create: `src/middleware.ts`
- Create: `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`
- Create: `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`
- Create: `src/app/(auth)/layout.tsx`
- Modify: `src/app/layout.tsx`

**Step 1: Create `src/middleware.ts`**

```typescript
// src/middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isPublicRoute = createRouteMatcher([
  '/sign-in(.*)',
  '/sign-up(.*)',
  '/api/characters(.*)', // API uses its own bearer token auth
])

export default clerkMiddleware((auth, req) => {
  if (!isPublicRoute(req)) {
    auth().protect()
  }
})

export const config = {
  matcher: ['/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)', '/(api|trpc)(.*)'],
}
```

**Step 2: Wrap root layout with ClerkProvider**

Edit `src/app/layout.tsx`:

```typescript
// src/app/layout.tsx
import { ClerkProvider } from '@clerk/nextjs'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Toaster } from 'sonner'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'CharGen',
  description: 'AI Character Generator',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className={inter.className}>
          {children}
          <Toaster richColors />
        </body>
      </html>
    </ClerkProvider>
  )
}
```

**Step 3: Create auth layout `src/app/(auth)/layout.tsx`**

```typescript
// src/app/(auth)/layout.tsx
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-950">
      {children}
    </div>
  )
}
```

**Step 4: Create sign-in page `src/app/(auth)/sign-in/[[...sign-in]]/page.tsx`**

```typescript
// src/app/(auth)/sign-in/[[...sign-in]]/page.tsx
import { SignIn } from '@clerk/nextjs'

export default function SignInPage() {
  return <SignIn />
}
```

**Step 5: Create sign-up page `src/app/(auth)/sign-up/[[...sign-up]]/page.tsx`**

```typescript
// src/app/(auth)/sign-up/[[...sign-up]]/page.tsx
import { SignUp } from '@clerk/nextjs'

export default function SignUpPage() {
  return <SignUp />
}
```

**Step 6: Create root redirect `src/app/page.tsx`**

```typescript
// src/app/page.tsx
import { redirect } from 'next/navigation'
import { auth } from '@clerk/nextjs/server'

export default async function Home() {
  const { userId } = auth()
  if (userId) redirect('/projects')
  else redirect('/sign-in')
}
```

**Step 7: Typecheck**

```bash
npx tsc --noEmit
```

**Step 8: Verify in browser**

Start dev server, visit `http://localhost:3000` — should redirect to `/sign-in` and show Clerk sign-in UI.

**Step 9: Commit**

```bash
git add src/middleware.ts src/app/
git commit -m "feat: add Clerk auth with sign-in/sign-up pages"
```

---

## Task 7: User sync webhook

**Files:**
- Create: `src/app/api/webhooks/clerk/route.ts`

**Context:** Clerk fires a `user.created` webhook when a new user signs up. We upsert their ID + email into our `users` table so we can use it as a foreign key.

**Step 1: Install Svix (Clerk's webhook verification library)**

```bash
npm install svix
```

**Step 2: Create webhook handler**

```typescript
// src/app/api/webhooks/clerk/route.ts
import { headers } from 'next/headers'
import { WebhookEvent } from '@clerk/nextjs/server'
import { Webhook } from 'svix'
import { db, users } from '@/db'

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET
  if (!WEBHOOK_SECRET) return new Response('Missing webhook secret', { status: 500 })

  const headerPayload = headers()
  const svixId = headerPayload.get('svix-id')
  const svixTimestamp = headerPayload.get('svix-timestamp')
  const svixSignature = headerPayload.get('svix-signature')

  if (!svixId || !svixTimestamp || !svixSignature) {
    return new Response('Missing svix headers', { status: 400 })
  }

  const payload = await req.json()
  const body = JSON.stringify(payload)

  const wh = new Webhook(WEBHOOK_SECRET)
  let evt: WebhookEvent

  try {
    evt = wh.verify(body, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as WebhookEvent
  } catch {
    return new Response('Invalid signature', { status: 400 })
  }

  if (evt.type === 'user.created' || evt.type === 'user.updated') {
    const { id, email_addresses } = evt.data
    const email = email_addresses[0]?.email_address ?? ''
    await db.insert(users).values({ id, email }).onConflictDoUpdate({
      target: users.id,
      set: { email },
    })
  }

  return new Response('OK', { status: 200 })
}
```

**Step 3: Register webhook in Clerk Dashboard**

1. Go to Clerk Dashboard → Webhooks → Add Endpoint
2. URL: `https://your-vercel-url.vercel.app/api/webhooks/clerk` (or use ngrok for local testing)
3. Subscribe to events: `user.created`, `user.updated`
4. Copy the signing secret into `CLERK_WEBHOOK_SECRET` in `.env.local`

> **Local testing:** Run `npx ngrok http 3000` to get a public URL for local webhook testing.

**Step 4: Typecheck**

```bash
npx tsc --noEmit
```

**Step 5: Commit**

```bash
git add src/app/api/webhooks/ package.json package-lock.json
git commit -m "feat: add Clerk user sync webhook"
```

---

## Task 8: App layout + nav

**Files:**
- Create: `src/app/(app)/layout.tsx`
- Create: `src/components/nav.tsx`

**Step 1: Create nav component**

```typescript
// src/components/nav.tsx
import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'

export function Nav() {
  return (
    <nav className="border-b border-neutral-800 bg-neutral-950 px-6 py-3 flex items-center justify-between">
      <Link href="/projects" className="text-white font-semibold tracking-tight">
        CharGen
      </Link>
      <UserButton afterSignOutUrl="/sign-in" />
    </nav>
  )
}
```

**Step 2: Create app layout**

```typescript
// src/app/(app)/layout.tsx
import { Nav } from '@/components/nav'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <Nav />
      <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
    </div>
  )
}
```

**Step 3: Typecheck**

```bash
npx tsc --noEmit
```

**Step 4: Commit**

```bash
git add src/app/(app)/ src/components/nav.tsx
git commit -m "feat: add authenticated app layout and nav"
```

---

## Task 9: R2 utility

**Files:**
- Create: `src/lib/r2.ts`
- Create: `src/lib/__tests__/r2.test.ts`

**Step 1: Write the failing test**

```typescript
// src/lib/__tests__/r2.test.ts
import { describe, it, expect } from 'vitest'
import { getR2PublicUrl } from '../r2'

describe('getR2PublicUrl', () => {
  it('constructs public URL from R2 key', () => {
    process.env.R2_PUBLIC_URL = 'https://pub-abc.r2.dev'
    const url = getR2PublicUrl('characters/test-123.png')
    expect(url).toBe('https://pub-abc.r2.dev/characters/test-123.png')
  })
})
```

**Step 2: Run test to confirm it fails**

```bash
npm test src/lib/__tests__/r2.test.ts
```
Expected: FAIL — `getR2PublicUrl` not found.

**Step 3: Implement `src/lib/r2.ts`**

```typescript
// src/lib/r2.ts
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'

function getClient() {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  })
}

export function getR2PublicUrl(key: string): string {
  return `${process.env.R2_PUBLIC_URL}/${key}`
}

export async function uploadToR2(
  key: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const client = getClient()
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  )
  return getR2PublicUrl(key)
}

export async function deleteFromR2(key: string): Promise<void> {
  const client = getClient()
  await client.send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
    })
  )
}
```

**Step 4: Run test to confirm it passes**

```bash
npm test src/lib/__tests__/r2.test.ts
```
Expected: PASS.

**Step 5: Commit**

```bash
git add src/lib/r2.ts src/lib/__tests__/r2.test.ts
git commit -m "feat: add Cloudflare R2 upload/delete utilities"
```

---

## Task 10: Gemini text utility (prompt expansion + name/traits)

**Files:**
- Create: `src/lib/gemini.ts`
- Create: `src/lib/__tests__/gemini.test.ts`

**Step 1: Write failing tests**

```typescript
// src/lib/__tests__/gemini.test.ts
import { describe, it, expect } from 'vitest'
import { buildCharacterMetadata } from '../gemini'

describe('buildCharacterMetadata', () => {
  it('returns name, traits array, and expanded prompt from a description', async () => {
    const result = await buildCharacterMetadata(
      'a grumpy old wizard who loves cats'
    )
    expect(result).toHaveProperty('name')
    expect(result).toHaveProperty('traits')
    expect(result).toHaveProperty('imagePrompt')
    expect(Array.isArray(result.traits)).toBe(true)
    expect(result.traits.length).toBeGreaterThanOrEqual(3)
    expect(result.traits.length).toBeLessThanOrEqual(5)
    expect(typeof result.imagePrompt).toBe('string')
    expect(result.imagePrompt.length).toBeGreaterThan(50)
  }, 15000) // allow 15s for real API call
})
```

**Step 2: Run test to confirm it fails**

```bash
npm test src/lib/__tests__/gemini.test.ts
```
Expected: FAIL — `buildCharacterMetadata` not found.

**Step 3: Implement `src/lib/gemini.ts` (text portion)**

```typescript
// src/lib/gemini.ts
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export type CharacterMetadata = {
  name: string
  traits: string[]
  imagePrompt: string
}

export type GeneratedCharacter = {
  imageBuffer: Buffer
  mimeType: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
}

export const MODELS = {
  flash: 'gemini-2.5-flash-image',
  standard: 'imagen-4.0-generate-001',
  pro: 'gemini-3-pro-image-preview',
} as const

export type ModelKey = keyof typeof MODELS

const TEXT_MODEL = 'gemini-2.5-flash'

export async function buildCharacterMetadata(
  description: string
): Promise<CharacterMetadata> {
  const model = genAI.getGenerativeModel({ model: TEXT_MODEL })

  const prompt = `You are a character design assistant. Given a character description, return a JSON object with:
- "name": a fitting character name (first + last or single name)
- "traits": array of 3-5 personality trait words (e.g. "curious", "sarcastic", "loyal")
- "imagePrompt": a detailed image generation prompt (80-120 words) for a portrait of this character, emphasizing face, expression, lighting, art style. Style: digital art portrait, detailed, dramatic lighting, neutral background.

Character description: "${description}"

Respond ONLY with valid JSON, no markdown.`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()

  // Strip markdown code fences if present
  const json = text.replace(/^```json\n?/, '').replace(/\n?```$/, '')
  return JSON.parse(json) as CharacterMetadata
}
```

**Step 4: Run test**

```bash
npm test src/lib/__tests__/gemini.test.ts
```
Expected: PASS (makes a real API call).

**Step 5: Commit**

```bash
git add src/lib/gemini.ts src/lib/__tests__/gemini.test.ts
git commit -m "feat: add Gemini text utility for character metadata generation"
```

---

## Task 11: Gemini image generation utility

**Files:**
- Modify: `src/lib/gemini.ts`
- Modify: `src/lib/__tests__/gemini.test.ts`

**Step 1: Add failing test for image generation**

Append to `src/lib/__tests__/gemini.test.ts`:

```typescript
import { generateCharacterImage } from '../gemini'

describe('generateCharacterImage', () => {
  it('returns image buffer and mime type', async () => {
    const result = await generateCharacterImage(
      'A stoic female knight with silver hair and glowing blue eyes, digital art portrait, dramatic lighting',
      'flash'
    )
    expect(result.imageBuffer).toBeInstanceOf(Buffer)
    expect(result.imageBuffer.length).toBeGreaterThan(1000)
    expect(result.mimeType).toMatch(/^image\//)
  }, 30000)
})
```

**Step 2: Run to confirm fail**

```bash
npm test src/lib/__tests__/gemini.test.ts
```
Expected: FAIL — `generateCharacterImage` not found.

**Step 3: Add image generation to `src/lib/gemini.ts`**

Append to the existing file:

```typescript
export async function generateCharacterImage(
  imagePrompt: string,
  modelKey: ModelKey
): Promise<{ imageBuffer: Buffer; mimeType: string }> {
  const modelId = MODELS[modelKey]
  const model = genAI.getGenerativeModel({ model: modelId })

  const result = await model.generateContent([
    {
      text: `Generate a portrait image: ${imagePrompt}`,
    },
  ])

  const response = result.response
  const parts = response.candidates?.[0]?.content?.parts ?? []
  const imagePart = parts.find((p) => p.inlineData?.mimeType?.startsWith('image/'))

  if (!imagePart?.inlineData) {
    throw new Error(`No image returned by model ${modelId}. Check model ID is valid.`)
  }

  const imageBuffer = Buffer.from(imagePart.inlineData.data, 'base64')
  return { imageBuffer, mimeType: imagePart.inlineData.mimeType }
}

export async function generateCharacter(
  description: string,
  modelKey: ModelKey
): Promise<GeneratedCharacter> {
  const metadata = await buildCharacterMetadata(description)
  const { imageBuffer, mimeType } = await generateCharacterImage(
    metadata.imagePrompt,
    modelKey
  )
  return {
    imageBuffer,
    mimeType,
    name: metadata.name,
    traits: metadata.traits,
    promptUsed: metadata.imagePrompt,
    modelUsed: MODELS[modelKey],
  }
}

export async function generateCharacterAdvanced(
  imagePrompt: string,
  name: string,
  traits: string[],
  modelKey: ModelKey
): Promise<GeneratedCharacter> {
  const { imageBuffer, mimeType } = await generateCharacterImage(imagePrompt, modelKey)
  return {
    imageBuffer,
    mimeType,
    name,
    traits,
    promptUsed: imagePrompt,
    modelUsed: MODELS[modelKey],
  }
}
```

**Step 4: Run tests**

```bash
npm test src/lib/__tests__/gemini.test.ts
```
Expected: all PASS.

> **Note:** If image generation fails with a model ID error, check the Gemini API docs for the current model IDs and update `MODELS` in `src/lib/gemini.ts`. Preview model IDs rotate.

**Step 5: Commit**

```bash
git add src/lib/gemini.ts src/lib/__tests__/gemini.test.ts
git commit -m "feat: add Gemini image generation utility"
```

---

## Task 12: DB query helpers

**Files:**
- Create: `src/db/queries.ts`

**Step 1: Create `src/db/queries.ts`**

```typescript
// src/db/queries.ts
import { eq, and, desc } from 'drizzle-orm'
import { db, projects, characters, users } from './index'
import { sql } from 'drizzle-orm'

// --- Users ---

export async function upsertUser(id: string, email: string) {
  await db.insert(users).values({ id, email }).onConflictDoUpdate({
    target: users.id,
    set: { email },
  })
}

// --- Projects ---

export async function getProjectsByUser(userId: string) {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      description: projects.description,
      createdAt: projects.createdAt,
      characterCount: sql<number>`count(${characters.id})::int`,
    })
    .from(projects)
    .leftJoin(characters, eq(characters.projectId, projects.id))
    .where(eq(projects.userId, userId))
    .groupBy(projects.id)
    .orderBy(desc(projects.createdAt))
  return rows
}

export async function getProjectById(id: string, userId: string) {
  const [row] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
  return row ?? null
}

export async function createProject(userId: string, name: string, description?: string) {
  const [row] = await db
    .insert(projects)
    .values({ userId, name, description })
    .returning()
  return row
}

export async function deleteProject(id: string, userId: string) {
  await db
    .delete(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
}

// --- Characters ---

export async function getCharactersByProject(projectId: string, userId: string) {
  return db
    .select()
    .from(characters)
    .where(and(eq(characters.projectId, projectId), eq(characters.userId, userId)))
    .orderBy(desc(characters.createdAt))
}

export async function getCharacterById(id: string, userId: string) {
  const [row] = await db
    .select()
    .from(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  return row ?? null
}

export async function createCharacter(data: {
  projectId: string
  userId: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
  imageUrl: string
  r2Key: string
}) {
  const [row] = await db.insert(characters).values(data).returning()
  return row
}

export async function deleteCharacter(id: string, userId: string) {
  const [row] = await db
    .select({ r2Key: characters.r2Key })
    .from(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  if (!row) return null
  await db
    .delete(characters)
    .where(and(eq(characters.id, id), eq(characters.userId, userId)))
  return row
}

export async function getAllCharactersByUser(userId: string) {
  return db
    .select()
    .from(characters)
    .where(eq(characters.userId, userId))
    .orderBy(desc(characters.createdAt))
}
```

**Step 2: Typecheck**

```bash
npx tsc --noEmit
```

**Step 3: Commit**

```bash
git add src/db/queries.ts
git commit -m "feat: add database query helpers"
```

---

## Task 13: Projects list page + create/delete server actions

**Files:**
- Create: `src/app/(app)/projects/page.tsx`
- Create: `src/app/(app)/projects/actions.ts`
- Create: `src/components/create-project-modal.tsx`
- Create: `src/components/project-card.tsx`
- Create: `src/components/delete-project-button.tsx`

**Step 1: Create server actions `src/app/(app)/projects/actions.ts`**

```typescript
// src/app/(app)/projects/actions.ts
'use server'
import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createProject, deleteProject, getCharactersByProject } from '@/db/queries'
import { deleteFromR2 } from '@/lib/r2'

export async function createProjectAction(formData: FormData) {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const name = formData.get('name') as string
  const description = formData.get('description') as string | undefined

  if (!name?.trim()) throw new Error('Project name is required')

  await createProject(userId, name.trim(), description?.trim() || undefined)
  revalidatePath('/projects')
}

export async function deleteProjectAction(projectId: string) {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  // Delete all R2 objects for characters in this project first
  const chars = await getCharactersByProject(projectId, userId)
  await Promise.all(chars.map((c) => deleteFromR2(c.r2Key)))

  // Delete project (cascades characters in DB)
  await deleteProject(projectId, userId)
  revalidatePath('/projects')
}
```

**Step 2: Create `src/components/project-card.tsx`**

```typescript
// src/components/project-card.tsx
import Link from 'next/link'
import { DeleteProjectButton } from './delete-project-button'

type Props = {
  id: string
  name: string
  description?: string | null
  characterCount: number
  createdAt: Date
}

export function ProjectCard({ id, name, description, characterCount, createdAt }: Props) {
  return (
    <div className="relative group bg-neutral-900 border border-neutral-800 rounded-lg p-5 hover:border-neutral-700 transition-colors">
      <Link href={`/projects/${id}`} className="block">
        <h3 className="font-semibold text-white text-lg mb-1">{name}</h3>
        {description && (
          <p className="text-neutral-400 text-sm mb-3 line-clamp-2">{description}</p>
        )}
        <div className="flex items-center gap-3 text-xs text-neutral-500">
          <span>{characterCount} character{characterCount !== 1 ? 's' : ''}</span>
          <span>·</span>
          <span>{new Date(createdAt).toLocaleDateString()}</span>
        </div>
      </Link>
      <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
        <DeleteProjectButton projectId={id} projectName={name} />
      </div>
    </div>
  )
}
```

**Step 3: Create `src/components/delete-project-button.tsx`**

```typescript
// src/components/delete-project-button.tsx
'use client'
import { deleteProjectAction } from '@/app/(app)/projects/actions'
import { toast } from 'sonner'

export function DeleteProjectButton({ projectId, projectName }: { projectId: string; projectName: string }) {
  async function handleDelete() {
    if (!confirm(`Delete "${projectName}" and all its characters? This cannot be undone.`)) return
    try {
      await deleteProjectAction(projectId)
      toast.success('Project deleted')
    } catch {
      toast.error('Failed to delete project')
    }
  }

  return (
    <button
      onClick={handleDelete}
      className="p-1.5 rounded text-neutral-500 hover:text-red-400 hover:bg-neutral-800 transition-colors"
      title="Delete project"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
      </svg>
    </button>
  )
}
```

**Step 4: Create `src/components/create-project-modal.tsx`**

```typescript
// src/components/create-project-modal.tsx
'use client'
import { useState } from 'react'
import { createProjectAction } from '@/app/(app)/projects/actions'
import { toast } from 'sonner'

export function CreateProjectModal() {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setPending(true)
    try {
      await createProjectAction(new FormData(e.currentTarget))
      toast.success('Project created')
      setOpen(false)
    } catch {
      toast.error('Failed to create project')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
      >
        New Project
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setOpen(false)}>
          <div className="bg-neutral-900 border border-neutral-700 rounded-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-white mb-4">New Project</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-neutral-400 mb-1">Name *</label>
                <input
                  name="name"
                  required
                  autoFocus
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
                  placeholder="My AI Project"
                />
              </div>
              <div>
                <label className="block text-sm text-neutral-400 mb-1">Description</label>
                <textarea
                  name="description"
                  rows={2}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500 resize-none"
                  placeholder="Optional description"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={pending} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                  {pending ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
```

**Step 5: Create `src/app/(app)/projects/page.tsx`**

```typescript
// src/app/(app)/projects/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getProjectsByUser } from '@/db/queries'
import { ProjectCard } from '@/components/project-card'
import { CreateProjectModal } from '@/components/create-project-modal'

export default async function ProjectsPage() {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const projects = await getProjectsByUser(userId)

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Projects</h1>
          <p className="text-neutral-400 text-sm mt-1">Organize your AI characters by project</p>
        </div>
        <CreateProjectModal />
      </div>

      {projects.length === 0 ? (
        <div className="text-center py-24 text-neutral-500">
          <p className="text-lg mb-2">No projects yet</p>
          <p className="text-sm">Create a project to start generating characters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              id={p.id}
              name={p.name}
              description={p.description}
              characterCount={p.characterCount}
              createdAt={p.createdAt}
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

**Step 6: Typecheck**

```bash
npx tsc --noEmit
```

**Step 7: Verify in browser**

Start dev server, sign in, verify `/projects` shows the grid with "New Project" button. Create a project and confirm it appears.

**Step 8: Commit**

```bash
git add src/app/(app)/projects/ src/components/
git commit -m "feat: add projects list page with create and delete"
```

---

## Task 14: Character generation server action

**Files:**
- Create: `src/app/(app)/projects/[id]/generate/actions.ts`

**Step 1: Create `src/app/(app)/projects/[id]/generate/actions.ts`**

```typescript
// src/app/(app)/projects/[id]/generate/actions.ts
'use server'
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { generateCharacter, generateCharacterAdvanced, ModelKey, MODELS } from '@/lib/gemini'
import { uploadToR2 } from '@/lib/r2'
import { createCharacter, getProjectById } from '@/db/queries'
import { revalidatePath } from 'next/cache'

export type GenerateResult = {
  imageUrl: string          // base64 data URL for preview (not yet saved to R2)
  imageBase64: string       // raw base64 for saving later
  mimeType: string
  name: string
  traits: string[]
  promptUsed: string
  modelUsed: string
}

export async function generateSimpleAction(
  projectId: string,
  description: string
): Promise<GenerateResult> {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const result = await generateCharacter(description, 'flash')

  return {
    imageUrl: `data:${result.mimeType};base64,${result.imageBuffer.toString('base64')}`,
    imageBase64: result.imageBuffer.toString('base64'),
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
  }
}

export async function generateAdvancedAction(
  projectId: string,
  imagePrompt: string,
  name: string,
  traitsRaw: string,
  modelKey: ModelKey
): Promise<GenerateResult> {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const traits = traitsRaw.split(',').map((t) => t.trim()).filter(Boolean)
  const result = await generateCharacterAdvanced(imagePrompt, name, traits, modelKey)

  return {
    imageUrl: `data:${result.mimeType};base64,${result.imageBuffer.toString('base64')}`,
    imageBase64: result.imageBuffer.toString('base64'),
    mimeType: result.mimeType,
    name: result.name,
    traits: result.traits,
    promptUsed: result.promptUsed,
    modelUsed: result.modelUsed,
  }
}

export async function saveCharacterAction(
  projectId: string,
  data: Omit<GenerateResult, 'imageUrl'>
): Promise<{ id: string }> {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(projectId, userId)
  if (!project) throw new Error('Project not found')

  const ext = data.mimeType.split('/')[1] ?? 'png'
  const r2Key = `characters/${userId}/${projectId}/${Date.now()}.${ext}`
  const imageBuffer = Buffer.from(data.imageBase64, 'base64')

  const imageUrl = await uploadToR2(r2Key, imageBuffer, data.mimeType)

  const character = await createCharacter({
    projectId,
    userId,
    name: data.name,
    traits: data.traits,
    promptUsed: data.promptUsed,
    modelUsed: data.modelUsed,
    imageUrl,
    r2Key,
  })

  revalidatePath(`/projects/${projectId}`)
  return { id: character.id }
}
```

**Step 2: Typecheck**

```bash
npx tsc --noEmit
```

**Step 3: Commit**

```bash
git add src/app/(app)/projects/
git commit -m "feat: add character generation server actions"
```

---

## Task 15: Generator page UI (simple + advanced modes)

**Files:**
- Create: `src/app/(app)/projects/[id]/generate/page.tsx`
- Create: `src/components/generator-form.tsx`
- Create: `src/components/character-result.tsx`

**Step 1: Create `src/components/character-result.tsx`**

```typescript
// src/components/character-result.tsx
'use client'
import Image from 'next/image'
import { useState } from 'react'
import { toast } from 'sonner'
import { saveCharacterAction, GenerateResult } from '@/app/(app)/projects/[id]/generate/actions'
import { useRouter } from 'next/navigation'

// Note: This component is used inline in the generator page —
// the import path must match the actual actions file location.

type Props = {
  result: GenerateResult
  projectId: string
}

export function CharacterResult({ result, projectId }: Props) {
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const router = useRouter()

  async function handleSave() {
    setSaving(true)
    try {
      const { id } = await saveCharacterAction(projectId, {
        imageBase64: result.imageBase64,
        mimeType: result.mimeType,
        name: result.name,
        traits: result.traits,
        promptUsed: result.promptUsed,
        modelUsed: result.modelUsed,
      })
      toast.success('Character saved!')
      setSaved(true)
      router.prefetch(`/projects/${projectId}`)
    } catch {
      toast.error('Failed to save character')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-square rounded-xl overflow-hidden bg-neutral-800">
        <img src={result.imageUrl} alt={result.name} className="w-full h-full object-cover" />
      </div>

      <div>
        <h2 className="text-xl font-bold text-white">{result.name}</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          {result.traits.map((t) => (
            <span key={t} className="px-2 py-0.5 bg-indigo-900/50 border border-indigo-700 text-indigo-300 rounded-full text-xs">
              {t}
            </span>
          ))}
        </div>
        <p className="text-xs text-neutral-500 mt-3 line-clamp-3">{result.promptUsed}</p>
      </div>

      <button
        onClick={handleSave}
        disabled={saving || saved}
        className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
      >
        {saved ? 'Saved ✓' : saving ? 'Saving…' : 'Save to Project'}
      </button>
    </div>
  )
}
```

**Step 2: Create `src/components/generator-form.tsx`**

```typescript
// src/components/generator-form.tsx
'use client'
import { useState } from 'react'
import { toast } from 'sonner'
import { generateSimpleAction, generateAdvancedAction, GenerateResult, ModelKey } from '@/app/(app)/projects/[id]/generate/actions'
import { CharacterResult } from './character-result'

const MODEL_OPTIONS: { key: ModelKey; label: string; description: string }[] = [
  { key: 'flash', label: 'Flash', description: 'Fast & cheap' },
  { key: 'standard', label: 'Standard', description: 'Balanced' },
  { key: 'pro', label: 'Pro', description: 'Highest quality' },
]

export function GeneratorForm({ projectId }: { projectId: string }) {
  const [mode, setMode] = useState<'simple' | 'advanced'>('simple')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<GenerateResult | null>(null)

  // Simple mode state
  const [description, setDescription] = useState('')

  // Advanced mode state
  const [imagePrompt, setImagePrompt] = useState('')
  const [charName, setCharName] = useState('')
  const [traitsRaw, setTraitsRaw] = useState('')
  const [modelKey, setModelKey] = useState<ModelKey>('flash')

  async function handleGenerate() {
    setLoading(true)
    setResult(null)
    try {
      let res: GenerateResult
      if (mode === 'simple') {
        if (!description.trim()) { toast.error('Enter a description'); return }
        res = await generateSimpleAction(projectId, description.trim())
      } else {
        if (!imagePrompt.trim() || !charName.trim()) { toast.error('Prompt and name are required'); return }
        res = await generateAdvancedAction(projectId, imagePrompt.trim(), charName.trim(), traitsRaw, modelKey)
      }
      setResult(res)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Left: Controls */}
      <div className="space-y-6">
        {/* Mode tabs */}
        <div className="flex bg-neutral-800 rounded-lg p-1 gap-1">
          {(['simple', 'advanced'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-colors capitalize ${
                mode === m ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {mode === 'simple' ? (
          <div className="space-y-3">
            <label className="block text-sm text-neutral-400">Describe your character</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500 resize-none"
              placeholder="A stoic elven archer with a mysterious past..."
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-neutral-400 mb-1">Image prompt</label>
              <textarea
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                rows={4}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500 resize-none"
                placeholder="Detailed portrait prompt..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-neutral-400 mb-1">Name</label>
                <input
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
                  placeholder="Aria Voss"
                />
              </div>
              <div>
                <label className="block text-sm text-neutral-400 mb-1">Traits (comma-separated)</label>
                <input
                  value={traitsRaw}
                  onChange={(e) => setTraitsRaw(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-indigo-500"
                  placeholder="brave, witty, loyal"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm text-neutral-400 mb-2">Model</label>
              <div className="grid grid-cols-3 gap-2">
                {MODEL_OPTIONS.map((m) => (
                  <button
                    key={m.key}
                    onClick={() => setModelKey(m.key)}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      modelKey === m.key
                        ? 'border-indigo-500 bg-indigo-900/30'
                        : 'border-neutral-700 hover:border-neutral-600'
                    }`}
                  >
                    <div className="text-sm font-medium text-white">{m.label}</div>
                    <div className="text-xs text-neutral-500">{m.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Generating…
            </>
          ) : (
            'Generate Character'
          )}
        </button>
      </div>

      {/* Right: Result */}
      <div>
        {result ? (
          <CharacterResult result={result} projectId={projectId} />
        ) : (
          <div className="aspect-square rounded-xl bg-neutral-900 border border-neutral-800 border-dashed flex items-center justify-center text-neutral-600 text-sm">
            Your character will appear here
          </div>
        )}
      </div>
    </div>
  )
}
```

**Step 3: Create `src/app/(app)/projects/[id]/generate/page.tsx`**

```typescript
// src/app/(app)/projects/[id]/generate/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { getProjectById } from '@/db/queries'
import { GeneratorForm } from '@/components/generator-form'

export default async function GeneratePage({ params }: { params: { id: string } }) {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const project = await getProjectById(params.id, userId)
  if (!project) notFound()

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-neutral-500 mb-6">
        <Link href="/projects" className="hover:text-white transition-colors">Projects</Link>
        <span>/</span>
        <Link href={`/projects/${project.id}`} className="hover:text-white transition-colors">{project.name}</Link>
        <span>/</span>
        <span className="text-neutral-300">Generate</span>
      </div>

      <h1 className="text-2xl font-bold text-white mb-8">Generate Character</h1>

      <GeneratorForm projectId={project.id} />
    </div>
  )
}
```

**Step 4: Typecheck**

```bash
npx tsc --noEmit
```

**Step 5: Verify in browser**

Navigate to `/projects/[id]/generate`. Verify simple mode generates a character, result panel shows image + name + traits, "Save to Project" works.

**Step 6: Commit**

```bash
git add src/app/(app)/projects/ src/components/
git commit -m "feat: add generator page with simple and advanced modes"
```

---

## Task 16: Project gallery page + trait filter

**Files:**
- Create: `src/app/(app)/projects/[id]/page.tsx`
- Create: `src/components/trait-filter.tsx`
- Create: `src/components/character-card.tsx`

**Step 1: Create `src/components/character-card.tsx`**

```typescript
// src/components/character-card.tsx
import Link from 'next/link'

type Props = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: Date
}

export function CharacterCard({ id, projectId, name, traits, imageUrl, createdAt }: Props) {
  return (
    <Link href={`/projects/${projectId}/characters/${id}`} className="group block bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden hover:border-neutral-700 transition-colors">
      <div className="aspect-square overflow-hidden bg-neutral-800">
        <img src={imageUrl} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
      </div>
      <div className="p-3">
        <h3 className="font-semibold text-white text-sm mb-2">{name}</h3>
        <div className="flex flex-wrap gap-1 mb-2">
          {traits.slice(0, 3).map((t) => (
            <span key={t} className="px-2 py-0.5 bg-neutral-800 text-neutral-400 rounded-full text-xs">{t}</span>
          ))}
          {traits.length > 3 && (
            <span className="px-2 py-0.5 text-neutral-600 text-xs">+{traits.length - 3}</span>
          )}
        </div>
        <p className="text-xs text-neutral-600">{new Date(createdAt).toLocaleDateString()}</p>
      </div>
    </Link>
  )
}
```

**Step 2: Create `src/components/trait-filter.tsx`**

```typescript
// src/components/trait-filter.tsx
'use client'
import { useState, useMemo } from 'react'
import { CharacterCard } from './character-card'

type Character = {
  id: string
  projectId: string
  name: string
  traits: string[]
  imageUrl: string
  createdAt: Date
}

export function TraitFilter({ characters, projectId }: { characters: Character[]; projectId: string }) {
  const [activeTraits, setActiveTraits] = useState<string[]>([])

  const allTraits = useMemo(() => {
    const set = new Set<string>()
    characters.forEach((c) => c.traits.forEach((t) => set.add(t)))
    return Array.from(set).sort()
  }, [characters])

  const filtered = useMemo(() => {
    if (activeTraits.length === 0) return characters
    return characters.filter((c) =>
      activeTraits.every((t) => c.traits.includes(t))
    )
  }, [characters, activeTraits])

  function toggleTrait(trait: string) {
    setActiveTraits((prev) =>
      prev.includes(trait) ? prev.filter((t) => t !== trait) : [...prev, trait]
    )
  }

  return (
    <div>
      {allTraits.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs text-neutral-500">Filter by trait:</span>
          {allTraits.map((t) => (
            <button
              key={t}
              onClick={() => toggleTrait(t)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                activeTraits.includes(t)
                  ? 'bg-indigo-600 text-white'
                  : 'bg-neutral-800 text-neutral-400 hover:text-white'
              }`}
            >
              {t}
              {activeTraits.includes(t) && <span className="ml-1">×</span>}
            </button>
          ))}
          {activeTraits.length > 0 && (
            <button onClick={() => setActiveTraits([])} className="text-xs text-neutral-500 hover:text-white transition-colors ml-1">
              Clear all
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="text-center py-12 text-neutral-500 text-sm">No characters match these traits</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filtered.map((c) => (
            <CharacterCard key={c.id} {...c} projectId={projectId} />
          ))}
        </div>
      )}
    </div>
  )
}
```

**Step 3: Create `src/app/(app)/projects/[id]/page.tsx`**

```typescript
// src/app/(app)/projects/[id]/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { getProjectById, getCharactersByProject } from '@/db/queries'
import { TraitFilter } from '@/components/trait-filter'

export default async function ProjectPage({ params }: { params: { id: string } }) {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const [project, characters] = await Promise.all([
    getProjectById(params.id, userId),
    getCharactersByProject(params.id, userId),
  ])

  if (!project) notFound()

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-neutral-500 mb-6">
        <Link href="/projects" className="hover:text-white transition-colors">Projects</Link>
        <span>/</span>
        <span className="text-neutral-300">{project.name}</span>
      </div>

      <div className="flex items-start justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">{project.name}</h1>
          {project.description && (
            <p className="text-neutral-400 text-sm mt-1">{project.description}</p>
          )}
        </div>
        <Link
          href={`/projects/${project.id}/generate`}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors"
        >
          Generate New
        </Link>
      </div>

      {characters.length === 0 ? (
        <div className="text-center py-24 text-neutral-500">
          <p className="text-lg mb-2">No characters yet</p>
          <Link href={`/projects/${project.id}/generate`} className="text-sm text-indigo-400 hover:text-indigo-300 transition-colors">
            Generate your first character →
          </Link>
        </div>
      ) : (
        <TraitFilter
          characters={characters.map((c) => ({ ...c, projectId: project.id }))}
          projectId={project.id}
        />
      )}
    </div>
  )
}
```

**Step 4: Typecheck**

```bash
npx tsc --noEmit
```

**Step 5: Verify in browser**

Navigate to a project with saved characters. Verify grid renders, trait filter appears, AND logic works.

**Step 6: Commit**

```bash
git add src/app/(app)/projects/ src/components/
git commit -m "feat: add project gallery page with trait filter"
```

---

## Task 17: Character detail page + delete

**Files:**
- Create: `src/app/(app)/projects/[id]/characters/[charId]/page.tsx`
- Create: `src/app/(app)/projects/[id]/characters/[charId]/actions.ts`
- Create: `src/components/character-actions.tsx`

**Step 1: Create delete action**

```typescript
// src/app/(app)/projects/[id]/characters/[charId]/actions.ts
'use server'
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { deleteCharacter } from '@/db/queries'
import { deleteFromR2 } from '@/lib/r2'

export async function deleteCharacterAction(charId: string, projectId: string) {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const deleted = await deleteCharacter(charId, userId)
  if (!deleted) throw new Error('Character not found or unauthorized')

  await deleteFromR2(deleted.r2Key)
  redirect(`/projects/${projectId}`)
}
```

**Step 2: Create `src/components/character-actions.tsx`**

```typescript
// src/components/character-actions.tsx
'use client'
import { toast } from 'sonner'
import { deleteCharacterAction } from '@/app/(app)/projects/[id]/characters/[charId]/actions'

type Props = {
  charId: string
  projectId: string
  imageUrl: string
  charName: string
}

export function CharacterActions({ charId, projectId, imageUrl, charName }: Props) {
  const apiUrl = `${window.location.origin}/api/characters/${charId}`

  async function copyApiUrl() {
    await navigator.clipboard.writeText(apiUrl)
    toast.success('API URL copied to clipboard')
  }

  async function handleDelete() {
    if (!confirm(`Delete "${charName}"? This cannot be undone.`)) return
    try {
      await deleteCharacterAction(charId, projectId)
    } catch {
      toast.error('Failed to delete character')
    }
  }

  return (
    <div className="space-y-2">
      <a
        href={imageUrl}
        download={`${charName}.png`}
        className="flex items-center gap-2 w-full px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        ↓ Download Image
      </a>
      <button
        onClick={copyApiUrl}
        className="flex items-center gap-2 w-full px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        ⎘ Copy API URL
      </button>
      <a
        href={`/api/characters/${charId}/export`}
        className="flex items-center gap-2 w-full px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-sm font-medium transition-colors"
      >
        ⬇ Export Pack (.zip)
      </a>
      <button
        onClick={handleDelete}
        className="flex items-center gap-2 w-full px-4 py-2 bg-red-950 hover:bg-red-900 border border-red-800 text-red-400 rounded-lg text-sm font-medium transition-colors mt-4"
      >
        Delete Character
      </button>
    </div>
  )
}
```

**Step 3: Create detail page**

```typescript
// src/app/(app)/projects/[id]/characters/[charId]/page.tsx
import { auth } from '@clerk/nextjs/server'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { getCharacterById, getProjectById } from '@/db/queries'
import { CharacterActions } from '@/components/character-actions'

export default async function CharacterDetailPage({
  params,
}: {
  params: { id: string; charId: string }
}) {
  const { userId } = auth()
  if (!userId) redirect('/sign-in')

  const [project, character] = await Promise.all([
    getProjectById(params.id, userId),
    getCharacterById(params.charId, userId),
  ])

  if (!project || !character) notFound()
  if (character.projectId !== project.id) notFound()

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-neutral-500 mb-6">
        <Link href="/projects" className="hover:text-white transition-colors">Projects</Link>
        <span>/</span>
        <Link href={`/projects/${project.id}`} className="hover:text-white transition-colors">{project.name}</Link>
        <span>/</span>
        <span className="text-neutral-300">{character.name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Image */}
        <div className="aspect-square rounded-2xl overflow-hidden bg-neutral-800">
          <img src={character.imageUrl} alt={character.name} className="w-full h-full object-cover" />
        </div>

        {/* Info + actions */}
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-white">{character.name}</h1>
            <div className="flex flex-wrap gap-2 mt-3">
              {(character.traits as string[]).map((t) => (
                <span key={t} className="px-3 py-1 bg-indigo-900/40 border border-indigo-700 text-indigo-300 rounded-full text-sm">
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-neutral-500 uppercase tracking-wide">Prompt used</p>
            <p className="text-sm text-neutral-400 bg-neutral-900 rounded-lg p-3">{character.promptUsed}</p>
          </div>

          <div className="flex gap-6 text-sm text-neutral-500">
            <div>
              <span className="text-neutral-600 text-xs uppercase tracking-wide block">Model</span>
              <span className="text-neutral-300">{character.modelUsed}</span>
            </div>
            <div>
              <span className="text-neutral-600 text-xs uppercase tracking-wide block">Created</span>
              <span className="text-neutral-300">{new Date(character.createdAt).toLocaleDateString()}</span>
            </div>
          </div>

          <CharacterActions
            charId={character.id}
            projectId={project.id}
            imageUrl={character.imageUrl}
            charName={character.name}
          />
        </div>
      </div>
    </div>
  )
}
```

**Step 4: Typecheck**

```bash
npx tsc --noEmit
```

**Step 5: Verify in browser**

Navigate to a character detail page. Verify image, traits, prompt display correctly. Test download, copy API URL (check toast), and delete (confirm redirects back to gallery).

**Step 6: Commit**

```bash
git add src/app/(app)/projects/ src/components/character-actions.tsx
git commit -m "feat: add character detail page with download, copy URL, export, and delete"
```

---

## Task 18: REST API routes

**Files:**
- Create: `src/app/api/characters/route.ts`
- Create: `src/app/api/characters/[id]/route.ts`
- Create: `src/lib/__tests__/api.test.ts`

**Step 1: Write failing tests**

```typescript
// src/lib/__tests__/api.test.ts
import { describe, it, expect } from 'vitest'

// These are integration tests — they hit the real API running locally.
// Run `npm run dev` before running these.
const BASE = 'http://localhost:3000'
const KEY = process.env.CHARGEN_API_KEY ?? ''

describe('GET /api/characters', () => {
  it('returns 401 without auth header', async () => {
    const res = await fetch(`${BASE}/api/characters`)
    expect(res.status).toBe(401)
  })

  it('returns 401 with wrong key', async () => {
    const res = await fetch(`${BASE}/api/characters`, {
      headers: { Authorization: 'Bearer wrong-key' },
    })
    expect(res.status).toBe(401)
  })

  it('returns 200 with correct key', async () => {
    const res = await fetch(`${BASE}/api/characters`, {
      headers: { Authorization: `Bearer ${KEY}` },
    })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(Array.isArray(body)).toBe(true)
  })
})

describe('GET /api/characters/[id]', () => {
  it('returns 404 for non-existent ID', async () => {
    const res = await fetch(`${BASE}/api/characters/00000000-0000-0000-0000-000000000000`, {
      headers: { Authorization: `Bearer ${KEY}` },
    })
    expect(res.status).toBe(404)
  })
})
```

**Step 2: Run to confirm fail (server must be running)**

```bash
npm run dev &
sleep 3
npm test src/lib/__tests__/api.test.ts
```
Expected: FAIL — routes don't exist yet.

**Step 3: Create `src/lib/api-auth.ts`**

```typescript
// src/lib/api-auth.ts
export function verifyApiKey(req: Request): boolean {
  const header = req.headers.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  return !!token && token === process.env.CHARGEN_API_KEY
}
```

**Step 4: Create `src/app/api/characters/route.ts`**

```typescript
// src/app/api/characters/route.ts
import { NextResponse } from 'next/server'
import { verifyApiKey } from '@/lib/api-auth'
import { db, characters } from '@/db'
import { desc } from 'drizzle-orm'

export async function GET(req: Request) {
  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const rows = await db
    .select({
      id: characters.id,
      name: characters.name,
      traits: characters.traits,
      imageUrl: characters.imageUrl,
      modelUsed: characters.modelUsed,
      projectId: characters.projectId,
      createdAt: characters.createdAt,
    })
    .from(characters)
    .orderBy(desc(characters.createdAt))

  return NextResponse.json(rows)
}
```

**Step 5: Create `src/app/api/characters/[id]/route.ts`**

```typescript
// src/app/api/characters/[id]/route.ts
import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { verifyApiKey } from '@/lib/api-auth'
import { db, characters } from '@/db'

export async function GET(req: Request, { params }: { params: { id: string } }) {
  if (!verifyApiKey(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [row] = await db
    .select({
      id: characters.id,
      name: characters.name,
      traits: characters.traits,
      imageUrl: characters.imageUrl,
      modelUsed: characters.modelUsed,
      projectId: characters.projectId,
      createdAt: characters.createdAt,
    })
    .from(characters)
    .where(eq(characters.id, params.id))

  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(row)
}
```

**Step 6: Run tests**

```bash
npm test src/lib/__tests__/api.test.ts
```
Expected: all PASS.

**Step 7: Commit**

```bash
git add src/app/api/characters/ src/lib/api-auth.ts src/lib/__tests__/api.test.ts
git commit -m "feat: add character REST API with bearer token auth"
```

---

## Task 19: Zip export route

**Files:**
- Create: `src/app/api/characters/[id]/export/route.ts`

**Step 1: Create the route**

```typescript
// src/app/api/characters/[id]/export/route.ts
import { auth } from '@clerk/nextjs/server'
import { eq, and } from 'drizzle-orm'
import JSZip from 'jszip'
import { db, characters } from '@/db'
import { verifyApiKey } from '@/lib/api-auth'

function slugify(str: string) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  // Accept either Clerk session or API key
  let character: typeof characters.$inferSelect | null = null

  if (verifyApiKey(req)) {
    const [row] = await db.select().from(characters).where(eq(characters.id, params.id))
    character = row ?? null
  } else {
    const { userId } = auth()
    if (!userId) return new Response('Unauthorized', { status: 401 })
    const [row] = await db
      .select()
      .from(characters)
      .where(and(eq(characters.id, params.id), eq(characters.userId, userId)))
    character = row ?? null
  }

  if (!character) return new Response('Not found', { status: 404 })

  // Fetch the image from R2
  const imageRes = await fetch(character.imageUrl)
  if (!imageRes.ok) return new Response('Image fetch failed', { status: 500 })
  const imageBuffer = await imageRes.arrayBuffer()

  // Build zip
  const zip = new JSZip()
  zip.file('portrait.png', imageBuffer)
  zip.file(
    'character.json',
    JSON.stringify(
      {
        name: character.name,
        traits: character.traits,
        prompt_used: character.promptUsed,
        model_used: character.modelUsed,
        created_at: character.createdAt,
      },
      null,
      2
    )
  )

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' })
  const filename = `character-${slugify(character.name)}-${character.id.slice(0, 8)}.zip`

  return new Response(zipBuffer, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
```

**Step 2: Typecheck**

```bash
npx tsc --noEmit
```

**Step 3: Verify manually**

Navigate to a character detail page and click "Export Pack". Verify the zip downloads and contains `portrait.png` and `character.json`.

**Step 4: Commit**

```bash
git add src/app/api/characters/
git commit -m "feat: add zip export route"
```

---

## Task 20: Vercel deployment

**Files:**
- No new files needed

**Step 1: Initialize git and push to GitHub**

```bash
git remote add origin https://github.com/YOUR_USERNAME/chargen.git
git push -u origin main
```

**Step 2: Create Vercel project**

1. Go to vercel.com → New Project → Import from GitHub
2. Select the `chargen` repository
3. Framework: Next.js (auto-detected)
4. Add all env vars from `.env.local` to Vercel project settings

**Step 3: Register Clerk webhook with Vercel URL**

1. In Clerk Dashboard → Webhooks → Add Endpoint
2. URL: `https://your-chargen.vercel.app/api/webhooks/clerk`
3. Subscribe to: `user.created`, `user.updated`
4. Copy the webhook secret → update `CLERK_WEBHOOK_SECRET` in Vercel env vars
5. Trigger a redeploy

**Step 4: Verify deployed app**

- Visit production URL → sign up → create project → generate and save a character
- Test API: `curl -H "Authorization: Bearer YOUR_KEY" https://your-chargen.vercel.app/api/characters`

**Step 5: Final commit**

```bash
git add .
git commit -m "chore: finalize deployment config"
```

---

## Final Typecheck + Test Run

```bash
npx tsc --noEmit
npm test
```

Expected: typecheck passes with 0 errors, all tests pass.

---

## Gemini Model ID Verification Reminder

Before running Task 11 (image generation), verify the model IDs are current:

```bash
# Check available models
curl -H "x-goog-api-key: $GEMINI_API_KEY" \
  "https://generativelanguage.googleapis.com/v1beta/models" | \
  grep -E '"name"' | grep -i "image\|imagen"
```

Update `MODELS` in `src/lib/gemini.ts` if any IDs have changed.
