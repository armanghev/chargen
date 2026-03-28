# CharGen frontend audit

**Date:** 2026-03-27  
**Scope:** `globals.css`, landing flow, authenticated app shells, generator/character flows, modals, shared components.  
**Method:** Systematic review against accessibility, performance, theming, responsive design, and frontend-design anti-patterns (documentation only — no code changes in the audit pass).

---

## Anti-patterns verdict

**Pass (with caveats).** The UI does **not** read as default “cyan/purple gradient on dark” AI chrome. The **Fable** direction is clear: warm paper (`#ebe3d6`), ink primary, terracotta accent, **Syne + Lora**, asymmetric landing layout, and editorial copy. That differentiates it from generic slop.

**Residual tells** (from the frontend-design skill’s DON’T list):

- **Glass-style header** — `backdrop-blur` on the landing header and app nav (`landing-page.tsx`, `nav.tsx`) is a mild glassmorphism cue; it’s limited, not wallpapered everywhere.
- **Card + shadow CTA block** — the bottom landing CTA is a centered bordered card with a heavy shadow — closer to a “marketing block” template than the more asymmetric hero.
- **Three numbered steps** — the “01 / 02 / 03” column is a common SaaS pattern; here it’s border-accent + typography, not identical icon-cards, so it’s softer than full “feature grid slop.”
- **Dead dark-mode hooks** — e.g. `dark:ring-white/6` on `hero-project-preview.tsx` while `:root` has no dark theme — unused complexity.

**Verdict:** Intentional brand voice beats generic AI aesthetics; a few patterns still echo common marketing templates.

---

## Executive summary

| Severity | Approx. count |
|----------|----------------|
| Critical | 1 |
| High | 4 |
| Medium | 6 |
| Low | 5 |

### Top risks

1. **Global arrow-key handlers** on the character family page steal **Left/Right** while typing in the variant **textarea** (and any other focusable control).
2. **Generator form labels** are not wired to fields (`htmlFor` / `id`), hurting screen readers and click-to-focus.
3. **Project delete** is **hover-only** on desktop — poor on touch / keyboard / screen magnification.
4. **Modal focus** — first `button` in the DOM is the full-screen overlay “Close” in delete/remove-bg modals; no focus trap; **Create project** modal relies on bubbling `Escape` without robust focus management.
5. **`z-100`** on two modals may be **invalid** in default Tailwind (stacking context risk vs `z-50` elsewhere).

**Quality score (subjective):** **B+** — strong visual identity and motion discipline; accessibility and a few interaction edge cases pull it down.

### Next steps

Fix keyboard conflict and label associations first; then modals (focus order, `z-index`); then hover-only affordances and polish.

---

## Detailed findings by severity

### Critical

#### 1. Arrow keys navigate gallery while focus is in a text field

| Field | Detail |
|-------|--------|
| **Location** | `components/character-family-gallery.tsx` — `useEffect` registering `window` `keydown` for `ArrowLeft` / `ArrowRight` (approx. lines 216–230). |
| **Severity** | Critical |
| **Category** | Accessibility / Keyboard |
| **Description** | Handlers run whenever `hasNav` is true, with **no** check for `event.target` being `input`, `textarea`, `[contenteditable]`, etc. |
| **Impact** | In the variant form, **Left/Right** move the portrait carousel instead of moving the caret — data entry is broken for keyboard users. |
| **WCAG** | 2.1.1 Keyboard (failure when essential interaction conflicts). |
| **Recommendation** | Ignore the shortcut when `document.activeElement` is an editable field, or scope listeners to the gallery `ref` with `tabIndex={0}` and only handle keys when the gallery has focus. |
| **Suggested command** | `/harden` |

---

### High

#### 2. Labels not associated with inputs in generator form

| Field | Detail |
|-------|--------|
| **Location** | `components/generator-form.tsx` — e.g. “Describe your character” / “Image prompt” / “Name” labels vs corresponding `textarea`/`input` (no shared `id` / `htmlFor`). |
| **Severity** | High |
| **Category** | Accessibility |
| **Description** | Visible labels exist but are not programmatically tied to controls. |
| **Impact** | Assistive tech may not announce the label; clicking the label does not focus the field. |
| **WCAG** | 1.3.1 Info and Relationships; 3.3.2 Labels or Instructions. |
| **Recommendation** | Add unique `id`s and `htmlFor`, or wrap controls in `<label>`. |
| **Suggested command** | `/harden` or `/clarify` |

#### 3. Project delete control only on hover

| Field | Detail |
|-------|--------|
| **Location** | `components/project-card.tsx` — `opacity-0 group-hover:opacity-100` on the delete affordance. |
| **Severity** | High |
| **Category** | Responsive / Interaction |
| **Impact** | Touch users and keyboard users may never discover delete; magnifier users may miss it. |
| **WCAG** | Related to 2.5.8 Target Size (Minimum) / consistent availability of actions. |
| **Recommendation** | Always show a visible control on small screens, or use a menu (`…`) that is always visible; ensure keyboard access. |
| **Suggested command** | `/adapt` |

