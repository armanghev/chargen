# Dashboard Phase 1 — Layout shell (projects sidebar + main canvas)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent **projects sidebar** on the left and a **main content region** on the right for all routes under `/projects`, without changing generation behavior yet (existing generate page and forms stay as-is).

**Architecture:** A new **segment layout** wraps `projects` and nested routes. The layout is a **server component** that loads the user’s projects once via existing `getProjectsByUser`, then renders a **client sidebar** for active-link styling and navigation. Shareable URLs stay **`/projects`**, **`/projects/[id]`**, and nested paths. The top **`Nav`** stays minimal (brand, API keys, user); project switching moves to the sidebar. **`app/(app)/layout.tsx`** main width is adjusted so the sidebar + canvas are not squeezed by a single global `max-w-6xl` (settings and other routes get their own max-width wrapper if needed).

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, TypeScript, Clerk (`auth`, `redirect`), Drizzle queries (`getProjectsByUser`), Vitest

**Spec reference:** `tasks/dashboard-ui-redesign.md` (Phase 1), `tasks/prd-dashboard-ui-redesign.md`

---

## File map (create / modify)

| File | Responsibility |
|------|----------------|
| `lib/projects-path.ts` | Pure helpers: parse `/projects/[id]/...` for active project id; unit-tested |
| `lib/__tests__/projects-path.test.ts` | Vitest coverage for pathname helpers |
| `components/projects-sidebar.tsx` | Client: scrollable project list (`Link`s), active state, optional one-line description / character count; link to `/projects` for index |
| `app/(app)/projects/layout.tsx` | Server: `auth()` → `getProjectsByUser` → flex row with `ProjectsSidebar` + `{children}` |
| `app/(app)/layout.tsx` | Widen main container (remove or relocate `max-w-6xl`) so sidebar layout can use horizontal space |
| `app/(app)/settings/api-keys/page.tsx` | Wrap content in `max-w-6xl mx-auto` (or equivalent) if removing global max width breaks readability |
| `components/nav.tsx` | Optional copy tweak only; keep links to `/projects` and `/settings/api-keys` |

**Deferred (not blocking Phase 1 exit):** mobile **drawer** for sidebar — add a `TODO` on `ProjectsSidebar` (or follow-up issue) for narrow viewports.

---

### Task 1: Pathname helpers (TDD)

**Files:**
- Create: `lib/projects-path.ts`
- Create: `lib/__tests__/projects-path.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, it, expect } from 'vitest'
import { activeProjectIdFromPathname } from '@/lib/projects-path'

describe('activeProjectIdFromPathname', () => {
  it('returns null for /projects', () => {
    expect(activeProjectIdFromPathname('/projects')).toBeNull()
  })

  it('returns null for /projects/', () => {
    expect(activeProjectIdFromPathname('/projects/')).toBeNull()
  })

  it('returns project id for /projects/[id]', () => {
    expect(activeProjectIdFromPathname('/projects/abc-123')).toBe('abc-123')
  })

  it('returns project id for nested routes under project', () => {
    expect(activeProjectIdFromPathname('/projects/abc-123/generate')).toBe('abc-123')
    expect(
      activeProjectIdFromPathname('/projects/abc-123/characters/char-456')
    ).toBe('abc-123')
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `pnpm exec vitest run lib/__tests__/projects-path.test.ts`  
Expected: FAIL (module missing or function wrong)

- [ ] **Step 3: Implement minimal `activeProjectIdFromPathname`**

```ts
/**
 * Returns the project segment id for routes under /projects/[id]/...
 * For /projects (index) returns null.
 */
