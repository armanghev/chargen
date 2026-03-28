# Dashboard Phase 4 — Bottom composer (retire `/projects/[id]/generate`)

**Goal:** Remove the dedicated `app/(app)/projects/[id]/generate` route and embed **character generation** in the project dashboard as a **bottom-fixed, chat-style composer**, preserving **feature parity** with the current `GeneratorForm` (simple vs advanced, styles, references, models, remove-bg preview path).

**Architecture:** **Colocate** server actions with the project segment (`app/(app)/projects/[id]/actions.ts`) by **moving** the existing logic from `generate/actions.ts` unchanged (same auth, R2 upload, `revalidatePath`, validation). Replace `generate/page.tsx` with a **permanent redirect** to `/projects/[id]` so bookmarks and external links keep working. Refactor **`components/generator-form.tsx`** so the same field logic can render in two layouts: the legacy **two-column** layout is no longer used in-app after this phase, but extracting **inner field groups** (or a `layout` prop) keeps tests and mental model clear. The project dashboard page becomes a **column flex**: **scrollable gallery** (`flex-1 min-h-0 overflow-y-auto`) and **non-scrolling composer** (`shrink-0 border-t`, safe-area padding). On successful generation, call **`router.refresh()`** after the server action resolves so `ProjectCharacterGallery` receives fresh server props without a full navigation. **`proxy.ts`** stays unchanged (generate was never a public exception).

**Tech Stack:** Next.js 16 App Router (`permanentRedirect`, Server Actions, `revalidatePath`), React 19, TypeScript, Tailwind CSS 4, Clerk, `sonner`, Vitest where applicable

**Spec reference:** `tasks/dashboard-ui-redesign.md` (Phase 4), `tasks/prd-dashboard-ui-redesign.md`

---

## Prerequisites

- Phases **1–3** complete: `app/(app)/projects/layout.tsx` + `ProjectsSidebar`, `ProjectCharacterGallery` + search/trait filters, project page at `app/(app)/projects/[id]/page.tsx` loads characters server-side.

---

## File map (create / modify / delete)

| File | Responsibility |
|------|----------------|
| `app/(app)/projects/[id]/actions.ts` | **Create:** move entire contents from `generate/actions.ts` (same exports: `generateSimpleAction`, `generateAdvancedAction`, types, helpers). |
| `app/(app)/projects/[id]/generate/actions.ts` | **Delete** after imports point to `../actions` or `[id]/actions.ts`. |
| `app/(app)/projects/[id]/generate/page.tsx` | **Replace** with async server component that `permanentRedirect(\`/projects/${id}\`)` (308). |
| `components/generator-form.tsx` | **Modify:** update imports to `@/app/(app)/projects/[id]/actions`; restructure markup for **dashboard** bottom composer (sticky/fixed region, expandable advanced, optional compact result). |
| `components/character-result.tsx` | **Modify:** import `GenerateResult` from `@/app/(app)/projects/[id]/actions`. |
| `app/(app)/projects/[id]/page.tsx` | **Modify:** remove header **Generate New** link; wrap gallery + composer in **flex column** with scroll containment; render composer with `removeBgEnabled={Boolean(process.env.REMOVE_BG_API_KEY)}`. |
| `components/project-gallery-empty.tsx` | **Modify:** remove navigation to `/projects/.../generate`; use **scroll-into-view** / **focus** on composer (e.g. `id="project-generation-composer"` + `scroll-margin`) or a button that focuses the prompt field via callback/ref from parent. |
| `next.config.ts` | **Optional:** add `redirects()` entry `/projects/:id/generate` → `/projects/:id` if you want a **config-level** guarantee in addition to the route redirect (either/or is fine; avoid duplicate maintenance if both stay in sync). |
| `proxy.ts` | **No change** expected. |

**Optional extractions (YAGNI unless `generator-form.tsx` exceeds ~400 lines after edits):** `components/generation-style-section.tsx`, `components/reference-images-block.tsx` — only if the single file becomes hard to navigate.

---

### Task 1: Move generation server actions next to `[id]`

