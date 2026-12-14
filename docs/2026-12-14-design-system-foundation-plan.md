# Design System Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Phoenix page renders with the approved tokens, components, focus and motion language, in light and dark, with every colour pair at WCAG 2.2 AA.

**Architecture:** Change the CSS tokens in `index.css`, the Tailwind theme, and the shared shadcn components in place; pages inherit them. Guard the result with three small tests (contrast of every token pair, required base CSS rules, no arbitrary sizes or fill-as-text), plus before/after screenshots.

**Tech Stack:** React 19.3, TypeScript 5.8, Vite 7, Tailwind 3.4 (+ tailwindcss-animate), shadcn/ui (Radix), sonner 2, react-router-dom 7, Vitest + Testing Library.

**Spec:** `docs/2026-12-14-design-system-foundation-design.md` (binding values: `docs/2026-12-14-ux-research-2/06-design-system.md`)

## Global Constraints

- No new dependencies.
- Keep every existing token name; values stay HSL triplets `H S% L%` (so `bg-x/10` keeps working).
- `--code-*`, `--illustration-accent`, `--sidebar-active`, `--sidebar-border` stay unchanged.
- No layout, copy or behaviour change. Existing tests pass unchanged, except class assertions that name a replaced class.
- Out of scope: report items 16 and 18, `panel`/`now` transitions, 44 px coarse-pointer targets, loading/error/success component states.
- Web tests: `cd web-app && npx vitest run <file>`; full: `npx vitest run && npm run build`.
- One commit per task, `feat(design): …`. Branch `feat/design-system` (exists).

## Review Focus

1. Text that uses a fill colour (`text-primary`, `text-destructive`, …) instead of its `-ink` drops below AA, mostly in dark (new dark primary is darker) → Task 5 guard test `no fill colour used as text`.
2. Toasts at the bottom right on a 390 px phone can cover the primary button ("Kirim log") → Task 7 after-screenshot with a toast open at 390 px; if covered, set sonner `offset` / `mobileOffset` so it sits above the card footer.
3. The 2 px outline with `outline-offset: 2px` is clipped inside `overflow-hidden` parents (cards, dialog body, calendar) → Task 7 keyboard pass on each page, note every clipped control and fix it with `focus-visible:outline-offset-[-2px]` on that control.
4. Radix dialog/sheet unmount waits for `animationend`; reduced motion must keep a (0.01 ms) animation, never `animation: none` on them → Task 2 test `reduced motion keeps animations but makes them instant`.
5. A dialog taller than a phone screen must scroll inside, with its footer reachable → Task 7 after-screenshot of "Pengaturan Generate" at 390 × 700.

---

### Task 0: "Before" screenshots (no code change)

**Files:** none in the repo. Output: `/private/tmp/claude-501/s/120992341005/scratchpad/ds-before/*.png`

- [ ] **Step 1: Start the dev server** — `cd web-app && npx vite --port 3001 --strictPort` (background). Expected: "Local: http://localhost:3001/".
- [ ] **Step 2: Capture 16 screenshots** with the Playwright MCP tool (`browser_run_code_unsafe`), using the mock setup in the design doc's Verification section (init script for localStorage and a fake `chrome.runtime.sendMessage`; `page.route` fixtures for Shelia today/access/shifts/admin list/month, MagangHub daily-logs, remind-api, Logbook). Pages: `/`, `/riwayat`, `/log-api`, `/ubah-absen`. Themes: `localStorage['shelia-theme']` = `light` and `dark`. Widths: 1440 × 1000 and 390 × 844. File names `<page>-<theme>-<width>.png`.
  Expected: 16 files, each showing real content (no blank page, no error banner from a missing fixture).
- [ ] **Step 3: Stop the dev server.** No commit.

---

### Task 1: Colour tokens and the contrast test

**Files:**
- Create: `web-app/src/lib/tokens.test.ts`
- Modify: `web-app/src/index.css` (`:root` and `.dark` token blocks), `web-app/tailwind.config.ts` (`colors.inverse`)

**Interfaces:**
- Produces: CSS variables `--inverse`, `--inverse-foreground`, `--inverse-link` (both themes) and Tailwind colours `inverse` (`DEFAULT`, `foreground`, `link`).

- [ ] **Step 1: Write the failing test** `tokens.test.ts`. It reads `src/index.css` as text (`node:fs`), extracts the `:root { … }` and `.dark { … }` blocks inside `@layer base`, parses `--name: H S% L%;`, converts HSL → sRGB → relative luminance (WCAG 2.x formula), and asserts, for **each theme**:

