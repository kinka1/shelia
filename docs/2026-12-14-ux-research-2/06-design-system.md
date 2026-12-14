# 06 · Design system and motion language (Phoenix)

Scope: one system for every Phoenix page. It keeps the approved direction and the "Hari ini" A+ prototype. It changes values only where a value fails WCAG 2.2 AA or breaks a rule below.

- Visual sheet: `mock-design-system.html` (same folder, 1440 px, light and dark frames).
- Contrast method: WCAG relative luminance. Tints are blended over `--card`. A script calculated every number.

## 1. Top 3 decisions

1. **One focus ring, field edges that pass, and colour-scheme in both themes.** A 2 px `--ring` outline goes on every control. `--input` changes from 1.4:1 today (3.0:1 light and 2.57:1 dark in the prototype) to 3.40:1 and 3.65:1.
2. **Motion has names and limits:** 5 durations, 3 easings, 3 view-transition names, maximum 3 motion groups at a time. Reduced motion shows the end state at once. The prototype rule (`animation: none`) hides the peak check, arcs and clock ring, because their end state lives only in `forwards` keyframes.
3. **Repo token names, prototype values.** Keep the shadcn names in `index.css`. Fill them with the prototype hex values. Merge `--soft` into `--muted`, `--conn` into `--border`, `--cur` into `primary/5`, and `--ai` into `info-ink`.

## 2. Tokens

### 2.1 Colour (final)

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | #FAFAFA | #0E0E15 | page |
| `card` | #FFFFFF | #16161F | cards, fields |
| `popover` | #FFFFFF | #1C1C26 | menus, dialog, sheet (higher = lighter in dark) |
| `muted` (also `secondary`, `accent`) | #F4F4F6 | #20202B | chips, hover fill, disabled field |
| `foreground` | #071437 | #ECEDF5 | text |
| `muted-foreground` | #646D87 | #9EA1B6 | secondary text, placeholder |
| `border` | #E6E6EE | #272734 | card edge, dividers, timeline connector, progress track |
| `input` | **#878AA0** | **#6B6F89** | field edge, waiting dot |
| `primary` / `primary-foreground` | #0062D6 / #FFF | #1F6FEB / #FFF | the one filled action |
| `primary-ink` | #0060D1 | #7DB2FF | links, "now" line label |
| `ring` | #0062D6 | #5B9BFF | focus |
| `success` / `success-foreground` | **#12A347** / #FFF (icon only) | #17C653 / #071437 | done dot, progress, peak |
| `success-ink` | #0F7A35 | #4ADE80 | done text |
| `warning` / `warning-ink` | #F6B100 / #9F5704 | #F6B100 / #F5C04F | late, partial |
| `info` / `info-ink` | #7239EA / #5B21B6 | #7239EA / #C4A6FF | AI draft, leave |
| `destructive` / `-foreground` | **#D3123F** / #FFF | **#D92F58** / #FFF | error edge, destructive button |
| `destructive-ink` | #B80D37 | #FF7A99 | error text |
| `sidebar` / `-foreground` / `-accent` | #1E1E2D / #9899AC / #2A2A3C | #0A0A10 / #9899AC / #1C1C28 | rail |
| `inverse` / `-foreground` / `-link` (new) | #1E1E2D / #FFF / #8EC2FF | #2A2A3C / #FFF / #8EC2FF | toast, undo bar |

Bold means the value is new against the prototype. Tints: tone at `/10` in light (`warning /15`, `primary /5`), and `/15` in dark (`primary /10`). "Tint +5" is the hover or selected step.

**Contrast, every pair** (text needs 4.5, UI needs 3.0):

