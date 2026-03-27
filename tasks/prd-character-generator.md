# PRD: AI Character Generator (CharGen)

## Introduction

CharGen is a Next.js web app for generating AI character "sheets" — a portrait image paired with a name and personality traits — using Google's Gemini image generation models. Characters are designed to give AI agents and projects a visual identity. Users authenticate, create projects to organize characters, and generate within those projects. The app offers both a quick one-sentence mode and an advanced mode with full prompt control and model selection. Images are stored in Cloudflare R2, metadata in PostgreSQL (Neon), deployed to Vercel.

---

## Confirmed Gemini Model IDs

| Tier | Model ID | Notes |
|------|----------|-------|
| Flash (fast/cheap) | `gemini-2.5-flash-image` | Native image gen, supports editing |
| Pro (high quality) | `gemini-3-pro-image-preview` | Advanced reasoning, studio quality |
| Imagen Fast | `imagen-4.0-fast-generate-001` | Text-to-image only, SynthID watermark |
| Imagen Standard | `imagen-4.0-generate-001` | Balanced speed/quality, SynthID watermark |
| Imagen Ultra | `imagen-4.0-ultra-generate-001` | Highest quality, SynthID watermark |

> **Note:** Verify these IDs against the Gemini API docs at implementation time — preview model IDs can change. The "nano/flash/pro" labels in the UI should map to Flash, Imagen Standard, and Pro respectively.

---

## Goals

- Authenticated users can sign up, sign in, and manage their own data
- Users organize characters into named projects
- Generate character sheets (image + name + traits) from natural language descriptions
- Support simple (one-sentence) and advanced (full prompt + model picker) generation modes
- Persist characters in a gallery scoped to a project
- Enable download, API access, and zip export for each character
- Use Cloudflare R2 for images, Neon PostgreSQL for metadata, deploy to Vercel

---

## User Stories

### US-001: Project scaffolding and data model
**Description:** As a developer, I need the Next.js app scaffolded with auth, database schema, and storage integration so all other stories can build on it.

**Acceptance Criteria:**
- [ ] Next.js 14+ App Router, TypeScript strict mode
- [ ] Clerk installed and configured for auth (`CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`)
- [ ] Neon PostgreSQL connected via `DATABASE_URL`
- [ ] Drizzle ORM configured with the following schema:
  - `users`: `id` (clerk user id), `email`, `created_at`
  - `projects`: `id`, `user_id` (FK → users), `name`, `description`, `created_at`
  - `characters`: `id`, `project_id` (FK → projects), `user_id` (FK → users), `name`, `traits` (jsonb array of strings), `prompt_used`, `model_used`, `image_url`, `r2_key`, `created_at`
