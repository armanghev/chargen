# Dashboard Phase 3 — Search (client-side gallery filter + optional URL sync)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users **narrow** the visible character grid by typing a **search query** that matches **character name** and **trait** substrings (client-side v1), with a **clear** control, a **“No matches”** empty state, basic **accessibility**, and **optional `?q=`** URL sync for shareable filtered views.

**Architecture:** Keep all filtering **in the browser** on the data already passed into `ProjectCharacterGallery` (no new API routes for v1). Add a **pure filter function** in `lib/` (TDD) that implements case-insensitive substring matching on `name` and each `traits[]` entry. **Compose** that with the existing **trait-chip AND filter** (`filterCharactersByTraits` in `lib/character-trait-filter.ts`): apply **search first**, then **trait chips** on the narrowed list. Add a **toolbar row** above the trait chips: search input (`type="search"`), visible label/aria attributes, and a clear button when the query is non-empty. **URL sync:** in the client gallery, read/write `q` via `next/navigation` (`useSearchParams`, `usePathname`, `useRouter`) with `router.replace` so the address bar reflects the filter without a full page load.

**Tech Stack:** Next.js 16 App Router (`useSearchParams` / client navigation), React 19, TypeScript, Tailwind CSS 4, Vitest

**Spec reference:** `tasks/dashboard-ui-redesign.md` (Phase 3), `tasks/prd-dashboard-ui-redesign.md`

---

## Prerequisites

- Phase 1 shell and Phase 2 grid are in place: `ProjectCharacterGallery` renders the full grid and uses `filterCharactersByTraits` (`components/project-character-gallery.tsx`, `lib/character-trait-filter.ts`).
- Deferred by spec: **server-backed** search / cross-project search (document as v2 follow-up only).

---

## File map (create / modify)

| File | Responsibility |
|------|----------------|
| `lib/character-search-filter.ts` | Pure: `normalizeSearchQuery`, `characterMatchesSearchQuery`, `filterCharactersBySearchQuery` — substring match on **name** OR **any trait** (case-insensitive); empty/whitespace query = no filtering |
| `lib/__tests__/character-search-filter.test.ts` | Vitest: name match, trait match, OR logic, trimming, empty query passthrough, Unicode-safe substring (at least one non-ASCII case if feasible) |
| `components/project-character-gallery.tsx` | Client state for search string; optional URL read/write for `q`; compose search → trait filter; search UI + clear; update empty-state copy when **search** vs **traits** vs **both** yield zero rows |
| `proxy.ts` | **No change** expected (search is query-string on existing authenticated routes) |

**Optional extract (YAGNI unless file grows):** `components/character-gallery-search.tsx` — presentational search row only, if `project-character-gallery.tsx` exceeds ~200 lines after edits.

---

### Task 1: Pure search filter (TDD)

**Files:**
- Create: `lib/character-search-filter.ts`
- Create: `lib/__tests__/character-search-filter.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, it, expect } from 'vitest'
import { filterCharactersBySearchQuery } from '@/lib/character-search-filter'

type Row = { name: string; traits: string[] }

describe('filterCharactersBySearchQuery', () => {
  const rows: Row[] = [
    { name: 'Ada', traits: ['pilot', 'brave'] },
    { name: 'Beta', traits: ['engineer'] },
  ]

  it('returns all rows when query is empty or whitespace', () => {
    expect(filterCharactersBySearchQuery(rows, '')).toEqual(rows)
    expect(filterCharactersBySearchQuery(rows, '   ')).toEqual(rows)
  })

  it('matches name substring case-insensitively', () => {
    expect(filterCharactersBySearchQuery(rows, 'ada')).toEqual([rows[0]])
  })

  it('matches trait substring case-insensitively', () => {
    expect(filterCharactersBySearchQuery(rows, 'engin')).toEqual([rows[1]])
  })

  it('matches if name OR any trait matches', () => {
    expect(filterCharactersBySearchQuery(rows, 'pilot')).toEqual([rows[0]])
  })

  it('returns empty array when nothing matches', () => {
    expect(filterCharactersBySearchQuery(rows, 'zzz')).toEqual([])
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

Run: `pnpm exec vitest run lib/__tests__/character-search-filter.test.ts`  
Expected: FAIL (missing module or wrong behavior)

- [ ] **Step 3: Implement minimal functions**

Implement `normalizeSearchQuery(q: string): string` (trim; empty → `''`) and `filterCharactersBySearchQuery<T extends { name: string; traits: string[] }>(characters: T[], rawQuery: string): T[]` such that a non-empty normalized query keeps a row if `name` includes the query **or** some `traits[i]` includes the query, using **case-insensitive** comparison (`toLowerCase()` on query and compared strings is acceptable for v1).

- [ ] **Step 4: Run tests — expect PASS**

Run: `pnpm exec vitest run lib/__tests__/character-search-filter.test.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/character-search-filter.ts lib/__tests__/character-search-filter.test.ts
git commit -m "feat: add client-side character search filter helpers"
```

---

### Task 2: Compose search + traits in `ProjectCharacterGallery`

**Files:**
- Modify: `components/project-character-gallery.tsx`

- [ ] **Step 1: Import and wire filter pipeline**

- Import `filterCharactersBySearchQuery` from `@/lib/character-search-filter`.
- Derive `const searchFiltered = useMemo(() => filterCharactersBySearchQuery(characters, searchQuery), [characters, searchQuery])`.
- Replace the existing `filterCharactersByTraits(characters, activeTraits)` call with `filterCharactersByTraits(searchFiltered, activeTraits)` so trait chips apply **after** search.

- [ ] **Step 2: Add local state for `searchQuery` (string)**

Initialize from the URL in the next task; for this step, `useState('')` is enough to verify composition manually in the browser.

- [ ] **Step 3: Manual check**

Run: `pnpm dev` → open a project with multiple characters → confirm trait-only filtering still behaves as before when search is empty.

- [ ] **Step 4: Commit**

```bash
git add components/project-character-gallery.tsx
git commit -m "feat(gallery): compose search filter with trait chips"
```

---

### Task 3: Search UI, clear control, and empty states

**Files:**
- Modify: `components/project-character-gallery.tsx`

- [ ] **Step 1: Add search row above trait chips**

- Use a semantic wrapper, e.g. `<div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">` (adjust to match existing spacing).
- Render `<label className="sr-only" htmlFor="character-gallery-search">Search characters</label>` (or visible label + `sr-only` variant per design consistency).
- Render `<input id="character-gallery-search" type="search" value={searchQuery} onChange={...} placeholder="Search by name or trait…" className="..." autoComplete="off" />` using Tailwind classes consistent with other inputs in the repo (border, rounded, bg, text-sm).
- When `searchQuery.trim().length > 0`, show a **Clear** `<button type="button">` that sets `searchQuery` to `''` and focuses the input (optional `useRef<HTMLInputElement>`).