```ts
const TEXT: [string, string][] = [
  ...['background', 'card', 'muted', 'popover'].flatMap((bg) => [['foreground', bg], ['muted-foreground', bg]] as [string, string][]),
  ['primary-ink', 'card'], ['primary-foreground', 'primary'], ['success-ink', 'card'], ['warning-ink', 'card'],
  ['info-ink', 'card'], ['destructive-ink', 'card'], ['destructive-foreground', 'destructive'],
  ['sidebar-foreground', 'sidebar'], ['sidebar-accent-foreground', 'sidebar-accent'],
  ['inverse-foreground', 'inverse'], ['inverse-link', 'inverse'],
]                                                   // each ≥ 4.5
const UI: [string, string][] = [['input', 'card'], ['input', 'background'], ['ring', 'background'], ['ring', 'card'],
  ['success', 'card'], ['destructive', 'card'], ['primary', 'card']]   // each ≥ 3
// Tints: X-ink on (X at alpha over card) ≥ 4.5. Light: success/info/destructive .10, warning .15, primary .05.
// Dark: success/info/destructive/warning .15, primary .10.
```
  The failure message names the pair, the theme and the ratio.

- [ ] **Step 2: Run it and see it fail** — `npx vitest run src/lib/tokens.test.ts`. Expected: FAIL, e.g. `input on card (light) 1.43 < 3` and `inverse… missing`.

- [ ] **Step 3: Set the tokens.** `:root`:

```
--background: 0 0% 98%;   --card: 0 0% 100%;   --popover: 0 0% 100%;   --muted: 240 10% 96.1%;
--secondary/--accent: same as --muted;   --foreground/--card-foreground/--popover-foreground/--accent-foreground: 224 77.4% 12.2%;
--secondary-foreground: 224 22% 38% (unchanged);   --muted-foreground: 225 14.9% 46.1%;   --border: 240 19% 91.8%;
--input: 233 11.6% 57.8%;   --primary: 213 100% 42%;   --primary-foreground: 0 0% 100%;   --primary-ink: 212 100% 41%;
--ring: 213 100% 42%;   --success: 142 80.1% 35.5%;   --success-foreground: 0 0% 100%;   --success-ink: 141 78.1% 26.9%;
--warning: 43 100% 48.2%;   --warning-foreground: 224 77% 12% (unchanged);   --warning-ink: 32 95.1% 32%;
--info: 259 80.8% 57.1%;   --info-foreground: 0 0% 100%;   --info-ink: 263 69.3% 42.2%;
--destructive: 346 84.3% 44.9%;   --destructive-foreground: 0 0% 100%;   --destructive-ink: 345 86.8% 38.6%;
--sidebar: 240 20% 14.7%;   --sidebar-foreground: 237 10.8% 63.5%;   --sidebar-accent: 240 17.6% 20%;   --sidebar-accent-foreground: 0 0% 100%;
--inverse: 240 20% 14.7%;   --inverse-foreground: 0 0% 100%;   --inverse-link: 212 100% 77.8%;
```
  `.dark`:
```
--background: 240 20% 6.9%;   --card: 240 17% 10.4%;   --popover: 240 15.2% 12.9%;   --muted (and --secondary, --accent): 240 14.7% 14.7%;
--foreground (and card/popover/accent/secondary -foreground): 233 31% 94.3%;   --muted-foreground: 232 14.1% 66.7%;
--border: 240 14.3% 17.8%;   --input: 232 12.3% 47.8%;   --primary: 216 83.6% 52.2%;   --primary-foreground: 0 0% 100%;
--primary-ink: 216 100% 74.5%;   --ring: 217 100% 67.8%;   --success: 141 79.2% 43.3%;   --success-foreground: 224 77.4% 12.2%;
--success-ink: 142 69.2% 58%;   --warning: 43 100% 48.2%;   --warning-foreground: 224 77% 12%;   --warning-ink: 41 89.2% 63.5%;
--info: 259 80.8% 57.1%;   --info-foreground: 0 0% 100%;   --info-ink: 260 100% 82.5%;   --destructive: 346 69.1% 51.8%;
--destructive-foreground: 0 0% 100%;   --destructive-ink: 346 100% 73.9%;   --sidebar: 240 23.1% 5.1%;
--sidebar-foreground: 237 10.8% 63.5%;   --sidebar-accent: 240 17.6% 13.3%;   --sidebar-accent-foreground: 0 0% 100%;
--inverse: 240 17.6% 20%;   --inverse-foreground: 0 0% 100%;   --inverse-link: 212 100% 77.8%;
```
  (Converted from report 06 §2.1 hex; checked: every pair passes.) Add `inverse: { DEFAULT, foreground, link }` to `tailwind.config.ts` colours in the same `hsl(var(--x) / <alpha-value>)` form. Update the header comments that quote old hex values.