#### 4. Modal stacking: `z-100` vs standard scale

| Field | Detail |
|-------|--------|
| **Location** | `delete-character-confirm-modal.tsx`, `remove-background-confirm-modal.tsx` — `className` includes `z-100`. |
| **Severity** | High (if class is a no-op) |
| **Category** | Theming / Layout |
| **Description** | Default Tailwind tiers are typically `z-0`…`z-50`. `z-100` may not generate a utility unless the theme extends it. |
| **Impact** | Modals could render **under** sticky headers, toasts, or Clerk UI if z-index does not apply. |
| **Recommendation** | Use `z-[100]` or extend `--z-modal` in theme; align with `create-project-modal` (`z-50`). |
| **Suggested command** | `/normalize` |

#### 5. Delete / remove-bg modals: initial focus on overlay button

| Field | Detail |
|-------|--------|
| **Location** | Same modal files — `panelRef.current?.querySelector('button')?.focus()` targets the **first** button (full-screen scrim). |
| **Severity** | High |
| **Category** | Accessibility |
| **Impact** | Focus lands on an invisible full-page “Close” control; dialog content is skipped; no focus trap — tab order can escape to the page behind. |
| **WCAG** | 2.4.3 Focus Order; 2.4.7 Focus Visible (modal patterns). |
| **Recommendation** | Focus the dialog panel’s first **in-panel** control, implement focus trap and return focus to trigger on close. |
| **Suggested command** | `/harden` |

---

### Medium

#### 6. Reference image thumbnails: empty `alt`

| Field | Detail |
|-------|--------|
| **Location** | `generator-form.tsx` — `alt=""` on preview `<img>`. |
| **Severity** | Medium |
| **Category** | Accessibility |
| **Description** | Decorative empty alt is acceptable if purely decorative; these previews convey which file is attached. |
| **Impact** | Screen reader users get no distinction between references. |
| **Recommendation** | `alt` like `Reference ${i + 1}` or derive from `file.name`. |
| **Suggested command** | `/harden` |

#### 7. Remove-reference control: 20×20px hit target

| Field | Detail |
|-------|--------|
| **Location** | `generator-form.tsx` — remove button `h-5 w-5`. |
| **Severity** | Medium |
| **Category** | Accessibility / Touch |
| **Impact** | Below ~44×44 CSS px comfortable target (WCAG 2.5.5 AAA / 2.5.8). |
| **Recommendation** | Increase tap area with padding + `min-h-[44px] min-w-[44px]` or invisible hit slop. |
| **Suggested command** | `/adapt` |

#### 8. Trait remove buttons in chips: 20×20px

| Field | Detail |
|-------|--------|
| **Location** | `generator-form.tsx` — `h-5 w-5` on trait × buttons. |
| **Severity** | Medium |
| **Category** | Same as above. |

#### 9. Global wheel listener with `preventDefault`

| Field | Detail |
|-------|--------|
| **Location** | `character-family-gallery.tsx` — `document` `wheel` capture, `passive: false`. |
| **Severity** | Medium |
| **Category** | Performance / UX |
| **Impact** | Can interfere with nested scroll or browser scroll chaining on large desktops; intentional but heavy-handed. |
| **Recommendation** | Revisit scope (only when pointer over layout region) or document as known tradeoff. |
| **Suggested command** | `/optimize` (if profiling shows jank) |

#### 10. `CreateProjectModal` Escape handling

| Field | Detail |
|-------|--------|
| **Location** | `create-project-modal.tsx` — `onKeyDown` on overlay; `stopPropagation` on inner panel may block bubbling in edge cases. |
| **Severity** | Medium |
| **Category** | Accessibility |
| **Recommendation** | Use `useEffect` + `window` keydown like other modals, or shared modal primitive. |
| **Suggested command** | `/harden` |

#### 11. Character detail: `text-amber-200` on paper background

| Field | Detail |
|-------|--------|
| **Location** | `character-family-gallery.tsx` — “Variant of …” link styling. |
| **Severity** | Medium |
| **Category** | Theming / Contrast |
| **Impact** | Amber on warm cream may fall short of 4.5:1 for small text — worth verifying with a contrast checker. |
| **Recommendation** | Use a token or darker amber from the ink scale. |
| **Suggested command** | `/colorize` or `/normalize` |

---

### Low

#### 12. Landing: skip link missing

| Field | Detail |
|-------|--------|
| **Location** | `landing-page.tsx` — no “Skip to main content.” |
| **Severity** | Low |
| **Category** | Accessibility |
| **Recommendation** | Add a visually hidden skip link targeting `main`. |
| **Suggested command** | `/harden` |

#### 13. `next/image` with `alt=""` in hero mini cards

| Field | Detail |
|-------|--------|
| **Location** | `hero-project-preview.tsx` — decorative marketing images; empty alt may be OK if the region explains content. |
| **Severity** | Low |
| **Recommendation** | Ensure `aria-label` on the region (already present) is enough; or short alt if you want richer SR experience. |

