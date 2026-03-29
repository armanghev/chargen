# Dashboard Phase 5 — Generation output aspect ratio

**Goal:** Let users pick an **aspect ratio** (and implied output shape) for **new** character images and variants; wire the choice through **server actions** into **`lib/gemini.ts`**, with **per-model capability checks**, safe fallbacks, and clear UI when a combination is unsupported.

**Architecture:** Introduce a small **domain type** (e.g. `AspectRatioId`) and a **capability map** keyed by `ModelKey` (`flash` | `standard` | `pro`). **Image generation** stays centralized in `generateCharacterImage` (and flows through `generateCharacter`, `generateCharacterAdvanced`, `generateCharacterVariant`). Pass provider-specific fields on `generateContent` via **`generationConfig`** using values that match the **current Google Generative Language API** for each `MODELS[modelKey]` string; the installed `@google/generative-ai` typings may **not** list `imageConfig` yet—use a **narrow cast** or a tiny **request-body helper** if the SDK lags the REST API. **Simple mode** (`generateSimpleAction`) always uses **Flash** today—still pass the user’s ratio for that path. **Optional persistence:** add a nullable `output_aspect_ratio` (or similar) column on `characters` only if product wants history in DB; otherwise store nothing and rely on pixels in `imageUrl` / R2.

**Tech Stack:** Next.js 16 Server Actions, `@google/generative-ai`, TypeScript, Vitest (`lib/__tests__/gemini.test.ts`), Drizzle (only if persisting ratio)

**Spec reference:** `tasks/dashboard-ui-redesign.md` (Phase 5), `tasks/prd-dashboard-ui-redesign.md` (FR 17–18, aspect module)

---

## Prerequisites

- Phase **4** complete: bottom **`GeneratorForm`** on **`/dashboard/[projectId]`**, server actions in **`app/(app)/dashboard/[id]/actions.ts`**, variant flow in **`app/(app)/dashboard/[id]/characters/[charId]/actions.ts`**.

---

## File map (create / modify)

| File | Responsibility |
|------|----------------|
| `lib/gemini.ts` | Define aspect ratio union + **allowed sets per `ModelKey`**; extend **`generateCharacterImage`** (and any shared helper) to accept optional ratio and set API config; export **`aspectRatioSupported(modelKey, ratioId)`** (or equivalent) for UI. |
| `lib/__tests__/gemini.test.ts` | **Pure tests** for parsing/capability helpers (no API key). Optional skipped integration test that requests a non-default ratio when `GEMINI_API_KEY` is set. |
| `app/(app)/dashboard/[id]/actions.ts` | Add **`aspectRatio`** (or `aspectRatioId`) parameter to **`generateSimpleAction`** and **`generateAdvancedAction`**; validate server-side; pass through to `generateCharacter` / `generateCharacterAdvanced`. |
| `app/(app)/dashboard/[id]/characters/[charId]/actions.ts` | Add same parameter to **`createCharacterVariantAction`**; pass through to **`generateCharacterVariant`**. |
| `components/generator-form.tsx` | Segmented control or **Select** for ratio; disable or hide options per **`modelKey`**; include in **`generateSimpleAction` / `generateAdvancedAction`** calls; default **1:1** (or model default). |
| `components/character-variant-form.tsx` | Same control + wiring for **`createCharacterVariantAction`**. |
| `db/schema.ts` | **Optional:** new nullable `text` column on `characters` for stored ratio id. |
| `db/queries.ts` | **Optional:** pass column in **`createCharacter`** if schema extended. |
| `drizzle/` | **Optional:** migration from `pnpm db:generate` if schema changes. |
| `app/api/characters/[id]/export/route.ts` | **No change** expected (streams bytes from URLs). |
| `app/api/characters/[id]/download/route.ts` | **No change** expected (**sharp** normalizes to PNG regardless of source dimensions). |

**Docs to verify before coding (exact REST field names change):** Google AI / Gemini **image generation** docs for **`gemini-2.5-flash-image`**, **`gemini-3-pro-image-preview`**, and **Imagen** model **`imagen-4.0-generate-001`** as used in `MODELS`—confirm whether **`imageConfig.aspectRatio`** (or model-specific enum) applies to each ID.

