# PRD: Dashboard UI redesign (unified project + gallery + composer)

**Branch:** `dashboard-ui-redesign`  
**Related:** `tasks/dashboard-ui-redesign.md` (phased execution)  
**GitHub issue:** https://github.com/armanghev/chargen/issues/3  

The canonical issue body is also saved as `prd-dashboard-ui-redesign-issue-body.md` (Problem Statement → Further Notes only).

---

## Problem Statement

CharGen’s authenticated experience is split across multiple screens: a projects index, a per-project gallery with trait filtering, a dedicated “generate” route, and character detail pages. Users who iterate on many characters in one project must navigate back and forth between the gallery and generation, lose visual context of the full roster while generating, and cannot quickly search across names and traits in one place. The layout also does not scale to a “command center” mental model—projects as context on the left, characters as the focal canvas, and generation as a persistent action at the bottom.

From the user’s perspective, the problem is **cognitive and navigational overhead**: managing a project’s characters feels like using three tools instead of one cohesive dashboard.

---

## Solution

Deliver a **unified dashboard** for signed-in users where:

1. **Projects live in a left-hand panel** so switching context is one click without leaving the screen.
2. The **main area shows all characters** for the selected project at once in a scannable grid (with optional trait filters as a refinement, not a gate to seeing the list).
3. A **search control** narrows the visible characters by name and trait text (client-side for the first release).
4. **Generation moves from a separate page** into a **fixed bottom composer** (chat-style input with expandable advanced options), reusing the same server-side generation capabilities as today.
5. Users can choose **output aspect ratio** (and related size constraints) where the underlying image APIs support it, with clear feedback when a combination is unsupported.

**v1 scope assumptions** (refine in implementation if product direction changes):

- The grid shows characters for the **currently selected project only** (no cross-project mashup in v1).
- **Character detail** remains a **dedicated route** for deep inspection and edits; the grid links to it.
- **Entry after login** continues to support **`/projects`** listing; selecting a project opens the unified **`/projects/[projectId]`** view. Optional later: remember last project or land directly in the last active project.
- **Mobile:** sidebar becomes a collapsible drawer or equivalent; exact pattern is an implementation detail with the goal of usable narrow viewports.

---

## User Stories

1. As a signed-in user, I want my **projects listed in a left sidebar** on the dashboard, so that I can switch projects without returning to a separate projects-only page.
2. As a user, I want the **currently selected project** to be visually obvious in the sidebar, so that I always know which context I’m working in.
3. As a user, I want to **open a project dashboard** from a shareable URL, so that I can bookmark or share a link to a specific project’s workspace.
4. As a user with no projects yet, I want a **clear empty state** that lets me create a first project, so that I am not blocked from using the app.
5. As a user, I want to see **all characters in the selected project** in the main area at once, so that I can review the full roster without pagination tricks.
6. As a user, I want each character shown as a **card with image, name, and trait hints**, so that I can recognize characters quickly.
7. As a user, I want **variants** to be distinguishable from base characters, so that I don’t confuse lineage or alternate versions.
8. As a user, I want **trait-based filters** to refine the grid, so that I can focus on a subset without losing the “see everything” default.
9. As a user, I want **search** that filters by **name and traits**, so that I can find a character quickly in large projects.
10. As a user, I want a **clear “no matches” state** when search or filters exclude everyone, so that I know the system is working and I can adjust my query.
11. As a user, I want to **clear search** in one action, so that I can reset the view fast.
12. As a user, I want **generation available at the bottom of the screen** like a chat input, so that creating a new character feels continuous with browsing.
13. As a user, I want **simple and advanced generation paths** (as today), so that I don’t lose power when the UI moves.
14. As a user, I want to pick **style presets or custom style** (as today), so that visual consistency of my project is preserved.
15. As a user, I want to attach **reference images** when the model supports them, so that I can steer likeness where applicable.
16. As a user, I want to **choose the image model** (e.g. speed vs quality tradeoffs), so that I can balance cost and fidelity.
17. As a user, I want to choose **aspect ratio** for new generations, so that outputs fit my use case (e.g. square avatars vs widescreen banners).
18. As a user, I want to be **informed when an aspect ratio isn’t supported** for the chosen model, so that I don’t get silent wrong outputs.
19. As a user, when generation succeeds, I want the **new character to appear in the grid** without a manual refresh, so that the flow feels instant and trustworthy.
20. As a user, I want **loading and error states** on generation, so that I know the system is working or what went wrong.
21. As a user, I want **no standalone “generate” page** required for core workflows, so that I have a single mental model.
22. As a user following an **old bookmark** to the previous generate URL, I want to be **redirected** to the project dashboard, so that links don’t break.
23. As a user, I want the **top navigation** to remain minimal (brand, account, settings/API keys), so that primary navigation is project + content, not duplicated project switching in the header.
24. As a keyboard-heavy user, I want **reasonable focus order** (sidebar → main content → composer), so that I can use the app without constant pointer switching.
25. As a user on a **narrow screen**, I want the layout to **remain usable** (e.g. collapsible sidebar), so that I can use CharGen on a laptop or tablet width.
26. As a user, I want **character detail** still available for a single character, so that I can inspect metadata and perform actions that don’t belong in a card.
27. As an API consumer, I want existing **HTTP APIs for characters** to keep working for new image dimensions, so that integrations don’t break when aspect ratios vary.