#### 14. Loading spinners

| Field | Detail |
|-------|--------|
| **Location** | Multiple components — spinners often lack `role="status"` / `aria-busy` on the owning button. |
| **Severity** | Low |
| **Category** | Accessibility |
| **Recommendation** | Tie busy state to buttons for SR users. |
| **Suggested command** | `/harden` |

#### 15. Single theme only; `dark:` classes in one component

| Field | Detail |
|-------|--------|
| **Location** | `hero-project-preview.tsx` |
| **Severity** | Low |
| **Category** | Theming |
| **Recommendation** | Remove dead `dark:` or add real dark theme in `globals.css`. |
| **Suggested command** | `/normalize` |

#### 16. App shell `main` without landmark in landing

| Field | Detail |
|-------|--------|
| **Note** | `landing-page.tsx` uses `<main ref={...}>` — good. App layout wraps children in `<main>` — good. |

---

## Patterns and systemic issues

- **Form labeling** — Strong in `character-variant-form` and `api-keys-section`; **weaker** in `generator-form` (simple/advanced).
- **Modal patterns** — **Inconsistent**: delete/remove-bg (body lock, Escape, `aria-*`) vs create-project (simpler overlay, `z-50`). No shared primitive → repeated bugs (focus, z-index, Escape).
- **Touch targets** — Gallery arrows meet ~44px; several small **×** / icon buttons do not.
- **Global shortcuts** — Window-level keys in the gallery need **input-awareness**.

---

## Positive findings

- **Distinct typography** — Syne + Lora and fluid `clamp` headings on the landing page.
- **Motion** — Landing uses **transform/opacity**, `prefers-reduced-motion` respected in CSS; gallery slide uses **transform** with reasonable easing (`cubic-bezier(0.25, 1, 0.5, 1)`), not bounce.
- **Theme tokens** — Central CSS variables and `@theme inline` in `globals.css`; tinted neutrals, not pure #000/#fff.
- **Marketing hero** — `HeroProjectPreview` uses a proper `role="region"` and `aria-label`.
- **Delete modal copy** — Destructive action styling and clear consequence text.
- **Clerk appearance** — Colors aligned with the Fable palette in `app/layout.tsx`.

---

## Recommendations by priority

1. **Immediate:** Fix **arrow-key vs textarea** conflict; add **label/id** wiring in `generator-form`; verify or fix **`z-100`**; improve **modal focus** (first focus in dialog, trap).
2. **Short term:** **Project card** delete discoverability; **touch targets** on small icon buttons; **contrast** check for amber variant link.
3. **Medium term:** **Unify modal** behavior (focus trap, Escape, scroll lock, z-index); optional **skip link** on landing.
4. **Long term:** **Dark mode** or remove stray `dark:`; performance review of **wheel** listener; spinner **live regions**.

---

## Suggested commands for fixes

| Command | Use for |
|---------|---------|
| `/harden` | Keyboard conflicts, labels, modals, touch targets, skip link, busy states |
| `/normalize` | z-index layers, tokens, remove dead `dark:` |
| `/adapt` | Hover-only delete, responsive/touch |
| `/colorize` or `/normalize` | Amber-on-cream contrast |
| `/optimize` | Wheel listener / scroll (only if measured) |
| `/polish` | After structural fixes, spacing and focus rings |

---

---

## Remediation status (polish pass, 2026-03-27)

Structural items below were verified in code or addressed in this pass:

| Finding | Status |
|---------|--------|
| Arrow keys vs textarea (`character-family-gallery`) | **Resolved** — `isEditableTarget(document.activeElement)` skips gallery nav while typing. |
| Generator label / id wiring | **Resolved** — `useId()`-based `htmlFor` / `id` on simple + advanced fields. |
| Modal `z-index` | **Resolved** — `@theme` defines `--z-modal: 100`; modals use `z-modal`. |
| Delete / remove-bg focus & Tab trap | **Resolved** — initial focus on Cancel; `getFocusableIn(panel)` trap; overlay uses `tabIndex={-1}`. |
| Wheel forwarding | **Scoped** — listener on `layoutRef`, not `document`. |
| Variant link contrast | **Resolved** — `text-link` tokens on cream background. |
| Reference `alt` & touch targets (`generator-form`) | **Resolved** — descriptive alts; 44px slop on remove controls; trait chips use min 44px hit areas. |
| Skip link (`landing-page`) | **Resolved** — `#main-content` skip link + `z-skip-link`. |
| **Project delete hover-only** | **Addressed** — delete control always visible (`project-card`). |
| **Create project focus** | **Addressed** — programmatic focus to name field on open; `Escape` via `window` keydown. |
| Remove-bg preview loading | **Addressed** — `role="status"` + `aria-live="polite"` on loading region. |

Optional follow-ups: shared modal primitive, `inert` on page behind dialogs, profiling the wheel handler, or a future real dark theme vs removing any stray `dark:` utilities if reintroduced.

---

*Original audit below documents the review; remediation rows above reflect follow-up work.*
