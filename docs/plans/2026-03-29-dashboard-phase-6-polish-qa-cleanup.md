# Dashboard Phase 6 — Polish, QA, and cleanup

**Goal:** Ship the dashboard redesign with **clean verification** (lint, tests, production build), **predictable keyboard behavior**, **clear loading and error feedback**, **no dead routes or stale links** to the old generate flow, and a **repeatable manual smoke checklist**.

**Architecture:** Treat polish as **small, verifiable edits** on top of Phases 1–5: run the standard toolchain first and fix regressions; then tighten **a11y and focus** where custom popovers and fixed UI compete with the sidebar and scroll regions; replace **placeholder loading copy** with lightweight skeleton UI where it materially helps perceived quality; **grep-driven cleanup** for orphaned imports and legacy path strings; **redirect chain** validation for `/projects/...` → `/dashboard/...` (see `next.config.ts`) plus in-app `permanentRedirect` from `/dashboard/[id]/generate`.

**Tech Stack:** Next.js 16 App Router, React 19, Vitest, ESLint (`pnpm lint`), `sonner`, Tailwind CSS 4

**Spec reference:** `tasks/dashboard-ui-redesign.md` (Phase 6)

---

## Prerequisites

- Phases **1–5** complete on branch `dashboard-ui-redesign`: `ProjectsLayoutShell` + sidebar, `ProjectCharacterGallery` + search/trait toolbar, bottom `GeneratorForm` on `app/(app)/dashboard/[id]/page.tsx`, aspect ratio wired through `lib/gemini.ts` and dashboard actions.
- Canonical workspace URLs are **`/dashboard`**, **`/dashboard/[id]`**, **`/dashboard/[id]/characters/[charId]`**; legacy **`/projects/**`** is rewritten by **`next.config.ts`** redirects.

---

## File map (likely touch)

| File | Responsibility |
|------|----------------|
| `app/(app)/dashboard/[id]/page.tsx` | Replace minimal Suspense fallback (“Loading gallery…”) with a **skeleton grid** aligned to `CharacterCard` / `GeneratingCharacterCard` layout (optional small component e.g. `components/gallery-loading-skeleton.tsx`). |
| `components/generator-form.tsx` | Confirm **submit** and **enhance** paths expose **disabled + busy** state (`aria-busy` on the composer section or primary control when `loading`); ensure **Escape** still clears `openPopover` (existing `keydown` listener). |
| `components/gallery-search-trait-toolbar.tsx` | Already closes trait popover on **Escape** — verify focus returns sensibly after close (optional `focus()` back to filter button). |
| `components/projects-sidebar.tsx` | Confirm **collapse** control has **`aria-controls` / `aria-expanded`** (already present); optional: first focusable in main column after navigation (browser default is usually sufficient). |
| `components/project-gallery-empty.tsx`, `components/dashboard-characters-explorer.tsx` | Grep for stale **`/generate`** or **`/projects/`** hrefs; align CTAs with **`#project-generation-composer`** / focus hooks already used in empty states. |
| `app/(app)/dashboard/[id]/generate/page.tsx` | Keep **`permanentRedirect(`/dashboard/${id}`)**; no UX links required here. |
| `next.config.ts` | No change unless redirect rules drift; **verify** `/projects/:path*` → `/dashboard/:path*` still covers bookmarked generate URLs. |
| `lib/__tests__/projects-path.test.ts` | Update only if pathname conventions change during polish. |
| `tasks/dashboard-ui-redesign.md`, repo-root `AGENTS.md` | **Optional:** refresh “baseline references” if they still describe `app/(app)/projects/...` after this branch’s route move—only if the team treats those files as living route docs. |

---

### Task 1: Baseline verification (lint, unit tests, build)

**Files:** repo-wide; fix failures in the files reported.

- [ ] **Step 1: Lint**

Run: `pnpm lint`

Expected: **0 errors** (warnings acceptable only if pre-existing and documented).

- [ ] **Step 2: Unit tests**

Run: `pnpm test`

Expected: **all tests pass** (skipped integration tests remain skipped without keys).

- [ ] **Step 3: Production build**

Run: `pnpm build`

Expected: **successful compile**; note any dynamic/route warnings and resolve if introduced by this branch.

- [ ] **Step 4: Commit** (if fixes were required)

```bash
git add -A
git commit -m "fix: resolve lint/test/build issues for dashboard polish"
```

---

### Task 2: Keyboard, focus order, and overlays

**Files:**
- Modify: `components/generator-form.tsx` (popover Escape / focus trap audit)
- Modify: `components/gallery-search-trait-toolbar.tsx` (optional return focus after popover close)
- Modify: `app/(app)/layout.tsx` or `components/nav.tsx` (optional **skip link** to main content — only if product wants it)

- [ ] **Step 1: Document intended tab order**

Expected flow: **top nav** (logo, API keys, user) → **sidebar** (collapse, “All characters”, project links) → **main** (search input, trait filter, character links) → **composer** (prompt, pills, submit). Verify with keyboard only on `/dashboard/[id]`.

- [ ] **Step 2: Escape closes layered UI**

With **generator** popovers open (`project` / `model` / `aspect` / `style` / `refs` / `character`), press **Escape** — expect `openPopover` cleared (existing listener ~lines 248–255 in `generator-form.tsx`). With **trait filter** popover open, **Escape** closes it (`gallery-search-trait-toolbar.tsx`). Fix any popover that lacks Escape or that leaves focus on detached nodes.

- [ ] **Step 3: Optional skip link**

If adding a skip link: first focusable element in `app/(app)/layout.tsx` or `Nav`, `href="#project-gallery-scroll"` or main landmark, styled visually hidden until focused (`sr-only` + `focus:` utilities).

- [ ] **Step 4: Commit**

```bash
git add components/generator-form.tsx components/gallery-search-trait-toolbar.tsx app/\(app\)/layout.tsx components/nav.tsx
git commit -m "a11y: keyboard and focus polish for dashboard shell"
```

---

### Task 3: Loading and error states (gallery + composer)

**Files:**
- Modify: `app/(app)/dashboard/[id]/page.tsx`
- Create (optional): `components/gallery-loading-skeleton.tsx`
- Modify: `components/generator-form.tsx`

- [ ] **Step 1: Gallery Suspense fallback**

Replace the text-only fallback in `dashboard/[id]/page.tsx` with a **3–6 tile skeleton** (pulse blocks mimicking `GeneratingCharacterCard` aspect and text lines). Keep it dependency-free (Tailwind only).

- [ ] **Step 2: Composer busy state**

When `loading === true`, ensure the primary **Generate** control is **disabled** and screen readers get **`aria-busy="true"`** on `#project-generation-composer` or the submitting button. Align **enhance** spinner with `aria-busy` on its toggle if missing.

