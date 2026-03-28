# Dashboard Phase 2 — Character grid (full project gallery)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the main canvas for `/projects/[id]`, show **every character row** for the selected project in one scrollable grid—**roots and variants**—with **optional trait filters** that narrow the list without hiding the full set by default; cards stay consistent (image, name, traits preview, variant badge) and keep links to character detail.

**Architecture:** Add a **gallery-specific DB query** that returns all characters in the project (today `getCharactersByProject` only returns rows where `parentCharacterId` is null, so variants never appear and `isVariant` is always false). Extract **pure “filter by active traits” logic** into a small tested helper, then compose a **client gallery component** that renders the trait bar (optional) above a **responsive CSS grid** reusing `CharacterCard`. **No virtualisation** in v1—document a performance TODO if a project exceeds a rough threshold (e.g. 200+ cards). **Character detail** remains the existing route `/projects/[id]/characters/[charId]` unless Phase 0 chose otherwise (this plan assumes **keep full page**).

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, Drizzle (`db/queries.ts`), Vitest

**Spec reference:** `.worktrees/dashboard-ui-redesign/tasks/dashboard-ui-redesign.md` (Phase 2), `tasks/prd-dashboard-ui-redesign.md`

**Related skills:** @AGENTS.md (routes, Server Components), superpowers:test-driven-development (optional for filter helper)

---

## File map (create / modify)

| File | Responsibility |
|------|----------------|
| `lib/character-trait-filter.ts` | Pure `filterCharactersByTraits(chars, activeTraits)` + shared `GalleryCharacter` type shape (or import from a single types module) |
| `lib/__tests__/character-trait-filter.test.ts` | Vitest: empty traits → all rows; AND semantics; empty result when no match |
| `db/queries.ts` | New `getAllCharactersByProject(projectId, userId)` — all rows for project+user, `orderBy(desc(createdAt))` — **no** `isNull(parentCharacterId)` |
| `components/project-character-gallery.tsx` | Client: state for `activeTraits`, trait chips, uses pure filter, renders `CharacterCard` grid + empty states |
| `components/trait-filter.tsx` | Either **delete** (replaced by gallery) or thin re-export of `ProjectCharacterGallery` for one release — prefer **remove** to avoid duplicate components |
| `components/character-card.tsx` | Minor polish only if needed (spacing, badge contrast); keep `href` to `/projects/.../characters/...` |
| `app/(app)/projects/[id]/page.tsx` | Load with `getAllCharactersByProject`; map `isVariant: c.parentCharacterId != null`; render `ProjectCharacterGallery`; tighten header/breadcrumb for dashboard shell if redundant with sidebar |
| `app/(app)/projects/actions.ts` | **Bugfix adjacent:** `deleteProjectAction` currently loads characters with the **roots-only** query—R2 keys for **variants** may be skipped. Use `getAllCharactersByProject` (or a dedicated `select r2Key` query for the project) so **all** blobs are deleted before `deleteProject` |

**Deferred:** Virtual list (`@tanstack/react-virtual` or similar), cross-project “all characters” mode, drawer-based detail.

---

### Task 1: Pure trait filter (TDD)