---

## Implementation Decisions

- **Shell layout:** Introduce a dashboard shell that composes: project list region, main content region, and optional fixed bottom region for the composer. The authenticated app layout and top navigation are adjusted so project switching is not duplicated between header and sidebar.

- **Routing:** The primary workspace for a project remains addressable as **`/projects/[projectId]`**. The legacy **`/projects/[projectId]/generate`** route is removed from the UX and replaced with a **redirect** to the project dashboard so external links keep working.

- **Data loading:** Projects for the sidebar and characters for the grid continue to use the existing database access layer and Clerk-scoped user identity. No change to the core ownership model.

- **Character grid module:** A dedicated UI/controller area responsible for listing characters, applying trait filters, applying search, and rendering empty states. It exposes a small interface: input list + filter state → visible list. This isolates presentation from data fetch.

- **Trait filtering:** Retain multi-select trait filtering as an optional refinement; default view shows **all** characters without requiring filter interaction first.

- **Search (v1):** Client-side filtering over the character list already loaded for the project (name + traits). Optional later: server-side search and optional query parameters for shareable filtered views.

- **Generation composer module:** A bottom-anchored client component that owns form state, calls existing server actions for generation, and surfaces model, style, reference images, and advanced/simple modes. It is the single entry point for creating characters from the dashboard.

- **Server actions:** Generation logic stays centralized in server actions; if relocated for colocation with the new layout, behavior and validation remain equivalent to avoid drift.

- **Aspect ratio:** Add a user-visible control in the composer. The generation pipeline maps the selection to provider-specific parameters. Unsupported model/ratio pairs are **disabled or rejected with a clear message**. Optional: persist last-used ratio per client session or extend the schema to store preferred defaults per user or project—decision can ship incrementally after v1 control works.

- **Gemini / Imagen integration:** Image generation helpers gain explicit handling for aspect ratio where the vendor API allows; models that do not support a given option either omit the control or gate it in the UI.

- **Optional persistence:** Storing aspect ratio or model choice in the database is **not required for v1** unless product requires auditability; prefer shipping UI + request pipeline first.

- **Performance:** Virtualize the grid only if real projects demonstrate performance issues; otherwise keep implementation simple.

- **Auth middleware:** Review public vs protected route matchers if any new public routes are added; generation remains authenticated.

---

## Testing Decisions

- **Principle:** Tests should observe **behavior and contracts**, not private React state or layout details. Prefer pure functions and server-side helpers for unit tests.

- **Modules to test (recommended):**
  - **Image generation helpers:** Parsing, JSON repair, and **aspect-ratio / size mapping** logic where deterministic (mirroring existing tests around metadata parsing).
  - **Filter/search logic:** Pure functions that given a list of characters and a query return a filtered list—easy to run in Vitest without a browser.

- **Modules to test (optional):** Server actions with heavy mocking are lower priority unless regressions appear; integration tests against real Gemini remain behind environment flags as today.

- **Prior art:** The codebase already uses Vitest for library tests with optional integration when API keys are present; follow the same patterns and guards.

- **Manual QA:** Full dashboard flow (sidebar, grid, search, composer, redirect from old URL) before release.

---

## Out of Scope

- **Cross-project character grid** showing characters from multiple projects in one canvas (may be a later epic).
- **Global search** across all projects from one query (v1 is per-project).
- **Real-time collaboration** or multi-user cursors on the dashboard.
- **Redesign of marketing landing** or unauthenticated flows beyond necessary nav links.
- **Replacing character detail** with only a slide-over (may be future UX; v1 keeps the dedicated detail experience unless explicitly reprioritized).
- **New AI providers** beyond the current Google stack.

---

## Further Notes

- Execution order: establish **layout shell** → **full grid** → **search** → **bottom composer + redirect** → **aspect ratio** → **polish and cleanup**.
- Product should confirm **default assumptions** in the Solution section (per-project grid, detail route retained, `/projects` as entry) if any differ from stakeholder intent.
- After implementation, update agent-facing **repository guidance** only if route structure or commands change materially.