**Files:**
- Create: `app/(app)/projects/[id]/actions.ts`
- Delete: `app/(app)/projects/[id]/generate/actions.ts`
- Modify: `components/generator-form.tsx` (import path)
- Modify: `components/character-result.tsx` (import path)

- [ ] **Step 1: Copy `generate/actions.ts` to `app/(app)/projects/[id]/actions.ts`**

Copy the file verbatim (including `'use server'`, imports, `revalidatePath(\`/projects/${projectId}\`)` calls).

- [ ] **Step 2: Update client imports**

In `components/generator-form.tsx`, change:

```ts
} from '@/app/(app)/projects/[id]/generate/actions'
```

to:

```ts
} from '@/app/(app)/projects/[id]/actions'
```

In `components/character-result.tsx`, change the `GenerateResult` import similarly.

- [ ] **Step 3: Delete** `app/(app)/projects/[id]/generate/actions.ts`

- [ ] **Step 4: Run** `pnpm lint` **and** `pnpm exec tsc --noEmit` (or `pnpm build` if that is the project’s typecheck gate)

Expected: no unresolved imports under `app/(app)/projects/[id]/generate/`.

- [ ] **Step 5: Commit**

```bash
git add app/\(app\)/projects/\[id\]/actions.ts app/\(app\)/projects/\[id\]/generate/actions.ts components/generator-form.tsx components/character-result.tsx
git commit -m "refactor: colocate project generation server actions under projects/[id]"
```

---

### Task 2: Permanent redirect from old `/generate` URL

**Files:**
- Modify: `app/(app)/projects/[id]/generate/page.tsx`

- [ ] **Step 1: Replace page body with redirect-only server component**

```tsx
import { auth } from '@clerk/nextjs/server'
import { notFound, permanentRedirect } from 'next/navigation'
import { getProjectById } from '@/db/queries'

export default async function GenerateRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { userId } = await auth()
  if (!userId) permanentRedirect('/sign-in')

  const { id } = await params
  const project = await getProjectById(id, userId)
  if (!project) notFound()

  permanentRedirect(`/projects/${project.id}`)
}
```

- [ ] **Step 2: Run** `pnpm lint`

- [ ] **Step 3: Manual check** — visit `/projects/<valid-id>/generate` in dev; expect **308** (or browser follow) to `/projects/<id>`.

- [ ] **Step 4: Commit**

```bash
git add 'app/(app)/projects/[id]/generate/page.tsx'
git commit -m "feat: redirect legacy project generate URL to dashboard"
```

---

### Task 3: Dashboard layout shell on project page (gallery scroll + composer slot)

**Files:**
- Modify: `app/(app)/projects/[id]/page.tsx`

- [ ] **Step 1: Restructure JSX to `flex flex-col` with min-height and scroll**

- Outer wrapper: `className="flex flex-col min-h-0 flex-1"` (adjust if parent flex chain requires `h-full` / `min-h-[calc(...)]` — the goal is **gallery scrolls**, composer does not steal viewport height from the whole app incorrectly).

- **Remove** the top-right `<Link href={.../generate}>Generate New</Link>`.

- Gallery block: wrap `ProjectGalleryEmpty` / `Suspense` + `ProjectCharacterGallery` in `div` with `className="flex-1 min-h-0 overflow-y-auto"` (add bottom padding if the fixed composer overlaps content, e.g. `pb-[theme(...)]`).

- [ ] **Step 2: Placeholder** for composer (empty `div` with border) to validate flex + scroll before wiring the full form.

- [ ] **Step 3: Run** `pnpm dev` — confirm long galleries scroll and header/title remain usable.

- [ ] **Step 4: Commit**

```bash
git add 'app/(app)/projects/[id]/page.tsx'
git commit -m "feat: project dashboard column layout for bottom composer"
```

---

### Task 4: Refactor `GeneratorForm` for bottom composer + refresh gallery

**Files:**
- Modify: `components/generator-form.tsx`
- Possibly modify: `app/(app)/projects/[id]/page.tsx` (pass new props)

- [ ] **Step 1: Add `useRouter` from `next/navigation`**