**Files:**
- Create: `lib/character-trait-filter.ts`
- Create: `lib/__tests__/character-trait-filter.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, it, expect } from 'vitest'
import { filterCharactersByTraits } from '@/lib/character-trait-filter'

const base = [
  { id: '1', traits: ['a', 'b'] },
  { id: '2', traits: ['a'] },
  { id: '3', traits: ['c'] },
]

describe('filterCharactersByTraits', () => {
  it('returns all when activeTraits is empty', () => {
    expect(filterCharactersByTraits(base, [])).toEqual(base)
  })

  it('keeps only rows that include every active trait (AND)', () => {
    expect(filterCharactersByTraits(base, ['a']).map((c) => c.id)).toEqual([
      '1',
      '2',
    ])
    expect(filterCharactersByTraits(base, ['a', 'b']).map((c) => c.id)).toEqual([
      '1',
    ])
  })

  it('returns empty array when no row matches', () => {
    expect(filterCharactersByTraits(base, ['a', 'c'])).toEqual([])
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `pnpm exec vitest run lib/__tests__/character-trait-filter.test.ts`  
Expected: FAIL (missing module or wrong export)

- [ ] **Step 3: Implement minimal module**

Use a generic row type `{ id: string; traits: string[] }` (extend if you add more fields in the same file for reuse from the gallery).

```ts
export function filterCharactersByTraits<T extends { traits: string[] }>(
  characters: T[],
  activeTraits: string[]
): T[] {
  if (activeTraits.length === 0) return characters
  return characters.filter((c) =>
    activeTraits.every((t) => c.traits.includes(t))
  )
}
```

- [ ] **Step 4: Run tests — expect PASS**

Run: `pnpm exec vitest run lib/__tests__/character-trait-filter.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/character-trait-filter.ts lib/__tests__/character-trait-filter.test.ts
git commit -m "feat: add pure trait filter helper for project gallery"
```

---

### Task 2: Query all characters for gallery + fix project delete R2 cleanup

**Files:**
- Modify: `db/queries.ts`
- Modify: `app/(app)/projects/actions.ts`

- [ ] **Step 1: Add `getAllCharactersByProject`**

After `getCharactersByProject`, add a function that selects from `characters` where `projectId` and `userId` match, **without** filtering `parentCharacterId`, ordered by `desc(characters.createdAt)`. Return type: same as existing select (full rows).

- [ ] **Step 2: Wire `deleteProjectAction` to fetch all rows for R2 cleanup**

Replace `getCharactersByProject` with `getAllCharactersByProject` in `deleteProjectAction` so every character row’s `r2Key` is deleted from R2 before the project row is removed.

- [ ] **Step 3: Run tests**

Run: `pnpm exec vitest run`  
Expected: existing suite still passes (no test for delete action unless you add one later).

- [ ] **Step 4: Commit**

```bash
git add db/queries.ts app/(app)/projects/actions.ts
git commit -m "feat(db): list all project characters for gallery and complete R2 cleanup on delete"
```

---

### Task 3: `ProjectCharacterGallery` client component

**Files:**
- Create: `components/project-character-gallery.tsx`
- Modify: `components/trait-filter.tsx` (remove or re-export — see Step 4)

- [ ] **Step 1: Implement gallery using pure filter**

- Props: `characters` (array with `id`, `projectId`, `name`, `traits`, `imageUrl`, `createdAt`, `isVariant`), `projectId`.
- `useMemo` for sorted unique trait list (copy logic from current `TraitFilter`).
- `useState` for `activeTraits: string[]`.
- `filtered = useMemo(() => filterCharactersByTraits(characters, activeTraits), [...])`
- Render trait chip row **only** when `allTraits.length > 0` (optional enhancement UX).
- Grid: same responsive classes as today: `grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4`.
- Empty states: copy from `TraitFilter` (no matches when filters on vs off).

- [ ] **Step 2: Manual smoke**

Run: `pnpm dev`, open `/projects/[id]` with a project that has characters.  
Expected: full grid; toggling traits narrows list; “Clear” shows everyone again.

- [ ] **Step 3: Commit**

```bash
git add components/project-character-gallery.tsx
git commit -m "feat(ui): add project character gallery with optional trait filters"
```

---

### Task 4: Remove `TraitFilter` and switch project page to new query + gallery

**Files:**
- Modify: `app/(app)/projects/[id]/page.tsx`
- Delete: `components/trait-filter.tsx` (if no remaining imports)
- Grep: ensure no other imports of `TraitFilter`

- [ ] **Step 1: Update project page data loading**

- Replace `getCharactersByProject` with `getAllCharactersByProject` for the gallery.
- Map props: `isVariant: c.parentCharacterId != null`.

- [ ] **Step 2: Replace `<TraitFilter />` with `<ProjectCharacterGallery />`**

- [ ] **Step 3: Remove `trait-filter.tsx` and fix imports**

Run: `rg "trait-filter|TraitFilter" --glob '*.tsx' --glob '*.ts'`  
Expected: no stale imports.

- [ ] **Step 4: Lint**

Run: `pnpm lint`  
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add app/(app)/projects/[id]/page.tsx components/
git commit -m "refactor(projects): use full character list and ProjectCharacterGallery on project page"
```

---

### Task 5: Dashboard shell polish (optional but quick)

**Files:**
- Modify: `app/(app)/projects/[id]/page.tsx`

- [ ] **Step 1: Reduce duplicate chrome**

If Phase 1 sidebar already shows the active project, consider shortening the breadcrumb (e.g. hide “Projects / Name” row) or moving the **Generate New** link styling to match the shell—**do not** remove the generate route yet (Phase 4). Only adjust layout/spacing so the **grid** is visually primary.

- [ ] **Step 2: Commit**

```bash
git add app/(app)/projects/[id]/page.tsx
git commit -m "style(projects): tune project dashboard header for sidebar layout"
```

---

## Verification (exit criteria)

| Check | How |
|-------|-----|
| Full set visible | Open a project with many characters; scroll the main area; all load without a “load more” gate |
| Variants visible | If any row has `parentCharacterId` set, card shows **Variant** badge and appears in grid |
| Trait filter optional | Default shows all; chips narrow list; clear restores all |
| Detail links | Card still navigates to `/projects/[id]/characters/[charId]` |
| Delete project | Deleting a project still works; no new R2 leaks (manual: optional log or staging bucket) |
| Quality | `pnpm lint`, `pnpm test`, `pnpm build` succeed |

---

## Plan review loop

After saving: optionally run the **plan-document-reviewer** subagent (see `plan-document-reviewer-prompt.md` in superpowers) with this file + `tasks/dashboard-ui-redesign.md`; fix issues if any.

---

## Execution handoff

**Plan complete and saved to** `.worktrees/dashboard-ui-redesign/docs/superpowers/plans/2026-03-28-dashboard-phase-2-character-grid.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — Dispatch a fresh subagent per task; review between tasks. **REQUIRED SUB-SKILL:** superpowers:subagent-driven-development.

2. **Inline Execution** — Run tasks in one session with checkpoints. **REQUIRED SUB-SKILL:** superpowers:executing-plans.

**Which approach do you want?**