export function activeProjectIdFromPathname(pathname: string): string | null {
  const trimmed = pathname.replace(/\/$/, '') || '/'
  if (trimmed === '/projects') return null
  const match = /^\/projects\/([^/]+)/.exec(trimmed)
  return match?.[1] ?? null
}
```

- [ ] **Step 4: Run tests — expect PASS**

Run: `pnpm exec vitest run lib/__tests__/projects-path.test.ts`  
Expected: all tests pass

- [ ] **Step 5: Commit**

```bash
git add lib/projects-path.ts lib/__tests__/projects-path.test.ts
git commit -m "feat: add activeProjectIdFromPathname helper for projects routes"
```

---

### Task 2: Projects sidebar (client)

**Files:**
- Create: `components/projects-sidebar.tsx`

- [ ] **Step 1: Implement component**

- Props: `projects` array aligned with `getProjectsByUser` result shape (`id`, `name`, `description`, `characterCount`, `createdAt` optional for display).
- Use `next/link` + `usePathname()` from `next/navigation`.
- Compute active project with `activeProjectIdFromPathname(pathname)`.
- Include a **“All projects”** (or **Projects**) row linking to `/projects` with active styling when `pathname === '/projects'` or `pathname === '/projects/'`.
- Each project: `href={/projects/${id}}`, show `name`, optional `line-clamp-1` description or character count per PRD density.
- Container: fixed width on desktop (e.g. `w-56` or `w-64`), `border-r`, `overflow-y-auto`, `shrink-0`.

- [ ] **Step 2: Manual smoke**

Run: `pnpm dev`, visit `/projects` and `/projects/[id]`, confirm links and highlight.

- [ ] **Step 3: Commit**

```bash
git add components/projects-sidebar.tsx
git commit -m "feat: add projects sidebar navigation"
```

---

### Task 3: `projects` segment layout

**Files:**
- Create: `app/(app)/projects/layout.tsx`

- [ ] **Step 1: Implement layout**

```tsx
import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { getProjectsByUser } from '@/db/queries'
import { ProjectsSidebar } from '@/components/projects-sidebar'

export default async function ProjectsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  const projects = await getProjectsByUser(userId)

  return (
    <div className="flex gap-6 items-start min-h-[min(100vh,1200px)]">
      <ProjectsSidebar projects={projects} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}
```

Adjust `min-h` / `gap` classes to match existing spacing tokens.

- [ ] **Step 2: Verify nested routes**

Confirm `/projects`, `/projects/[id]`, `/projects/[id]/generate`, `/projects/[id]/characters/[charId]` all render sidebar + content.

- [ ] **Step 3: Commit**

```bash
git add app/(app)/projects/layout.tsx
git commit -m "feat: projects segment layout with sidebar"
```

---

### Task 4: App layout width + settings readability

**Files:**
- Modify: `app/(app)/layout.tsx`
- Modify: `app/(app)/settings/api-keys/page.tsx` (if needed)

- [ ] **Step 1: Widen authenticated `main`**

In `app/(app)/layout.tsx`, replace `max-w-6xl mx-auto` on `<main>` with full-width friendly classes, e.g. `w-full max-w-[1600px] mx-auto` **or** `w-full px-6 py-8` without max — pick one and keep horizontal padding.

- [ ] **Step 2: Constrain settings page**

If the API keys page becomes too wide, wrap its inner content in `max-w-6xl mx-auto` (or reuse a small layout wrapper div).

- [ ] **Step 3: Run lint and build**

Run: `pnpm lint`  
Run: `pnpm build`  
Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add app/(app)/layout.tsx app/(app)/settings/api-keys/page.tsx
git commit -m "fix: app shell width for dashboard sidebar layout"
```

---

### Task 5: Exit criteria & mobile TODO

- [ ] **Document mobile follow-up** in this file under “Deferred” (already above) and add a one-line `TODO` in `components/projects-sidebar.tsx` for drawer/sheet behavior.

- [ ] **Manual checklist**

  - [ ] Signed-in user sees sidebar on `/projects` and project routes.
  - [ ] Clicking a project navigates to `/projects/[id]`; active state correct.
  - [ ] `/settings/api-keys` still usable and readable.
  - [ ] No auth regression (unauthenticated users redirect where they already did).

---

## Verification commands

```bash
pnpm exec vitest run lib/__tests__/projects-path.test.ts
pnpm lint
pnpm build
```

---

## Plan review

After implementation, run the superpowers **plan-document-reviewer** loop against this file and `tasks/dashboard-ui-redesign.md`; fix any gaps and re-review up to three iterations.