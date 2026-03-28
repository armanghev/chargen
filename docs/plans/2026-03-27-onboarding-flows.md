# Onboarding Flows Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship first-session and contextual onboarding (empty states, dismissible tips, localStorage persistence) so new users reach a saved character quickly without blocking navigation.

**Architecture:** Pure-client persistence via `localStorage` with namespaced keys (`chargen:onboarding:*`). Server components stay thin; new UI is small client components colocated with existing pages. Optional controlled/custom trigger on `CreateProjectModal` avoids duplicating modal markup. No new API routes or database columns (YAGNI).

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, TypeScript, Vitest, `sonner` (existing toasts)

---

## File map (create / modify)

| File | Responsibility |
|------|----------------|
| `lib/onboarding-storage.ts` | Key constants, `getDismissed` / `setDismissed`, SSR-safe guards (`typeof window`) |
| `lib/__tests__/onboarding-storage.test.ts` | Unit tests with mocked `localStorage` |
| `components/create-project-modal.tsx` | Optional `triggerLabel`, `triggerClassName` (or `renderTrigger`) so empty state reuses one modal pattern |
| `components/projects-empty-state.tsx` | Client: value prop + primary CTA opening create-project modal + muted “I’ll explore” that only dismisses a non-blocking banner if present |
| `app/(app)/projects/page.tsx` | Swap bare empty `<div>` for `ProjectsEmptyState` (or pass `hasProjects` into client wrapper) |
| `components/project-gallery-empty.tsx` (optional name) | Client empty state for zero characters: stronger copy + primary `Link` styled as button to generate |
| `app/(app)/projects/[id]/page.tsx` | Use gallery empty component when `characters.length === 0` |
| `components/generator-form.tsx` | Dismissible callout above mode tabs (first visit) using `onboarding-storage` |
| `components/trait-filter.tsx` | When `filtered.length === 0` and `activeTraits.length > 0`, add “Clear filters” emphasis + short tip |
| `components/first-visit-welcome.tsx` (optional) | Dismissible panel for first `/projects` load; can be Phase 2 |
| `app/(app)/layout.tsx` | If welcome panel added: wrap children with client provider or insert component once |

Reference docs: `AGENTS.md` (routing, Server Actions), `@AGENTS.md` in `node_modules/next/dist/docs/` for App Router client/server boundaries.

---

### Task 1: Onboarding storage helpers

**Files:**
- Create: `lib/onboarding-storage.ts`
- Create: `lib/__tests__/onboarding-storage.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  ONBOARDING_KEYS,
  isDismissed,
  dismiss,
} from '@/lib/onboarding-storage'

describe('onboarding-storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('isDismissed returns false when key missing', () => {
    expect(isDismissed('generateTabsTip')).toBe(false)
  })

  it('dismiss persists and isDismissed returns true', () => {
    dismiss('generateTabsTip')
    expect(localStorage.getItem(ONBOARDING_KEYS.generateTabsTip)).toBe('1')
    expect(isDismissed('generateTabsTip')).toBe(true)
  })
})
```

- [ ] **Step 2: Run test — expect FAIL**

Run: `pnpm exec vitest run lib/__tests__/onboarding-storage.test.ts`
Expected: FAIL (module missing or exports missing)

- [ ] **Step 3: Implement minimal module**

```ts
const PREFIX = 'chargen:onboarding:' as const

export const ONBOARDING_KEYS = {
  generateTabsTip: `${PREFIX}generate-tabs-tip`,
  // add keys as features ship
} as const

export type OnboardingKey = keyof typeof ONBOARDING_KEYS

export function isDismissed(key: OnboardingKey): boolean {
  if (typeof window === 'undefined') return false
  return localStorage.getItem(ONBOARDING_KEYS[key]) === '1'
}

export function dismiss(key: OnboardingKey): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(ONBOARDING_KEYS[key], '1')
}
```

- [ ] **Step 4: Run test — expect PASS**

Run: `pnpm exec vitest run lib/__tests__/onboarding-storage.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add lib/onboarding-storage.ts lib/__tests__/onboarding-storage.test.ts
git commit -m "feat: add onboarding localStorage helpers with tests"
```

---

### Task 2: Customize CreateProjectModal trigger

**Files:**
- Modify: `components/create-project-modal.tsx` (trigger `button` around lines 81–87)

- [ ] **Step 1: Add optional props** `triggerLabel?: string` (default `'New Project'`), `triggerClassName?: string` (optional merge with default classes).

- [ ] **Step 2: Manual check** — `pnpm dev`, open `/projects`, confirm header button still reads “New Project”.

- [ ] **Step 3: Commit**