- [ ] Drizzle migration runs successfully against Neon
- [ ] Cloudflare R2 client configured (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`)
- [ ] Gemini SDK installed (`GEMINI_API_KEY`)
- [ ] `.env.example` documents all required env vars
- [ ] `npm run dev` starts without errors
- [ ] Typecheck passes

### US-002: Authentication (sign up, sign in, sign out)
**Description:** As a user, I want to create an account and sign in so my projects and characters are private to me.

**Acceptance Criteria:**
- [ ] Clerk `<SignIn />` and `<SignUp />` pages at `/sign-in` and `/sign-up`
- [ ] Middleware protects all routes except `/sign-in`, `/sign-up`, and public API routes
- [ ] Authenticated user's name/avatar shown in the nav with a sign-out option
- [ ] On first sign-in, user row is upserted into the `users` table via a Clerk webhook or server action
- [ ] Unauthenticated users hitting protected routes are redirected to `/sign-in`
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-003: Project management (create, list, delete)
**Description:** As a user, I want to create named projects to organize my characters by use case or AI system.

**Acceptance Criteria:**
- [ ] `/projects` is the post-login home page — shows a grid of the user's projects
- [ ] "New Project" button opens a modal with name (required) and description (optional) fields
- [ ] Creating a project inserts a row scoped to the authenticated user
- [ ] Each project card shows: name, description, character count, creation date
- [ ] Clicking a project card navigates to `/projects/[id]`
- [ ] Project cards have a delete option (confirmation dialog); deletes project and all its characters + R2 objects
- [ ] Empty state with a prompt to create the first project
- [ ] Users can only see and interact with their own projects (enforced server-side)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-004: Simple generation mode
**Description:** As a user, I want to describe a character in one sentence and instantly get a generated character sheet.

**Acceptance Criteria:**
- [ ] Generator page at `/projects/[id]/generate`
- [ ] Single text input: "Describe your character in one sentence"
- [ ] App auto-expands the description into a detailed image prompt via Gemini text call
- [ ] App auto-generates a character name and 3–5 personality traits via Gemini text call
- [ ] Default model is `gemini-2.5-flash-image` (Flash)
- [ ] Loading state (spinner/skeleton) during generation
- [ ] Result panel shows: generated image, name, traits as pill tags, prompt used
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-005: Advanced generation mode
**Description:** As a user, I want full control over the prompt and model to craft specific characters.

**Acceptance Criteria:**
- [ ] Toggle between "Simple" and "Advanced" tabs on the generator page
- [ ] Advanced mode fields: image prompt textarea, model selector, name input, traits input (comma-separated)
- [ ] Model selector options: Flash (`gemini-2.5-flash-image`), Standard (`imagen-4.0-generate-001`), Pro (`gemini-3-pro-image-preview`) — shown with human-readable labels
- [ ] Advanced mode submits the prompt as-is (no auto-expansion)
- [ ] Shares result panel with simple mode
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-006: Save character to project gallery
**Description:** As a user, I want to save a generated character into the current project so I can access it later.

**Acceptance Criteria:**
- [ ] "Save to Project" button appears after a successful generation
- [ ] Saving: uploads image buffer to Cloudflare R2, inserts character row into DB with `project_id` and `user_id`
- [ ] Toast confirmation on success
- [ ] Saved character immediately visible if user navigates to the project gallery
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-007: Project gallery page
**Description:** As a user, I want to browse all characters in a project so I can find and reuse them.

**Acceptance Criteria:**
- [ ] `/projects/[id]` shows project name, description, and a character grid
- [ ] Each character card: portrait thumbnail, name, traits tags, creation date
- [ ] Sorted newest-first
- [ ] Trait filter bar above the grid — clicking a trait pill filters the grid to characters that include that trait
- [ ] Active trait filters shown as removable chips; multiple traits are ANDed (character must have all selected traits)
- [ ] "Clear filters" button resets to show all characters
- [ ] Filtered empty state: "No characters match these traits"
- [ ] Empty state (no characters at all) with a "Generate a character" CTA linking to `/projects/[id]/generate`
- [ ] "Generate New" button in the page header
- [ ] Clicking a card navigates to `/projects/[id]/characters/[charId]`
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-008: Character detail page
**Description:** As a user, I want to view a character's full details and access all export options from one place.

**Acceptance Criteria:**
- [ ] `/projects/[id]/characters/[charId]` shows: full-size image, name, traits, prompt used, model used, creation date
- [ ] Three action buttons: "Download Image", "Copy API URL", "Export Pack"
  - Download Image: triggers direct download of the image
  - Copy API URL: copies `GET /api/characters/[charId]` to clipboard with toast
  - Export Pack: triggers zip download (see US-010)
- [ ] Delete button with confirmation dialog — deletes DB row and R2 object, redirects back to project gallery
- [ ] Only the owning user can view/delete (403 for others)
- [ ] Typecheck passes
- [ ] Verify in browser using dev-browser skill

### US-009: Character REST API
**Description:** As a developer integrating CharGen into another project, I want a simple API to fetch character data programmatically.

**Acceptance Criteria:**
- [ ] `GET /api/characters` returns JSON array of all characters across all projects (requires `Authorization: Bearer <key>` header matching the `CHARGEN_API_KEY` env var — single global key, never exposed in UI)
- [ ] `GET /api/characters/[id]` returns single character JSON or 404
- [ ] Response shape: `{ id, name, traits, image_url, model_used, project_id, created_at }`
- [ ] `image_url` is the public Cloudflare R2 URL
- [ ] Proper HTTP status codes (200, 404, 401, 500)
- [ ] Typecheck passes

### US-010: Export character as zip pack
**Description:** As a user, I want to download a character as a zip with image and metadata to drop into another project.

**Acceptance Criteria:**
- [ ] `GET /api/characters/[id]/export` streams a `.zip` download (auth-gated)
- [ ] Zip contains: `portrait.png`, `character.json` (`{ name, traits, prompt_used, model_used, created_at }`)
- [ ] Zip filename: `character-[slugified-name]-[id].zip`
- [ ] Typecheck passes

---

## Functional Requirements

- FR-1: Clerk handles all authentication; session enforced via Next.js middleware
- FR-2: All data (projects, characters) is scoped to the authenticated user
- FR-3: Generate character images using Gemini/Imagen SDK server-side
- FR-4: Simple mode auto-expands description into image prompt + generates name/traits via Gemini text
- FR-5: Advanced mode accepts raw prompt + explicit model selection
- FR-6: Generated images uploaded to Cloudflare R2 on save; served via public R2 URL
- FR-7: Character metadata stored in Neon PostgreSQL via Drizzle ORM
- FR-8: Gallery scoped to a project, sorted newest-first, filterable by traits (AND logic)
- FR-9: REST API returns character JSON; authenticated via single global `CHARGEN_API_KEY` (Bearer token), never exposed in UI
- FR-10: Zip export packages `portrait.png` + `character.json`
- FR-11: Deleting a project cascades to delete all characters and their R2 objects
- FR-12: All API keys and secrets server-side only — never exposed to the client

---

## Non-Goals (Out of Scope for v1)

- Character editing after creation (name/traits immutable after save)
- Multiple images per character or pose sheets
- Public sharing of characters via URL
- Team/organization workspaces (single-user per account only)
- Rate limiting or usage quotas per user
- Prompt history or generation undo/redo
- Mobile-optimized layout (internal tool, desktop-first)

---

## Design Considerations

- Post-login landing: `/projects` grid with "New Project" CTA
- Generator page: two-panel layout — left = controls/tabs, right = result preview
- Dark or neutral tone fits the "AI identity" use case
- Character traits displayed as small pill/badge tags throughout
- Consistent project context shown in breadcrumb: Projects > [Project Name] > Character

---

## Technical Considerations

- **Framework:** Next.js 14+ App Router, TypeScript strict mode
- **Auth:** Clerk — use `@clerk/nextjs`, protect routes via `middleware.ts`
- **Database:** Neon PostgreSQL + Drizzle ORM
- **Storage:** Cloudflare R2 via `@aws-sdk/client-s3` (S3-compatible)
- **Gemini SDK:** `@google/generative-ai` — see confirmed model IDs table above
- **Zip generation:** `jszip` for in-memory zip streaming
- **Deployment:** Vercel — set all env vars in Vercel project settings
- **Image flow:** Gemini returns base64 or binary → decode → upload buffer to R2 → store public URL in DB
- **Cascade delete:** Implement at application layer (delete R2 objects before DB rows) since R2 has no DB-level cascade

---

## Success Metrics

- Generate a character in under 10 seconds (Flash model)
- Project gallery loads under 1 second for up to 100 characters
- Zip export downloads within 3 seconds
- Zero client-side exposure of API keys (verified via browser network tab)
- Auth redirect works correctly for unauthenticated users

---

## Resolved Decisions

- Gallery trait filtering: **included in v1** (AND logic, multi-select trait pills)
- Project name uniqueness: **duplicates allowed** per user
- API key model: **single global `CHARGEN_API_KEY`**, server-side only, never shown in UI
- Project delete confirmation: simple dialog (no name-typing required)