| Pair | Light | Dark |
|---|---|---|
| `foreground` on background, card, muted, popover | 16.42 to 18.04 | 13.81 to 16.48 |
| `muted-foreground` on background / card / muted / popover / current row | 4.93 / 5.15 / 4.69 / 5.15 / 4.78 | 7.53 / 7.04 / 6.31 / 6.62 / 6.42 |
| `primary-ink` on card / current row / tint +5 | 5.84 / 5.43 / 5.03 | 8.29 / 7.55 / 7.20 |
| `primary-foreground` on primary / primary/90 (hover) | 5.65 / 4.76 | 4.63 / 5.33 |
| `success-ink` on card / tint / tint +5 | 5.45 / 4.87 / 4.60 | 10.31 / 8.11 / 7.30 |
| `warning-ink` on card / tint / tint +5 | 5.47 / 4.96 / 4.79 | 10.73 / 8.07 / 7.11 |
| `info-ink` on card / tint / tint +5 | 8.98 / 7.72 / 7.13 | 8.77 / 7.89 / 7.54 |
| `destructive-ink` on card / tint / tint +5 | 6.66 / 5.63 / 5.18 | 7.27 / 6.45 / 6.12 |
| `destructive-foreground` on destructive | 5.35 | 4.67 |
| `sidebar-foreground` on sidebar; white on sidebar-accent | 5.85; 14.05 | 7.04; 16.85 |
| rail badge #FFD27A on warning/20 over rail | 7.63 | 9.67 |
| `inverse-foreground` / `inverse-link` on inverse | 16.42 / 8.84 | 14.05 / 7.57 |
| toast icons #4ADE80 / #FF7A99 on inverse | 9.42 / 6.64 | 8.06 / 5.68 |
| UI: `input` on card / background | 3.40 / 3.26 | 3.65 / 3.90 |
| UI: `ring` on background / card / current row | 5.41 / 5.65 / 5.24 | 6.94 / 6.48 / 5.91 |
| UI: ring on inverse (use `inverse-link`; `ring` gives 2.91) | 8.84 | 7.57 |
| UI: `success` dot on card; check icon on `success` | 3.30; 3.30 | 7.91; 7.94 |
| UI: `success` progress fill on background | 3.17 | 8.46 |
| UI: `destructive` edge on card; `primary` dot or today ring on card | 5.35; 5.65 | 3.85; 3.88 |
| UI: rail active dot on sidebar-accent | 3.91 | 6.08 |