- [ ] **Step 4: Run it and see it pass** — `npx vitest run src/lib/tokens.test.ts`. Expected: PASS. Then `npx vitest run`. Expected: all pass.
- [ ] **Step 5: Commit** — `feat(design): colour tokens from the design system, with a contrast test for every pair`

---

### Task 2: Base rules, motion tokens, radius and type scale

**Files:**
- Create: `web-app/src/lib/baseCss.test.ts`
- Modify: `web-app/src/index.css` (base layer, keyframes), `web-app/tailwind.config.ts` (`borderRadius`, `fontSize`, `transitionDuration`, `transitionTimingFunction`, `keyframes`, `animation`)

**Interfaces:**
- Produces: CSS variables `--dur-tap|fade|state|enter|travel` (120/200/300/400/600 ms), `--ease-out` `cubic-bezier(.2,.8,.2,1)`, `--ease-in` `cubic-bezier(.2,0,1,.9)`, `--ease-spring` `cubic-bezier(.34,1.56,.64,1)`; Tailwind `duration-tap|fade|state|enter|travel`, `ease-out|in|spring`, `rounded-xs`, `text-label`, `animate-shimmer`.

- [ ] **Step 1: Write the failing tests** `baseCss.test.ts` (reads `src/index.css` text; imports `../../tailwind.config`):

```ts
test('global focus ring', () => expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid hsl\(var\(--ring\)\);[^}]*outline-offset:\s*2px/))
test('color-scheme and scroll padding', () => {
  expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light/); expect(css).toMatch(/\.dark\s*\{[^}]*color-scheme:\s*dark/)
  expect(css).toMatch(/scroll-padding-top:\s*4\.5rem/)
})
test('reduced motion keeps animations but makes them instant', () => {
  const rm = css.slice(css.indexOf('prefers-reduced-motion'))
  for (const r of ['animation-duration: 0.01ms', 'animation-delay: 0s', 'transition-duration: 0.01ms', 'transition-delay: 0s', 'scroll-behavior: auto']) expect(rm).toContain(r)
  expect(rm.slice(0, rm.indexOf('}\n}'))).not.toMatch(/animation:\s*none/)
})
test('motion tokens', () => {
  for (const [k, v] of [['tap', 120], ['fade', 200], ['state', 300], ['enter', 400], ['travel', 600]]) expect(css).toContain(`--dur-${k}: ${v}ms`)
  expect(config.theme.extend.transitionDuration).toMatchObject({ tap: '120ms', fade: '200ms', state: '300ms', enter: '400ms', travel: '600ms' })
  expect(config.theme.extend.transitionTimingFunction).toMatchObject({ out: 'cubic-bezier(.2,.8,.2,1)', in: 'cubic-bezier(.2,0,1,.9)', spring: 'cubic-bezier(.34,1.56,.64,1)' })
})
test('radius, type, tabular numbers', () => {
  expect(css).toContain('--radius: 0.75rem')
  expect(config.theme.extend.borderRadius).toMatchObject({ lg: 'var(--radius)', md: 'calc(var(--radius) - 4px)', sm: 'calc(var(--radius) - 6px)', xs: '4px' })
  expect(config.theme.extend.fontSize.label).toEqual(['13px', '20px'])
  expect(css).toMatch(/font-feature-settings:\s*'tnum' 1, 'cv11' 1/)
})
test('unused animations are gone', () => { for (const n of ['slide-in', 'fadeIn', 'slideUp']) expect(css).not.toContain(`@keyframes ${n}`)
  for (const n of ['reason-glow', 'point-left']) expect(Object.keys(config.theme.extend.keyframes)).not.toContain(n) })
```

