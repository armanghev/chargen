# Dashboard UI redesign — phased task list

**Branch:** `dashboard-ui-redesign`  
**Goal:** Replace the current “projects list → project gallery → separate generate page” flow with a **single dashboard**: **projects in a left rail**, **all characters visible** in the main area, **search**, **bottom chat-style generation** (replacing `/projects/[id]/generate`), and **output aspect / ratio** controls.

**Baseline references (current code on this branch):**

- App shell: `app/(app)/layout.tsx`, `components/nav.tsx`
- Dashboard layout: `app/(app)/dashboard/layout.tsx`, `components/projects-layout-shell.tsx`, `components/projects-sidebar.tsx`
- Project workspace: `app/(app)/dashboard/[id]/page.tsx`, `components/project-character-gallery.tsx`, `components/gallery-search-trait-toolbar.tsx`, `components/project-gallery-empty.tsx`
- Generation: bottom `components/generator-form.tsx` + `app/(app)/dashboard/[id]/actions.ts`; legacy URL `app/(app)/dashboard/[id]/generate/page.tsx` redirects to `/dashboard/[id]`; `next.config.ts` redirects `/projects/*` → `/dashboard/*`
- AI: `lib/gemini.ts`, `lib/character-styles.ts`
- Auth boundary: `proxy.ts` (update matchers if routes change)

---

## Phase 0 — Decisions & constraints (short)

Complete before heavy UI work; unblock implementation choices.


| Topic                | Question / note                                                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Primary URL**      | Keep `/projects/[id]` as the dashboard, or introduce e.g. `/dashboard` or `/p/[id]` with redirects from old links?                                     |
| **“All characters”** | Per **selected project only**, or a **cross-project** “all my characters” mode in the same view?                                                       |
| **Search**           | Filter **current project** only first, or global search with project grouping?                                                                         |
| **Empty state**      | When no project exists: sidebar CTA only vs full-page onboarding.                                                                                      |
| **Mobile**           | Collapsible sidebar (drawer) vs bottom nav; affects layout component split.                                                                            |
| **Aspect ratios**    | Which presets (e.g. 1:1, 3:4, 16:9) and which **models** must support them (Flash / Standard / Pro may differ — verify in `lib/gemini.ts` + API docs). |


**Exit criteria:** Answers captured (even as “v1 = …”) and any API gaps for ratios documented.

---

## Phase 1 — Layout shell: left project panel + main canvas

**Objective:** Establish the persistent **two-column (or three with optional detail)** structure without changing generation behavior yet.

- Add a **dashboard layout** component (e.g. `components/dashboard-shell.tsx` or route-level `layout.tsx` under `app/(app)/projects/[id]/`) with:
  - **Left:** scrollable project list (name, optional description snippet, active state).
  - **Right:** main region for character grid (placeholder OK initially).
- **Data:** Load projects for the signed-in user (reuse patterns from `app/(app)/projects/page.tsx` and `db/queries.ts`).
- **Navigation:** Clicking a project updates selection (URL should stay shareable — prefer `/projects/[id]` or explicit query; avoid state-only switching if deep links matter).
- Adjust `**app/(app)/layout.tsx`** / `**Nav**`: either slim top bar (logo, user, settings) with **projects moved out of the top nav**, or keep minimal top bar consistent with new shell.
- **Responsive:** Sidebar collapse / drawer behavior (at least a documented TODO if deferred).

**Exit criteria:** User can open the app, see projects on the left, select one, and see the main area; no functional regression on auth.

---

## Phase 2 — Character grid: show all characters at once

**Objective:** In the main area, list **all characters** for the selected project in one view (no separate “page” for browsing).

- Replace or refactor `TraitFilter` usage so the **full set** is visible by default (filters become optional enhancements, not the only way to see the list).
- **Grid/list:** consistent cards with image, name, traits preview, variant indicator (see `parentCharacterId` usage today).
- **Performance:** virtualisation if needed for large projects (defer until measured).
- Preserve **links** to character detail  `/projects/[id]/characters/[charId]` or merge detail into a drawer/modal (decide in Phase 0).

