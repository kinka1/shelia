# Design system foundation — design

## Intent
Phoenix is being redesigned page by page toward the direction the owner approved: the admin-panel family look
(dark rail, Inter, primary blue, white bordered cards, status = label + icon + tint, light and dark themes,
Indonesian copy without dashes) plus the "Hari ini" A+ prototype
(`docs/2026-12-14-ux-research-2/prototype-hari-ini.html`). This step builds the foundation every page uses:
colour tokens, type scale, spacing, radius, elevation, focus, the shared UI components, and the motion
language. Later page redesigns only compose these parts.

Success: every current page renders with the new tokens and components in light and dark, every colour pair
meets WCAG 2.2 AA (checked by a test), focus is always visible, reduced motion still shows end states, and all
existing tests stay green.

## Decisions by the owner
- Approved direction: admin-panel family + A+ prototype (earlier in this redesign).
- Redesign order: bug fixes (done), **this foundation**, shell + Hari ini, first run + Koneksi, Riwayat, Log API, Ubah Absen.
- Scope (approved): report 06 migration items 1–15 and 17, plus B9; items 16 and 18 go with their pages.
- Approach (approved): change tokens and shared components in place; pages inherit them.
- Accepted: current pages change look on day one (layouts stay until their own redesign).

## Source of values
`docs/2026-12-14-ux-research-2/06-design-system.md` is the binding source for every value:
§2.1 colour (hex, light and dark) and the contrast table, §2.2 type, §2.3 space/radius/elevation/focus/targets,
§3 component states, §4.1 motion tokens, §4.2 choreography rules, §4.3 view transitions, §4.5 reduced motion,
§4.6 performance, §5 migration items. Where this document and report 06 differ, this document wins.

## Goals (mapped to report 06 §5)
1. **Focus (item 1):** one global `:focus-visible` outline (2 px `ring`, offset 2 px) in `index.css`. Remove
   `focus-visible:ring-1 ring-ring` from button, input, textarea and select, and the two `focus-visible:ring-0`.
   Fields also change their border to `ring` on focus. On inverse surfaces (toast, undo bar) the ring is `inverse-link`.
2. **Field edges (item 2):** `--input` #878AA0 light, #6B6F89 dark.
3. **Reduced motion (item 3, B9):** replace today's block with §4.5 (durations .01ms, delays 0, end states shown;
   the spinner and undo countdown keep running).
4. **Platform (item 4):** `color-scheme: light` on `:root`, `dark` on `.dark`; `html { scroll-padding-top: 4.5rem }`.
5. **Colour tokens (items 5, 6):** set every light and dark token to §2.1. Keep today's token names; add
   `--inverse`, `--inverse-foreground`, `--inverse-link` (and Tailwind `inverse` colours). Keep the `--code-*`
   and `--illustration-accent` tokens unchanged. Values stay HSL triplets (`H S% L%`) so `bg-x/10` still works.
6. **Motion tokens (item 7):** CSS custom properties for the 5 durations and 3 easings (§4.1). Tailwind
   `transitionDuration` {tap 120, fade 200, state 300, enter 400, travel 600} and `transitionTimingFunction`
   {out, in, spring}. Delete the unused keyframes and animations listed in item 7 (check each has no user first).
7. **Radius (item 8):** `--radius: 0.75rem`; Tailwind `lg` = radius, `md` = radius − 4px, `sm` = radius − 6px, add `xs` 4px. `card.tsx`: `rounded-lg`, no shadow.
8. **Button (item 9):** visual states per §3 (see "States in this step"); sizes sm h-8, default h-9, lg h-11; hover `primary/90` + level-1 shadow;
   pressed scale .97; disabled opacity .45; transitions on background, shadow and transform only.
9. **Fields (item 10):** input, textarea, select, visual states per §3 (hover edge `muted-foreground`, focus edge `ring`,
   `aria-[invalid=true]` edge `destructive`, textarea min height 72, line height 22). Field text 16 px below `md`.
10. **Dialog and sheet (item 11):** `bg-popover`, overlay black/50 (dark /60), radius 12, level-3 shadow, max height
    `100dvh - 2rem` with scroll, footer gap 8; enter 200 / exit 120 (sheet 300 / 200); fade and zoom-95, no slide from the corner.
11. **Toast (item 12):** sonner `position="bottom-right"`, no `richColors`, inverse surface, `duration` 4500,
    `visibleToasts` 3; toasts with an undo action use 10000 (find every `toast(...)` call with an `action` and pass it).
12. **Skeleton (item 13):** `bg-muted` shimmer (1200 ms linear) instead of `animate-pulse bg-primary/10`.
13. **Type (item 14):** Tailwind `fontSize.label` = 13/20; replace every arbitrary size (`text-[13px]`, `text-[15px]`,
    `text-[13.5px]`, `text-[12.5px]`, `text-[11.5px]`, `text-[11px]`, `text-[10px]`, `text-lg`) with the §2.2 steps
    by the mapping there; `body` gets `font-feature-settings: 'tnum' 1, 'cv11' 1`.