- [ ] **Step 2: Run them and see them fail** — `npx vitest run src/lib/baseCss.test.ts`. Expected: FAIL (each test).
- [ ] **Step 3: Implement** in `index.css` base layer: the focus rule (`:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px; }`), `color-scheme` on `:root`/`.dark`, `html { scroll-padding-top: 4.5rem }`, the motion variables on `:root`, `body { font-feature-settings: 'tnum' 1, 'cv11' 1 }`, and the reduced-motion block from report 06 §4.5 **without** its `.spin` and `.undo .fg` lines (those elements arrive with the page redesigns). Remove the `slide-in`, `fadeIn`, `slideUp` keyframes and classes (no users). In Tailwind: the radius scale, `fontSize.label: ['13px','20px']`, the durations and easings, keyframe `shimmer` (`background-position` 200% → -200%) with animation `shimmer 1.2s linear infinite`, and delete `reason-glow` and `point-left` (no users). Keep `progress-sweep`, accordion, collapsible.
- [ ] **Step 4: Run them and see them pass** — `npx vitest run src/lib/baseCss.test.ts`, then `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(design): focus ring, reduced motion, motion tokens, radius and type scale`

---

### Task 3: Button, fields, card, skeleton

**Files:**
- Create: `web-app/src/components/ui/button.test.tsx`
- Modify: `web-app/src/components/ui/{button,input,textarea,select,card,skeleton}.tsx`, `web-app/src/features/maganghub/MagangHubCard.tsx` and `LocationPicker.tsx` (remove `focus-visible:ring-0`)

- [ ] **Step 1: Write the failing test** `button.test.tsx`:

```ts
it('sizes, focus and disabled follow the system', () => {
  render(<><Button size="sm">a</Button><Button>b</Button><Button size="lg">c</Button><Button variant="link">d</Button></>)
  const [sm, md, lg, link] = screen.getAllByRole('button')
  expect(sm.className).toMatch(/\bh-8\b/); expect(md.className).toMatch(/\bh-9\b/); expect(lg.className).toMatch(/\bh-11\b/)
  for (const b of [sm, md, lg]) { expect(b.className).not.toMatch(/focus-visible:ring/); expect(b.className).toMatch(/disabled:opacity-45/); expect(b.className).toMatch(/active:scale-\[\.97\]/) }
  expect(link.className).toMatch(/text-primary-ink/)
})
```
- [ ] **Step 2: Run it and see it fail** — `npx vitest run src/components/ui/button.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** (values from report 06 §3 and migration items 9, 10, 8, 13):
  - `button.tsx` base: `rounded-md text-sm font-semibold transition-[background-color,box-shadow,transform] duration-fade ease-out active:scale-[.97] disabled:pointer-events-none disabled:opacity-45`, no `focus-visible:*`. Default variant: `bg-primary text-primary-foreground hover:bg-primary/90 hover:shadow-[0_2px_6px_rgb(7_20_55/.12)]`. Outline: `border border-input bg-card hover:bg-muted`. Ghost: `hover:bg-muted`. Link: `text-primary-ink underline-offset-4 hover:underline`. Sizes: `sm h-8 px-3 text-label`, `default h-9 px-4`, `lg h-11 px-5`, `icon size-9`.
  - `input.tsx`, `select.tsx` trigger, `textarea.tsx`: remove `focus-visible:ring-1 focus-visible:ring-ring` / `focus:ring-*`; add `bg-card hover:border-muted-foreground focus-visible:border-ring aria-[invalid=true]:border-destructive transition-colors duration-fade`; textarea `min-h-[72px] leading-[22px]`; keep `text-base md:text-sm` on fields (16 px on phones).
  - `card.tsx`: `rounded-lg border bg-card text-card-foreground` (no shadow).
  - `skeleton.tsx`: `rounded-md bg-[linear-gradient(90deg,hsl(var(--muted))_0%,hsl(var(--border))_50%,hsl(var(--muted))_100%)] bg-[length:200%_100%] animate-shimmer`.
  - Remove the two `focus-visible:ring-0` (MagangHubCard `READ_ONLY`, LocationPicker).
- [ ] **Step 4: Run** — `npx vitest run`. Expected: all PASS (fix only class assertions that named a replaced class).
- [ ] **Step 5: Commit** — `feat(design): button, field, card and skeleton states`

---

### Task 4: Dialog, sheet, toasts

**Files:**
- Create: `web-app/src/components/ui/sonner.test.tsx`
- Modify: `web-app/src/components/ui/{dialog,sheet,sonner}.tsx`, `web-app/src/features/maganghub/MagangHubCard.tsx:105`, `web-app/src/features/maganghub/GenerateLog.tsx:95`, `web-app/src/features/maganghub/MagangHubCard.test.tsx` (one new test)

- [ ] **Step 1: Write the failing tests**

```ts
// sonner.test.tsx
it('toasts sit at the bottom right, at most 3', async () => {
  render(<Toaster />); act(() => { toast('a') })
  const t = await screen.findByText('a'); const host = t.closest('[data-sonner-toaster]')!
  expect(host.getAttribute('data-y-position')).toBe('bottom'); expect(host.getAttribute('data-x-position')).toBe('right')
})
// MagangHubCard.test.tsx, describe('MagangHubCard Kosongkan')
it('the undo toast stays for 10 s, not the default 4.5 s', async () => {
  // fake timers (shouldAdvanceTime), Kosongkan with a draft, advance 6000 ms → 'Batalkan' still in the document
})
```
- [ ] **Step 2: Run them and see them fail** — `npx vitest run src/components/ui/sonner.test.tsx src/features/maganghub/MagangHubCard.test.tsx`. Expected: the 2 new tests FAIL.
- [ ] **Step 3: Implement**
  - `dialog.tsx`: overlay `bg-black/50 dark:bg-black/60`; content `bg-popover rounded-lg border shadow-[0_12px_32px_rgb(0_0_0/.22)] dark:shadow-[0_12px_32px_rgb(0_0_0/.6)] max-h-[calc(100dvh-2rem)] overflow-y-auto`, `data-[state=open]:duration-200 data-[state=closed]:duration-[120ms] data-[state=open]:ease-out data-[state=closed]:ease-in fade + zoom-95`; remove the `slide-in-from-left-1/2`, `slide-in-from-top-[48%]` (and out) classes; footer `gap-2`; title `text-base font-semibold`.
  - `sheet.tsx`: `bg-popover`, open 300 / closed 200 (was 500 / 300), same shadow as dialog, title `text-base font-semibold`.
  - `sonner.tsx`: `position="bottom-right"`, no `richColors`, `duration={4500}`, `visibleToasts={3}`; `toastOptions.classNames`: toast `bg-inverse text-inverse-foreground border-0 rounded-lg shadow-[0_12px_32px_rgb(0_0_0/.22)]`, description `text-inverse-foreground/80`, actionButton `bg-transparent text-inverse-link font-semibold focus-visible:outline-[hsl(var(--inverse-link))]`.
  - Undo toasts: add `duration: 10_000` to the two `toast(...)` calls that pass `action` (MagangHubCard.tsx:105, GenerateLog.tsx:95).
- [ ] **Step 4: Run** — `npx vitest run`. Expected: all PASS.
- [ ] **Step 5: Commit** — `feat(design): dialog, sheet and toast surfaces and motion`

---

### Task 5: Type and spacing sweep, with guard tests

**Files:**
- Create: `web-app/src/test/classGuard.test.ts`
- Modify: the 20 files that use arbitrary text sizes (list: `grep -rlE "text-\[(10|11|11\.5|12\.5|13|13\.5|15)px\]|\btext-lg\b" src --include=*.tsx`), the files with off-grid spacing, `web-app/src/pages/UbahAbsen.tsx:17`

- [ ] **Step 1: Write the failing tests** `classGuard.test.ts` (reads every `src/**/*.tsx` except `*.test.tsx`, with `node:fs`):

```ts
test('no arbitrary text sizes', () => expect(hits(/text-\[\d+(\.\d+)?px\]|\btext-lg\b/)).toEqual([]))
test('spacing on the 4 px grid', () => expect(hits(/\b(m|p|mt|mb|ml|mr|mx|my|pt|pb|pl|pr|px|py|gap|gap-x|gap-y|space-x|space-y)-(2\.5|3\.5)\b|\bgap(-[xy])?-\[\d+px\]/)).toEqual([]))
test('no fill colour used as text', () => expect(hits(/\btext-(primary|success|warning|info|destructive)(\/\d+)?(?![-\w])/)).toEqual([]))
// hits(re) → ['path:line: match', …]
```
- [ ] **Step 2: Run them and see them fail** — `npx vitest run src/test/classGuard.test.ts`. Expected: FAIL with the current list (58 sizes, ~25 spacing, 2 fill-as-text).
- [ ] **Step 3: Replace.** Text: `13px`→`text-label`; `15px`→`text-base`; `13.5px`→`text-sm`; `12.5px`, `11.5px`, `11px`, `10px`→`text-xs`; `text-lg`→`text-base`. Spacing (nearest 4 px step, ties up): `*-2.5`→`*-3`, `*-3.5`→`*-4`, `gap-[5px]`→`gap-1`, `gap-[18px]`→`gap-5`. Fill-as-text: `button.tsx` link (done in Task 3 if not yet), `UbahAbsen.tsx:17` `text-destructive`→`text-destructive-ink`.
- [ ] **Step 4: Run** — `npx vitest run`. Expected: all PASS.
- [ ] **Step 5: Commit** — `feat(design): five-step type scale and 4 px spacing, with guards`

---

### Task 6: Route cross-fade and the circular theme reveal

**Files:**
- Modify: `web-app/src/lib/theme.ts`, `web-app/src/lib/theme.test.ts`, `web-app/src/components/ThemeToggle.tsx`, `web-app/src/components/AppShell.tsx` (rail `NavLink`s), `web-app/src/index.css`

**Interfaces:**
- Produces: `setTheme(theme: Theme, from?: { x: number; y: number }): void` (the `useTheme()` setter takes the same optional second argument).

- [ ] **Step 1: Write the failing tests** in `theme.test.ts`:

```ts
it('with a click point, switches inside a view transition and reveals from that point', async () => {
  const start = vi.fn((cb: () => void) => { cb(); return { ready: Promise.resolve(), finished: Promise.resolve() } })
  Object.assign(document, { startViewTransition: start }); document.documentElement.animate = vi.fn()
  setTheme('dark', { x: 10, y: 20 })
  expect(start).toHaveBeenCalledTimes(1); expect(document.documentElement.classList.contains('dark')).toBe(true)
  await Promise.resolve(); expect(document.documentElement.animate).toHaveBeenCalledWith(
    expect.objectContaining({ clipPath: expect.arrayContaining([expect.stringContaining('circle(0px at 10px 20px)')]) }),
    expect.objectContaining({ duration: 600, pseudoElement: '::view-transition-new(root)' }))
})
it('without support, without a click point, or with reduced motion, switches directly', () => { /* start not called; class applied */ })
```
- [ ] **Step 2: Run them and see them fail** — `npx vitest run src/lib/theme.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement**
  - `setTheme(theme, from?)`: if `from`, `document.startViewTransition` exists and `matchMedia('(prefers-reduced-motion: reduce)')` does not match → add class `theming` to `<html>`, `startViewTransition(apply)`, on `ready` animate `clipPath` from `circle(0px at Xpx Ypx)` to `circle(Rpx at …)` (R = distance to the farthest corner), 600 ms, `cubic-bezier(.2,.8,.2,1)`, `pseudoElement: '::view-transition-new(root)'`; on `finished` remove `theming`. Otherwise apply directly (today's behaviour).
  - `ThemeToggle`: pass `{ x: e.clientX, y: e.clientY }`.
  - `index.css`: `html.theming::view-transition-old(root), html.theming::view-transition-new(root) { animation: none; mix-blend-mode: normal; }` and, for route changes, `::view-transition-old(root), ::view-transition-new(root) { animation-duration: var(--dur-fade); }`.
  - Route cross-fade: add `viewTransition` to the rail `NavLink`s in `AppShell.tsx` (react-router 7 runs the navigation inside `document.startViewTransition`). This is the only route mechanism; no React `<ViewTransition>` wrapper.
- [ ] **Step 4: Run** — `npx vitest run && npm run build`. Expected: PASS, build exit 0.
- [ ] **Step 5: Commit** — `feat(design): route cross-fade and circular theme reveal`

---

### Task 7: "After" screenshots, keyboard and reduced-motion pass

**Files:** none in the repo unless a check finds a problem. Output: `/private/tmp/claude-501/s/120992341005/scratchpad/ds-after/*.png`

- [ ] **Step 1:** Repeat Task 0 Step 2 into `ds-after/` (same pages, themes, widths, fixtures).
- [ ] **Step 2:** Compare each pair side by side. Expected: same layout; new colours, focus, radius and type; nothing overflows at 390 px.
- [ ] **Step 3: Review Focus checks** — open a toast at 390 px on `/` (Review Focus 2); Tab through each page and list clipped outlines (Review Focus 3); open "Pengaturan Generate" at 390 × 700 and reach its footer (Review Focus 5); with `page.emulateMedia({ reducedMotion: 'reduce' })`, open and close a dialog and switch the theme: the dialog unmounts and the theme applies (Review Focus 4).
- [ ] **Step 4:** Fix any finding test-first in the task file it belongs to, then `npx vitest run && npm run build`. Expected: PASS, exit 0.
- [ ] **Step 5: Commit** fixes if any — `fix(design): <finding>`.