- [ ] **Step 3: Toasts**

Scan `handleGenerate`, `handleEnhancePrompt`, and server-action error paths: failures use **`toast.error`** with a string message; success paths either omit toast or use a single consistent pattern—avoid duplicate toasts on refresh success.

- [ ] **Step 4: Commit**

```bash
git add app/\(app\)/dashboard/\[id\]/page.tsx components/gallery-loading-skeleton.tsx components/generator-form.tsx
git commit -m "ui: skeleton gallery loading and composer busy states"
```

---

### Task 4: Dead code, stale links, and redirect sanity

**Files:** all under `app/`, `components/`, `lib/`; plus `next.config.ts` if adjusting redirects.

- [ ] **Step 1: Search for legacy paths**

Run:

```bash
rg "/projects/" app components lib --glob '*.tsx' --glob '*.ts'
rg "/generate" app components lib --glob '*.tsx' --glob '*.ts'
```

Expected: **no user-facing links** to `/projects/.../generate` or obsolete project gallery routes; imports should target **`/dashboard/...`**. Tests may mention path segments for `activeProjectIdFromPathname` — that is fine.

- [ ] **Step 2: Remove unused exports / components**

Run TypeScript unused check via build; remove dead files only if **unreferenced** (do not delete shared pieces still used by character detail or API routes).

- [ ] **Step 3: Redirect chain manual check**

In dev: open **`/projects/<valid-uuid>/generate`** — browser should end on **`/dashboard/<uuid>`** (via `next.config.ts` then `dashboard/[id]/generate/page.tsx` or direct segment). Open **`/dashboard/<uuid>/generate`** — should **308/redirect** to **`/dashboard/<uuid>`**.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove stale dashboard links and verify generate redirects"
```

---

### Task 5: Developer docs (conditional)

**Files:**
- Modify: `tasks/dashboard-ui-redesign.md` (baseline file paths)
- Modify: `AGENTS.md` (repo root, if it documents routes)

- [ ] **Step 1: Align task list baselines**

If `tasks/dashboard-ui-redesign.md` still lists `app/(app)/projects/...` as primary paths, update the **baseline references** row to **`app/(app)/dashboard/...`** and current component names so future phases do not send readers to deleted segments.

- [ ] **Step 2: Commit** (only if files changed)

```bash
git add tasks/dashboard-ui-redesign.md AGENTS.md
git commit -m "docs: sync route references for dashboard UI redesign"
```

---

### Task 6: Manual smoke checklist (exit criteria)

Perform once on a clean `pnpm dev` session after Tasks 1–4.

| Step | Action | Expected |
|------|--------|----------|
| 1 | Sign in, open `/dashboard` | Project list / empty state; sidebar visible |
| 2 | Create or select a project | `/dashboard/[id]` loads grid + composer |
| 3 | Type in search, clear, toggle trait popover | Grid filters; Escape closes popover |
| 4 | Generate image (simple + advanced if both exist) | Skeleton appears, then new card; toast only on error |
| 5 | Switch projects in sidebar | URL and grid update |
| 6 | Open a character card | `/dashboard/[id]/characters/[charId]` renders |
| 7 | Open **API keys** from nav | `/settings/api-keys` works |
| 8 | Hit legacy `/projects/[id]/generate` | Lands on `/dashboard/[id]` with no broken middle page |

**Exit criteria:** No broken links to a standalone generate experience; **pnpm lint**, **pnpm test**, and **pnpm build** pass; dashboard usable end-to-end per the table above.

---

### Task 7: Final commit for Phase 6 plan execution

If multiple commits were made per task, optionally **squash** on merge per team preference; otherwise push the branch with a clear final message summarizing polish scope.

```bash
git status
git log --oneline -5
```

Expected: working tree clean after last commit; branch ready for review/merge.