```bash
git add components/create-project-modal.tsx
git commit -m "feat: allow customizing create-project modal trigger"
```

---

### Task 3: Projects list empty state

**Files:**
- Create: `components/projects-empty-state.tsx` (`'use client'`)
- Modify: `app/(app)/projects/page.tsx` (replace lines 25–29 empty block)

- [ ] **Step 1: Implement `ProjectsEmptyState`** — include short value copy (“Projects keep each cast separate…”), primary `<CreateProjectModal triggerLabel="Create your first project" triggerClassName="..." />`, match existing button styles from `create-project-modal` / landing accent patterns in `app/globals.css`.

- [ ] **Step 2: Wire** — when `projects.length === 0`, render `<ProjectsEmptyState />` instead of the plain div.

- [ ] **Step 3: Verify** — sign in as user with zero projects; see CTA; create project; empty state disappears.

- [ ] **Step 4: Commit**

```bash
git add components/projects-empty-state.tsx app/\(app\)/projects/page.tsx
git commit -m "feat: richer empty state on projects list"
```

---

### Task 4: Project detail empty gallery

**Files:**
- Create: `components/project-gallery-empty.tsx` (`'use client'`) **or** inline enhanced markup in server page if no client hooks needed — prefer small presentational component for consistency.
- Modify: `app/(app)/projects/[id]/page.tsx` (lines 48–57)

- [ ] **Step 1: Replace** “No characters yet” block with: heading, one line on saved characters / gallery, primary link to `/projects/[id]/generate` styled as primary button (reuse classes from `Generate New` in same file lines 40–45).

- [ ] **Step 2: Verify** — empty project shows CTA; after one saved character, grid shows.

- [ ] **Step 3: Commit**

```bash
git add components/project-gallery-empty.tsx app/\(app\)/projects/\[id\]/page.tsx
git commit -m "feat: stronger empty state on project gallery"
```

---

### Task 5: Generator first-visit tip (Simple vs Advanced)

**Files:**
- Modify: `lib/onboarding-storage.ts` (ensure key exists for `generateTabsTip` — already in Task 1)
- Modify: `components/generator-form.tsx` (near mode state ~line 139 and tab UI ~lines 260–280)

- [ ] **Step 1: Add dismissible callout** — If `!isDismissed('generateTabsTip')`, show a bordered `div` with 2 sentences: Simple = one sentence; Advanced = full prompt + model + fields. Include “Got it” button calling `dismiss('generateTabsTip')` and optional `aria-live="polite"`.

- [ ] **Step 2: Verify** — first load shows tip; dismiss; refresh — tip stays hidden.

- [ ] **Step 3: Commit**

```bash
git add lib/onboarding-storage.ts components/generator-form.tsx
git commit -m "feat: dismissible generator mode tip for first visit"
```

---

### Task 6: Trait filter zero results

**Files:**
- Modify: `components/trait-filter.tsx` (lines 76–79)

- [ ] **Step 1: When** `filtered.length === 0` **and** `activeTraits.length > 0`, render: message + emphasize existing “Clear all” behavior (or duplicate a single “Clear filters” button that calls `setActiveTraits([])`).

- [ ] **Step 2: Commit**

```bash
git add components/trait-filter.tsx
git commit -m "fix: clarify trait filter empty state with clear action"
```

---

### Task 7 (optional / Phase 2): First-visit welcome panel

**Files:**
- Create: `components/first-visit-welcome.tsx`
- Modify: `lib/onboarding-storage.ts` (new key `welcomePanel`)
- Modify: `app/(app)/layout.tsx` or `app/(app)/projects/page.tsx`

- [ ] **Step 1: Dismissible** bottom or top banner: 3 bullets + “~2 min to first saved character”; Primary scrolls to or focuses create flow; “Skip” dismisses.

- [ ] **Step 2: Commit** when scope accepted.

---

### Task 8: Quality gate

**Files:**
- (none)

- [ ] **Step 1: Lint**

Run: `pnpm lint`
Expected: no errors

- [ ] **Step 2: Tests**

Run: `pnpm test`
Expected: all pass

- [ ] **Step 3: Commit** if only fixes

```bash
git add -A
git commit -m "chore: lint fixes for onboarding"
```

---

## Plan review

After implementation, have a peer or **code-reviewer** skill pass on UX copy, `aria-*` on dismiss buttons, and that two `CreateProjectModal` instances (header + empty) remain acceptable or are refactored to a single shared modal via controlled state in a small client parent.

---

## Execution handoff

**Plan complete and saved to `docs/superpowers/plans/2026-03-27-onboarding-flows.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — Dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

**Which approach?**