**Exit criteria:** For a project with many characters, user sees the full gallery without navigating away for “more.”

---

## Phase 3 — Search

**Objective:** Users can **narrow** the visible character set quickly.

- **Client-side filter (v1):** filter by name + trait substring (matches current data shown in gallery).
- Optional **v2:** server-backed search (DB `ILIKE` or full-text) if payloads grow or cross-project search is required.
- **URL sync (optional):** `?q=` for shareable filtered views.
- Clear button, empty state (“No matches”), and **accessibility** (labelled input, focus).

**Exit criteria:** Typing in search updates the grid deterministically; no extra full page load required for v1.

---

## Phase 4 — Remove generation page; bottom “chat” composer

**Objective:** Remove the dedicated `**/projects/[id]/generate`** route and embed generation in the dashboard.

- Extract or wrap `**GeneratorForm**` into a **bottom-fixed composer** (chat-input metaphor: prompt field, submit, expandable advanced panels).
- **Wire the same server actions** in `app/(app)/projects/[id]/generate/actions.ts` (or move actions to a colocated `actions.ts` next to the new layout — avoid duplication).
- **Flows:** simple vs advanced generation, style presets, reference images, model pick — parity with current form unless explicitly cut.
- **After success:** new character appears in the grid (revalidate router / optimistic UI pattern).
- **Redirect:**  `/projects/[id]/generate` →  `/projects/[id]` (301/308) or middleware redirect; remove **Generate New** button that only linked to the old page (`project` page header).
- Update `**proxy.ts`** public route matchers if any generate URLs were special-cased (unlikely for authenticated routes).

**Exit criteria:** User never needs the old generate route; generation from the bottom panel matches previous capabilities.

---

## Phase 5 — Generation output ratios (aspect ratio)

**Objective:** User-selectable **aspect ratio** (and related size) for generated images, persisted where appropriate.

- Confirm per-model support in Google APIs; implement in `**lib/gemini.ts`** (and Imagen path if used) with safe fallbacks + clear UI disable.
- Add UI controls to the composer (dropdown or segmented control).
- Pass chosen ratio through server actions → generation pipeline → optional DB field if you want history (**schema migration** in `db/schema.ts` + Drizzle if storing).
- **Export/download** paths (`app/api/characters/...`) remain valid for new dimensions.

**Exit criteria:** Generated assets respect selected ratio for supported models; unsupported combinations are blocked or clearly messaged.

---

## Phase 6 — Polish, QA, and cleanup

- **Lint / typecheck / tests:** `pnpm lint`, `pnpm test`, `pnpm build`.
- **Keyboard:** focus order (sidebar → main → composer), Escape to close overlays.
- **Loading / errors:** skeletons for grid and composer submit states; toast messages aligned with `sonner` usage.
- **Dead code:** remove unused components/routes left from the old flow; update `README` / `AGENTS.md` only if you maintain developer-facing route docs.
- **Manual pass:** create project, generate, search, switch projects, open character detail, API keys page still reachable.

**Exit criteria:** No broken links to `/generate`; dashboard usable end-to-end.

---

## Dependency graph (summary)

```text
Phase 0 (decisions)
    → Phase 1 (shell)
        → Phase 2 (grid) ──→ Phase 3 (search)
        → Phase 4 (composer + redirect)
            → Phase 5 (aspect ratios)
                → Phase 6 (polish)
```

Search can ship after the grid; aspect ratio work is safest after the composer is stable.

---

## Open questions for you (reply inline or in issues)

1. **Cross-project view:** Should the main grid ever show characters from **more than one project** at a time?
2. **Character detail:** Keep the **full page** at `/projects/[id]/characters/[charId]` or move to a **slide-over** from the grid?
3. **Composer defaults:** Should **model** and **aspect ratio** persist per project, per user, or session only?
4. **Breadcrumb / marketing:** Is `/projects` still the home after login, or should `/` redirect straight into the last active project dashboard?

---

*Last updated: aligned with repo routes and components as of branch `dashboard-ui-redesign`.*