- [ ] **Step 2: Differentiate empty states**

When the final `filtered` array is empty:

- If `searchQuery.trim()` is non-empty **and** `activeTraits.length === 0`: message like **No matches for your search** + button to clear search.
- If `activeTraits.length > 0` **and** search is empty: keep / slightly adjust existing trait empty copy.
- If **both** search and traits are active: offer **Clear search** and **Clear trait filters** (reuse existing “Clear all” for traits).

- [ ] **Step 3: Lint**

Run: `pnpm lint`  
Expected: no new issues in edited files

- [ ] **Step 4: Commit**

```bash
git add components/project-character-gallery.tsx
git commit -m "feat(gallery): search input, clear control, and empty states"
```

---

### Task 4: URL sync for `?q=` (optional but in spec)

**Files:**
- Modify: `components/project-character-gallery.tsx`

- [ ] **Step 1: Import hooks**

```ts
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
```

- [ ] **Step 2: Initialize state from URL on mount**

- `const searchParams = useSearchParams()`
- `const pathname = usePathname()`
- `const router = useRouter()`
- On first client render, set initial `searchQuery` from `searchParams.get('q') ?? ''` (decode if needed: `searchParams` returns raw; spaces as `+` or `%20` — using `URLSearchParams` to build/clear is fine).

- [ ] **Step 3: Write URL when the user types / clears**

- In the search `onChange`, after updating local state, call `router.replace` with updated query string:
  - Build `URLSearchParams` from `searchParams.toString()` or `new URLSearchParams(searchParams)` (Next 16 pattern).
  - If normalized query is empty, `params.delete('q')`; else `params.set('q', trimmed)`.
  - `router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname, { scroll: false })`

- [ ] **Step 4: Sync when user navigates with browser back/forward**

- `useEffect` that depends on `[searchParams]` (or `searchParams.get('q')`) to set `searchQuery` when the param changes externally.

- [ ] **Step 5: Manual test**

- Load `/projects/<id>?q=ada` → input shows `ada` and grid filters.
- Edit query → URL updates without full reload.
- Clear → `q` removed from URL.

- [ ] **Step 6: Commit**

```bash
git add components/project-character-gallery.tsx
git commit -m "feat(gallery): sync character search with ?q= URL param"
```

---

### Task 5: Verification and handoff

**Files:**
- None (commands only)

- [ ] **Step 1: Unit tests**

Run: `pnpm test`  
Expected: all tests pass, including `character-search-filter`

- [ ] **Step 2: Production build (optional but recommended)**

Run: `pnpm build`  
Expected: success

- [ ] **Step 3: Exit criteria checklist** (from `tasks/dashboard-ui-redesign.md`)

- [ ] Typing in search updates the grid **without** full page reload.
- [ ] Clear and empty states work; input is **labelled** for assistive tech.
- [ ] `?q=` shareable (if Task 4 implemented).

- [ ] **Step 4: Final commit** (only if any small fixes emerged from verification)

```bash
git status
# commit if needed
```

---

## v2 (explicitly out of scope)

- Server `ILIKE` / full-text search in `db/queries.ts`
- Cross-project search
- Debounced network requests — N/A for v1

Document these as follow-ups in the PR description or a short comment in `character-search-filter.ts` only if the team wants an inline pointer (YAGNI: prefer task list / issue).

---

## Skills / references

- @superpowers:subagent-driven-development — task-by-task execution with review between tasks
- @superpowers:executing-plans — batched execution with checkpoints
- @superpowers:verification-before-completion — run `pnpm test` / `pnpm lint` before claiming done
- Next.js client hooks: `node_modules/next/dist/docs/` (search for `useSearchParams` if behavior differs from training data)

---

## Plan review loop (optional)

If using the full superpowers workflow: after drafting, run the **plan-document-reviewer** step from `writing-plans` with this file and `tasks/dashboard-ui-redesign.md` as the spec; fix any findings before implementation.

---

## Execution handoff

**Plan complete and saved to** `.worktrees/dashboard-ui-redesign/docs/plans/2026-03-28-dashboard-phase-3-search.md`.

**Two execution options:**

1. **Subagent-driven (recommended)** — dispatch a fresh subagent per task; review between tasks; use @superpowers:subagent-driven-development.

2. **Inline execution** — run tasks in one session with checkpoints; use @superpowers:executing-plans.

**Which approach?**