---

### Task 1: Capability matrix and API mapping (library-only)

**Files:**
- Modify: `lib/gemini.ts`
- Test: `lib/__tests__/gemini.test.ts`

- [ ] **Step 1: Write failing tests for pure helpers**

Add tests for (adjust names to match implementation):

```ts
import { describe, it, expect } from 'vitest'
import {
  aspectRatioSupportedForModel,
  normalizeAspectRatioId,
  // or whatever you export
} from '../gemini'

describe('aspect ratio helpers', () => {
  it('rejects unknown aspect ratio id', () => {
    expect(() => normalizeAspectRatioId('99:1')).toThrow()
  })

  it('flash supports 1:1 and 16:9 when configured', () => {
    expect(aspectRatioSupportedForModel('flash', '1:1')).toBe(true)
    // add assertions per your final matrix
  })
})
```

Run: `pnpm exec vitest run lib/__tests__/gemini.test.ts`

Expected: **FAIL** (helpers not exported / not implemented).

- [ ] **Step 2: Implement types and capability functions**

In `lib/gemini.ts`:

- Define a **closed set** of UI ratios, e.g. `'1:1' | '3:4' | '4:3' | '16:9' | '9:16'` (trim to what **all** supported models share, or **intersect** per model in the UI).
- Implement **`aspectRatioSupportedForModel(modelKey, ratio)`** returning boolean.
- Document in a short comment **which official API ratios** each model accepts (link or model id comment).

- [ ] **Step 3: Run tests**

Run: `pnpm exec vitest run lib/__tests__/gemini.test.ts`

Expected: **PASS**

- [ ] **Step 4: Commit**

```bash
git add lib/gemini.ts lib/__tests__/gemini.test.ts
git commit -m "feat(gemini): aspect ratio types and per-model capability helpers"
```

---

### Task 2: Pass aspect ratio into `generateContent`

**Files:**
- Modify: `lib/gemini.ts` (primarily `generateCharacterImage` and signatures of `generateCharacter`, `generateCharacterAdvanced`, `generateCharacterVariant`)
- Test: `lib/__tests__/gemini.test.ts` (optional: extend skip-if-Gemini test)

- [ ] **Step 1: Extend `generateCharacterImage` signature**

Add optional final argument, e.g. `aspectRatio?: AspectRatioId`, defaulting to **`1:1`** or **`undefined`** (= provider default).

Inside `generateCharacterImage`, after building `parts`:

- Call `model.generateContent(parts, { timeout: IMAGE_REQUEST_MS, generationConfig: { ... } })` where `generationConfig` includes the **documented** image output config for that model.
- If the TypeScript type for `GenerationConfig` omits fields, use a **satisfies** pattern or `as GenerationConfig & { imageConfig?: ... }` without weakening validation elsewhere.

- [ ] **Step 2: Thread through wrappers**

Update **`generateCharacter`**, **`generateCharacterAdvanced`**, **`generateCharacterVariant`** to accept optional aspect ratio and forward to **`generateCharacterImage`**.

- [ ] **Step 3: Run typecheck and unit tests**

Run: `pnpm exec tsc --noEmit && pnpm exec vitest run lib/__tests__/gemini.test.ts`

Expected: clean.

- [ ] **Step 4: Optional integration check**

With `GEMINI_API_KEY` set:

Run: `pnpm exec vitest run lib/__tests__/gemini.test.ts`

Extend the existing `generateCharacterImage` test to pass `'16:9'` (or another supported ratio) and **loosely** assert dimensions if you decode headers (optional); otherwise manual dev check in Step 5.

- [ ] **Step 5: Commit**

```bash
git add lib/gemini.ts lib/__tests__/gemini.test.ts
git commit -m "feat(gemini): pass aspect ratio into image generateContent"
```

---

### Task 3: Server actions validation and threading

**Files:**
- Modify: `app/(app)/dashboard/[id]/actions.ts`
- Modify: `app/(app)/dashboard/[id]/characters/[charId]/actions.ts`

- [ ] **Step 1: Import shared type/helper from `@/lib/gemini`**

Use the same **`AspectRatioId`** (or string + parse) as the client will send.