Rules: do not put text on solid `success` (white gives 3.30). Disabled controls are exempt (opacity .45). The old waiting dot (#C5C7D3, 1.68) uses `input` now.

### 2.2 Type (Inter, 5 steps)

| Step | Size / line | Weights | Use |
|---|---|---|---|
| `text-xs` | 12 / 16 | 400, 600 | pill, counter, row sub line, glyph label, kbd |
| `text-label` (new) | 13 / 20 | 400, 600 | field label, header, time column, hint, card footer |
| `text-sm` | 14 / 20 (prose 22) | 400, 600 | body, field text, button |
| `text-base` | 16 / 24 | 600 | card title, task title |
| `text-xl` | 20 / 28, −0.01em | 600 | page h1, big times, peak heading |

- Use weight 700 for the brand only.
- Set `font-feature-settings: 'tnum' 1, 'cv11' 1` on `body`, because times must align.
- Map the prototype sizes like this: 11 to 12, 15 to 16 (task title) or 14 (large button, lead), 22 and 24 to 20.
- Keep field text at 16 px below `md`, because a smaller size makes iOS zoom.

### 2.3 Space, radius, elevation, focus, targets

- **Space (4 px grid):** 4, 8, 12, 16, 20, 24, 32, 40. Use card padding 20, card gap 20, page padding 24. Use 2 and 6 only inside pills and chips.
- **Radius:** `xs` 4 (kbd, tag), `sm` 6 (chip, calendar cell, menu item), `md` 8 (controls, boxes in cards), `lg` 12 (card, dialog, sheet, toast, camera), `full` (pill, dot, avatar). Inner radius = outer radius minus padding, minimum 4.
- **Elevation:** level 0 = border, no shadow (cards). Level 1 = `0 2px 6px rgb(7 20 55/.12)`, used only on primary button hover. Level 2 = `0 8px 24px rgb(7 20 55/.12)` + border (menu, select). Level 3 = `0 12px 32px rgb(0 0 0/.22)` (dialog, sheet, toast). In dark, use the `popover` surface and a border, and raise shadow alpha to .5 and .6.
- **Focus:** `:focus-visible { outline: 2px solid hsl(var(--ring)); outline-offset: 2px }`. Fields also change `border-color` to `ring`. Do not set a radius in this rule, because the outline follows the element radius. On inverse surfaces, use `inverse-link` as the ring. Add `html { scroll-padding-top: 4.5rem }` for the 56 px sticky header (2.4.11).
- **Targets (2.5.8):** sm 32, default 36, lg 44. Under `@media (pointer: coarse)`, the minimum is 44. Text links outside a sentence get `padding-block: 4px` (24 px). Keep 8 px between targets, and 16 px between a destructive action and a frequent one.

## 3. Component states

"—" means the state does not apply.

| Component | Default | Hover | Pressed | Focus-visible | Disabled | Loading | Error | Success |
|---|---|---|---|---|---|---|---|---|
| Button (primary) | `primary`, 14/600, h36, r8 | `primary/90` + level 1 | `primary`, scale .97 | ring 2 + 2 | opacity .45, hint next to it says why | spinner 14 before label, fixed min-width, `aria-busy` | label "Coba lagi", 12 px `destructive-ink` reason beside it | result line "✓ Terkirim 16.42" replaces it and takes focus |
| Button (outline, ghost) | `input` edge / none | `muted` fill | `muted`, scale .97 | ring | .45 | as primary | — | — |
| Input | `input` edge, `card`, h36 | edge `muted-foreground` | — | edge + ring | `muted` fill, muted text | spinner at right, read-only | `destructive` edge, "!" + 12 px message, `aria-invalid`, `aria-describedby` | 12 px "✓" helper in `success-ink`, no green edge |
| Textarea | as input, min 72, line 22 | as input | — | as input | as input | shimmer lines, `aria-busy` | as input + "Kurang n karakter" | counter "n / 100 ✓" with a spring pop |
| Select | as input + chevron | as input | open: edge `ring`, level 2 list, item h32 | ring | as input | spinner replaces chevron | as input | chosen item: check + 600 |
| Checkbox | native 16 px, `accent-color: primary`, row ≥ 24 | edge `muted-foreground` | — | ring on box | .45 | — | `destructive` edge + message | checked: primary fill, white tick (5.65) |
| Dialog | `popover`, r12, level 3, max-w 480, max-h `100dvh-2rem`, overlay black/50 (dark /60) | — | — | first field, focus trap, focus returns on close | — | primary loading | tinted error banner at top, focus moves to it | closes, focus goes to the result line |
| Sheet | right, 400 px (phone: bottom, max 85dvh) | — | — | close button or first row | — | skeleton rows | inline error + "Coba lagi" | — |
| Toast | `inverse`, r12, icon + text + action, bottom right, maximum 3 | timer stops | action scale .97 | `inverse-link` ring | — | spinner icon | "!" #FF7A99, stays until closed | "✓" #4ADE80, 4.5 s (10 s with undo) |
| Task row | current: `primary/5`, open dot + halo | — (not interactive) | — | ring, when the row is a link | waiting: `input` dot, muted text | spinner in dot, "Mengirim…" | `destructive` dot "!", "Gagal 16.42 · Coba lagi" | dot fills, check draws, real time, `success-ink` sub line |
| Status pill | neutral: `muted` + muted text, 12/600, r full | — | — | — | — | spinner + "Mengirim" on primary tint | "!" + "Gagal" on destructive tint | "✓ Terkirim 16.42" on success tint |
| Skeleton | real shape, `muted` + shimmer | — | — | — | — | (default) | "Gagal memuat · Coba lagi" | content fades in (200) |
| Calendar cell | h32, r6, number + 10 px glyph | inset 1 px `input` | scale .96 | ring 2 + 2 | holiday or future: muted, "–", not clickable | skeleton tile, grid stays | absent "×" on destructive tint | complete "✓" on success tint |

Calendar: "today" is an inset 2 px `primary` ring. "Selected" is a solid `primary` fill with a white number, never an outline, so it does not look like focus. Late uses a clock glyph on warning tint, and leave uses "I" on info tint (1.4.1).

## 4. Motion language

### 4.1 Tokens

| Duration | ms | Use |
|---|---|---|
| `--dur-tap` | 120 | press scale, checkbox, dialog exit |
| `--dur-fade` | 200 | hover, focus, small fades, panel exit, dialog enter, route cross-fade |
| `--dur-state` | 300 | dot or pill colour change, badge, sheet enter |
| `--dur-enter` | 400 | panel enter, toast enter, number roll, check pop and draw |
| `--dur-travel` | 600 | progress fill, "now" line move, theme reveal |
| loops | 700 / 1200 / 2000 | spinner / shimmer / halo (linear, linear, ease-out) |

| Easing | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | enter, move, colour (default) |
| `--ease-in` | `cubic-bezier(.2,0,1,.9)` | exit only (Carbon productive exit) |
| `--ease-spring` | `cubic-bezier(.34,1.56,.64,1)` | confirmations on items ≤ 48 px or travel ≤ 16 px |
| `linear` | — | loops and countdowns only |

### 4.2 Choreography rules

1. Animate only to explain a change: arrival, departure, state or progress. Do not animate on page load, except skeleton to content (200).
2. Run a maximum of 3 motion groups at a time. A staggered set counts as one group.
3. Show a maximum of 2 loops on screen, and 1 per card. Stop a loop when its state ends. In the check-in state, keep the row halo and the oval march. Make the "Kamera menyala" dot static and remove `drift`.
4. Stagger by 60 ms, maximum 5 items. Item 6 and later enter with item 5.
5. Move a maximum of 16 px on enter. Start scale at .95 or more (dots ≤ 24 px may start at .6).
6. Make an exit one step shorter than its enter, with `--ease-in`.
7. "Forward in the day" goes up: new content rises from +10 px, old content leaves to −6 px.
8. Never gate input on motion. Controls are live at once.
9. Run a sheen once per state change, and only on the primary that just became ready.

### 4.3 View transitions

| Name | Element | When | Animation |
|---|---|---|---|
| `panel` | right task panel on Hari ini | phase change | old: 200 `ease-in`, up 6 px, blur 3; new: 400 `ease-out`, from +10 px, blur 4 |
| `now` | "now" line in the day list | phase change | group 600 `ease-out` |
| `root` | page | route change; theme toggle | route: cross-fade 200. Theme: circle `clip-path` from the toggle, 600, default fade off |

- React 19.3.1 in the repo exports `<ViewTransition>`. Wrap the panel and the "now" line, and change the phase inside `startTransition`.
- For routes, wrap `<Outlet>` once. Do not also add the Router `viewTransition` prop, because both together can interrupt each other.
- Each name must be unique. A duplicate skips the transition. Do not give names to list items.
- Without support or with reduced motion, apply the update directly.

### 4.4 The completion peak (once, on the change to 4 of 4, never on reload)

| t (ms) | Event |
|---|---|
| 0 | `panel` swap (200 out, 400 in) |
| 100 | 4 arcs draw, 300 each, stagger 120 |
| 300 / 400 | heading, then lead text, rise 8 px (400) |
| 500 | 4 proof rows rise, stagger 60 |
| 760 | check draws (400) |
| 1100 | halo ring: pseudo-element scale 1 to 1.4, fade (800) |
| 1200 | one sheen across the card (900) |
| 1400 | today cell fills and glows once; rail badge leaves (spring 300); reminder dot goes grey |

The text is readable at 1.0 s, and all motion ends at 2.1 s. The prototype needed 2.3 s for text and 3.1 s in total.

### 4.5 Reduced motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-delay: 0s !important;
    animation-iteration-count: 1 !important; transition-duration: .01ms !important;
    transition-delay: 0s !important; scroll-behavior: auto !important; }
  ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; }
  .spin { animation: spin 1.4s linear infinite !important; }         /* status signal */
  .undo .fg { animation: count 10s linear forwards !important; }     /* real time left */
}
```

- The result is the end state at once: the check is drawn, the ring is full and the text is visible.
- The spinner and the undo countdown carry information, so they keep running (2.3.3 "essential").
- The repo rule today also lacks the two `delay` resets, so staggered items appear late.

### 4.6 Performance

- Animate `transform` and `opacity` only. These paint exceptions are allowed:
  - colour changes ≤ 300 ms on small items;
  - `stroke-dashoffset` on SVG ≤ 120 px;
  - blur ≤ 4 px on view-transition snapshots;
  - the one theme `clip-path`.
- Replace the box-shadow keyframes (`beat`, `glow`, `halo2`) with an `::after` ring that uses scale and opacity.
- Replace the `life` width animation with `scaleX`, and the `.btn:hover` filter with a background colour.
- Add `will-change` only during an animation.
- Test at 60 fps with 4× CPU slowdown. The peak must have no long task over 50 ms.

## 5. Migration (ranked)

| # | Change | Effort |
|---|---|---|
| 1 | `index.css`: global `:focus-visible` outline. `--ring` light `212 100% 42%`, dark `217 100% 68%`. Remove `focus-visible:ring-1 ring-ring` from button, input, textarea, select. Remove `focus-visible:ring-0` (2 places). | S |
| 2 | `--input` light `233 12% 58%`, dark `232 12% 48%`. | S |
| 3 | Replace the reduced-motion block with §4.5. | S |
| 4 | Add `:root{color-scheme:light}`, `.dark{color-scheme:dark}` and `html{scroll-padding-top:4.5rem}`. Native checkboxes and scrollbars are light in dark mode today. | S |
| 5 | Light: `--success 142 80% 35%`, `--destructive 346 84% 45%`, `--destructive-ink 345 87% 39%`, `--info-ink 263 69% 42%`, `--border 240 19% 92%`, `--muted/--secondary/--accent 240 10% 96%`. Add `--inverse*`. | S |
| 6 | Dark: `--background 240 20% 7%`, `--card 240 17% 10%`, `--popover 240 15% 13%`, `--muted/--secondary/--accent 240 15% 15%`, `--foreground 233 31% 94%`, `--muted-foreground 232 14% 67%`, `--border 240 14% 18%`, `--primary 216 84% 52%`, `--primary-foreground 0 0% 100%`, `--primary-ink 216 100% 75%`, `--success 141 79% 43%`, `--success-ink 142 69% 58%`, `--warning-ink 41 89% 64%`, `--info-ink 260 100% 83%`, `--destructive 346 69% 52%`, `--destructive-ink 346 100% 74%`, `--sidebar 240 23% 5%`, `--sidebar-accent 240 18% 13%`, `--sidebar-active 217 100% 68%`. Do a visual check of every page. | M |
| 7 | Motion tokens in `:root`. In Tailwind: `transitionDuration` {tap, fade, state, enter, travel}, and `transitionTimingFunction` {out, in, spring}, which overrides `ease-out`/`ease-in`. Delete the unused `slide-in`, `fadeIn`, `slideUp`, `reason-glow`, `point-left`, accordion and collapsible keyframes. Keep `progress-sweep` for the refresh bar. | S |
| 8 | `--radius: 0.75rem`; `md: calc(var(--radius) - 4px)`, `sm: calc(var(--radius) - 6px)`, add `xs: 4px`. In `card.tsx`, change `rounded-xl shadow` to `rounded-lg`. | S |
| 9 | `button.tsx`: `hover:bg-primary/90 hover:shadow-[0_2px_6px_rgb(7_20_55/.12)] active:bg-primary active:scale-[.97] transition-[background-color,box-shadow,transform] duration-fade disabled:opacity-45`. Sizes sm `h-8 text-label`, lg `h-11 px-5`. Do not use `primary/80` (light gives 3.94). | S |
| 10 | Fields: `hover:border-muted-foreground focus-visible:border-ring aria-[invalid=true]:border-destructive`. Textarea `min-h-[72px] leading-[22px]`. | S |
| 11 | `dialog.tsx`, `sheet.tsx`: overlay `bg-black/50 dark:bg-black/60`. Remove the `slide-*-left-1/2`/`top-[48%]` classes. Use `bg-popover`, enter 200 and exit 120 (sheet 300 and 200, not 500 and 300), `max-h-[calc(100dvh-2rem)] overflow-y-auto`, footer `gap-2`. | S |
| 12 | `sonner.tsx`: `position="bottom-right"`. Remove `richColors`. Use inverse classes, `duration={4500}`, `visibleToasts={3}`, and 10000 for undo toasts. | S |
| 13 | `skeleton.tsx`: change `animate-pulse bg-primary/10` to a `bg-muted` shimmer (1200, linear). | S |
| 14 | Type: add `fontSize.label: ['13px','20px']`. Replace `text-[13px]` (37), `text-[15px]` (9), `text-[13.5px]`, `text-[12.5px]`, `text-[11.5px]`, `text-[11px]`, `text-[10px]`, `text-lg`. Add the `tnum cv11` features to body. | M |
| 15 | Spacing: put `mb-2.5`, `mb-3.5`, `px-3.5`, `gap-[5px]`, `gap-[18px]` on the grid. | M |
| 16 | `Riwayat.tsx`: glyph per bucket, tints `/10` light and `/15` dark, solid fill for selected, bottom fills ≤ `/20` (`success/40` gives 3.42). | M |
| 17 | View transitions (§4.3) and theme reveal in `setTheme`. | M |
| 18 | Completion peak (§4.4) with `::after` rings in place of box-shadow pulses. | L |

## 6. Sources

- WCAG 2.2 Understanding: 2.4.11 https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html · 2.4.13 https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance.html · 2.5.8 https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html · 2.3.3 https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html
- Carbon motion: https://carbondesignsystem.com/elements/motion/overview/
- Material 3 emphasized decelerate `(0.05,0.7,0.1,1)`: https://api.flutter.dev/flutter/material/Easing/emphasizedDecelerate-constant.html (the m3.material.io page needs JavaScript; not read)
- Fluent 2 motion: https://fluent2.microsoft.design/motion
- Apple HIG motion: https://developer.apple.com/design/human-interface-guidelines/motion (needs JavaScript; not read)
- Atlassian elevation: https://atlassian.design/foundations/elevation
- Radix Colors scale: https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale
- View transitions (same document): https://developer.chrome.com/docs/web-platform/view-transitions/same-document
- React `<ViewTransition>`: https://react.dev/reference/react/ViewTransition · React Router: https://reactrouter.com/how-to/view-transitions
- Animation performance: https://web.dev/articles/animations-guide