14. **Spacing (item 15):** move the 10 px and 14 px steps (`*-2.5`, `*-3.5`, about 23 places) and arbitrary pixel
    gaps (`gap-[5px]`, `gap-[18px]`) onto the 4 px grid of §2.3. (Builder's call, approved with this doc: the 2 px and
    6 px steps such as `space-y-1.5` between label and field stay; page padding, card padding and card gaps stay.
    Density is layout, which belongs to each page redesign.)
15. **View transitions (item 17):** a 200 ms cross-fade on route change, and the circular light/dark reveal from
    the toggle (600 ms `clip-path`, only for that one switch). Use one mechanism for routes only (not also the
    Router `viewTransition` prop). No support or reduced motion: apply the change directly.

## States in this step (builder's call, approved with this doc)
Report 06 §3 lists eight states per component. This step builds the **visual** ones: default, hover, pressed,
focus-visible and disabled, plus the field error edge through `aria-invalid`. The **loading, error and success**
columns need new props, copy and page edits; they come with each page redesign, together with the `.spin`
spinner and the undo countdown that §4.5 keeps running. Until then, the reduced-motion block needs no exceptions.

## Non-goals
- Report 06 §2.3 target rules beyond the button sizes (44 px under `pointer: coarse`, link padding, target spacing):
  with the shell and page redesigns, where the phone layouts are rebuilt (builder's call, approved with this doc).
- Report item 16 (Riwayat calendar cells) and item 18 (completion peak): with their page redesigns.
- The `panel` and `now` view transitions: the elements exist only after the Hari ini redesign.
- Layout changes, new pages, new copy, the extension, the reminder service.
- A living style-guide page inside the app (the research mockup `mock-design-system.html` is the reference).
- New dependencies.

## Anti-goals
- No colour pair below AA (text 4.5:1, UI 3:1) in either theme.
- No focus that disappears on any control.
- No motion that blocks input, and nothing that hides an end state under reduced motion.
- No behaviour change: existing tests must pass without weakening them; only class assertions that name a
  replaced class may change, to the new class.

## Approaches
1. **Tokens and shared components in place (chosen).** Every page inherits at once; one look everywhere.
2. A new "v2" component set used only by redesigned pages — rejected: two looks side by side for months, and every
   component twice.
3. Tokens only, components later — rejected: focus, field edges and toasts are component-level, so the AA goals fail.

## Verification
- **Contrast test** (new, the runnable check): a test reads the light and dark token blocks of `index.css`,
  converts the HSL triplets, and asserts every pair in report 06 §2.1's contrast table (text ≥ 4.5, UI ≥ 3.0).
  It must fail if a token is set to an older value (e.g. old `--input` 240 12% 86%).
- `cd web-app && npx vitest run` and `npm run build` green; reminder tests untouched.
- **Before and after screenshots** of Hari ini, Riwayat, Log API and Ubah Absen in light and dark at 1440 px and
  390 px, reviewed side by side; checks: nothing overflows, focus ring visible on Tab, toasts at bottom right,
  dialogs open. Take the "before" set first, before any edit.
  - How (nothing committed, no new dependency): run `npx vite --port 3001` in `web-app`, then drive it with the
    Playwright MCP tool (`browser_run_code_unsafe`). An `addInitScript` sets `localStorage` (`absen.token`,
    `absen.employee` with `role_name: 'Superadmin'`, a fake `maganghub.token` JWT with a future `exp`,
    `logbook.auth`, `generate.settings`, theme key `shelia-theme`) and a fake `window.chrome.runtime.sendMessage`
    that answers `hello` with a version and `token` with the fake JWT. `page.route` answers
    `**/api/attendance-integration/user/today`, `**/api/me/access**`, `**/api/v2/attendance/shifts/available`,
    `**/api/admin/attendances`, the Shelia month endpoint used by `fetchSheliaMonth`, `**/maganghub-api/v1/daily-logs**`,
    `**/remind-api/**` and `https://script.google.com/**` with small fixtures. Log API shows the calls made in the session.
- Keyboard pass: Tab through each page; every control shows the 2 px outline.
- Reduced motion (emulated): a check-in or send still shows its end state.

## Left to the builder
- Converting report 06 hex values to HSL triplets (the contrast test guards the result).
- The exact mechanism for the route cross-fade (React 19 `<ViewTransition>` around the routed content in
  `AppShell`, or `document.startViewTransition` on navigation), within goal 15.
- Order of the class replacements and how to find them (grep).
- Where the inverse surface classes live (sonner wrapper vs. utility classes).

## Changes made during the build (for the owner to check)
These differ from the goals above. Each one fixes a problem found in the browser.
- **Goal 13, `tnum` on body text:** removed. Inter's `tnum` also widens the hyphen, so "Check-in" read "Check - in" on every page. Body text keeps `cv11`. Tables use `tabular-nums`, so number columns still line up.
- **Goal 11, toast position:** bottom right on desktop, top centre on phones (sonner's 600 px breakpoint). At 390 px a bottom toast covered "Kirim log".
- **Goal 15, route cross-fade:** React Router ignores the `NavLink` `viewTransition` prop under `BrowserRouter`. The rail starts `document.startViewTransition` itself, for plain left clicks on another page only.
- **Goal 1, focus on dark surfaces:** the rail, the mobile menu, the code block's "Salin" chip and the toast action use `inverse-link` for the focus ring. The blue `ring` is 2.86:1 on the rail.