- [ ] **Step 2: Add parameter to `generateSimpleAction`**

After auth/project checks, parse `aspectRatio` from arguments; if unsupported for **`flash`**, `throw new Error('...')` with a **user-safe** message (Flash is the only model in simple flow).

Pass ratio into **`generateCharacter(..., aspectRatio)`**.

- [ ] **Step 3: Add parameter to `generateAdvancedAction`**

Validate against **`modelKey`** using **`aspectRatioSupportedForModel`**.

Pass into **`generateCharacterAdvanced`**.

- [ ] **Step 4: Add parameter to `createCharacterVariantAction`**

Same validation; pass into **`generateCharacterVariant`** (extend that function’s signature in `lib/gemini.ts` if not done in Task 2).

- [ ] **Step 5: Run lint**

Run: `pnpm lint`

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add 'app/(app)/dashboard/[id]/actions.ts' 'app/(app)/dashboard/[id]/characters/[charId]/actions.ts'
git commit -m "feat: validate and pass aspect ratio through dashboard generation actions"
```

---

### Task 4: Composer and variant UI

**Files:**
- Modify: `components/generator-form.tsx`
- Modify: `components/character-variant-form.tsx`

- [ ] **Step 1: Add ratio state and control in `generator-form`**

- Default: **`1:1`**.
- When **`modelKey`** changes, if current ratio is unsupported, **reset** to the first supported option or show inline helper text.
- Use **shadcn `Select`** or **toggle group** consistent with existing model picker styling.
- **`aria-label`** / visible label: e.g. “Output aspect ratio”.

- [ ] **Step 2: Pass ratio into server actions**

Extend **`generateSimpleAction`** and **`generateAdvancedAction`** calls with the new argument (order matches server signature).

- [ ] **Step 3: Mirror in `character-variant-form`**

Same control + **`createCharacterVariantAction`** arguments.

- [ ] **Step 4: Run lint**

Run: `pnpm lint`

- [ ] **Step 5: Commit**

```bash
git add components/generator-form.tsx components/character-variant-form.tsx
git commit -m "feat: aspect ratio controls in generation and variant forms"
```

---

### Task 5: Optional — persist ratio on `characters`

**Files:**
- Modify: `db/schema.ts`
- Modify: `db/queries.ts` (`createCharacter` insert shape)
- Create: `drizzle/XXXX_....sql` (via `pnpm db:generate`)

Skip entire task if product defers history.

- [ ] **Step 1: Add nullable column** `output_aspect_ratio` **(text)**

- [ ] **Step 2: Run** `pnpm db:generate` **and review SQL**

- [ ] **Step 3: Pass value from server actions** into **`createCharacter`**

- [ ] **Step 4: Commit**

```bash
git add db/schema.ts db/queries.ts drizzle/
git commit -m "feat(db): store optional output aspect ratio on characters"
```

---

### Task 6: Verification

**Files:**
- None required; manual + commands

- [ ] **Step 1: Automated checks**

Run: `pnpm lint && pnpm test && pnpm build`

Expected: all pass.

- [ ] **Step 2: Manual matrix**

For each **model** (Flash, Standard, Pro): pick a **supported** ratio, generate; open **download** and **export zip**; confirm files open and dimensions look correct. Pick an **unsupported** pair (if any): UI should **disable** or server returns a **clear error** toast.

- [ ] **Step 3: Commit** (only if fixes)

```bash
git add -A
git commit -m "chore: verify aspect ratio end-to-end"
```

---

## Exit criteria (Phase 5)

- **Generated images** respect the selected ratio for **each model** that the API supports; unsupported pairs are **not** silently wrong (disabled UI and/or explicit error).
- **Simple** and **advanced** dashboard generation and **character variants** all use the same **library-level** behavior.
- **`app/api/characters/.../export`** and **`.../download`** remain **functional** for non-square PNGs.

---

## Deferred (not Phase 5)

- **Cross-project** or **API** body fields listing aspect ratio (unless Task 5 added DB and you choose to expose it).
- **Persisting last-used ratio** per user/project in DB or **localStorage** (Phase 0 open question)—can follow in a small UX pass after pipeline works.