After a successful `generateSimpleAction` / `generateAdvancedAction`, call `router.refresh()` **before** or **after** `setResult` so the **gallery** updates from the server. Keep `setResult` for **CharacterResult** parity.

- [ ] **Step 2: Replace the full-page `grid lg:grid-cols-2` layout** with a **dashboard** structure:

  - **Composer region:** `border-t border-border bg-background/95 supports-[backdrop-filter]:backdrop-blur` (or solid `bg-background`) with safe-area `pb-[env(safe-area-inset-bottom)]`.
  - **Primary row:** prompt (`textarea` or single-line if you preserve minimum height) + **Generate** button aligned like a chat bar; loading state unchanged.
  - **Expandable “Advanced”:** use `<details>` / `Collapsible` (if the project already has a primitive) or a **toggle button** that shows the existing **Simple/Advanced** tabs and all fields currently in the left column.
  - **Result (`CharacterResult`):** keep visible **above** the sticky footer inside the composer column **or** in a compact **collapsible “Latest result”** panel — must remain reachable without navigating away. Ensure **remove background** still works.

- [ ] **Step 3: Accessibility**

  - Composer container: `id="project-generation-composer"` (or similar) for `scrollIntoView` from empty state.
  - Maintain labels / `aria-busy` on submit.

- [ ] **Step 4: Wire** `GeneratorForm` in `page.tsx` **below** the scrollable gallery, passing `projectId={project.id}` and `removeBgEnabled={Boolean(process.env.REMOVE_BG_API_KEY)}`.

- [ ] **Step 5: Run** `pnpm lint` **and** `pnpm test` (existing suite)

- [ ] **Step 6: Commit**

```bash
git add components/generator-form.tsx 'app/(app)/projects/[id]/page.tsx'
git commit -m "feat: embed generation composer in project dashboard with gallery refresh"
```

---

### Task 5: Empty state CTA without `/generate` link

**Files:**
- Modify: `components/project-gallery-empty.tsx`
- Modify: `app/(app)/projects/[id]/page.tsx` (if passing a ref callback or id)

- [ ] **Step 1: Remove** `href` to `/projects/${projectId}/generate`.

- [ ] **Step 2: Replace** with a **button** `type="button"` that calls `document.getElementById('project-generation-composer')?.scrollIntoView({ behavior: 'smooth', block: 'end' })` and then focuses the first prompt control if exposed (optional: pass `onOpenComposer` from parent via props).

- [ ] **Step 3: Commit**

```bash
git add components/project-gallery-empty.tsx 'app/(app)/projects/[id]/page.tsx'
git commit -m "fix: empty gallery CTA targets in-page composer"
```

---

### Task 6: Verification and dead-link sweep

**Files:**
- Search: repo for string `/generate` under `app/` and `components/`

- [ ] **Step 1: Ripgrep**

Run: `rg '/generate' app components --glob '*.tsx' --glob '*.ts'`

Expected: no user-facing links to `/projects/.../generate` except the redirect route itself.

- [ ] **Step 2: Run** `pnpm lint`, `pnpm test`, `pnpm build`

- [ ] **Step 3: Manual pass**

- Generate **simple** and **advanced** characters; confirm new cards appear **without** full page reload.
- Open old URL `/projects/<id>/generate`; lands on dashboard.
- Character detail links from cards still work.

- [ ] **Step 4: Final commit** (if any doc/string tweaks)

```bash
git add -A
git commit -m "chore: verify dashboard generation flow after generate route removal"
```

---

## Exit criteria (Phase 4)

- Navigating to **`/projects/[id]/generate`** ends on **`/projects/[id]`** with generation available **in-page**.
- **Generate New** header button is **gone**; empty state does **not** depend on the old route.
- **Generation capabilities** match pre-phase behavior (modes, style, references, models, result actions).
- **New characters** show in **`ProjectCharacterGallery`** after success (server revalidation + `router.refresh()`).

---

## Deferred (not Phase 4)

- **Aspect ratio** UI and pipeline — Phase 5.
- **Mobile** composer ergonomics (full-screen sheet) — optional follow-up if Phase 1 sidebar TODOs remain.
