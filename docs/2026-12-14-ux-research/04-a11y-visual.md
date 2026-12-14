# 04 · Accessibility, visual design and motion review (Phoenix web-app)

Method: code review against WCAG 2.2 AA. Contrast ratios come from the `index.css` HSL tokens, with tints blended over `--card`. I checked some items live (Chromium, 375 × 812, no login). Severity: **H** daily blocker, **M** friction or WCAG risk, **L** polish.

**Passes:** `lang="id"`; landmarks; text contrast (light muted 5.15:1, primary button 5.53:1; dark muted 6.18:1, button 6.70:1); all `*-ink` tokens on `/10` and `/15` tints; Radix dialog focus trap; global reduced-motion rule.

## A. WCAG 2.2 AA findings

**A1. Focus is lost after the two main actions.** `SheliaCard.tsx:107-108,151,216`, `MagangHubCard.tsx:113,132`. After a check-in, the focused submit button becomes disabled, then `inert`, then unmounts, so focus drops to `<body>`. After "Kirim ke MagangHub", the dialog returns focus to "Kirim log", which no longer exists. The only feedback is a toast. *2.4.3, 4.1.3.* **H.** Fix: put `tabIndex={-1}` and a ref on the "Selesai untuk hari ini" and "Terkirim" lines, and focus that line after reload. Do not put `inert` on a region that holds focus.

**A2. The status-card shortcuts focus the wrong control.** `Absen.tsx:31` focuses the first `textarea, button` in the card. Live: "Login" focuses **Tampilkan password**, and "Hubungkan" focuses **Salin**. From the code, "Check-in sekarang" focuses **Muat ulang status**, and "Isi log" focuses **Perbarui token**. Enter then does the wrong action. *2.4.3, 3.2.* **H.** Fix: put `data-goto` on the real first control (NIK, Buka kamera, Aktivitas, Hubungkan MagangHub). Then query `[data-goto]`.

**A3. Read-only inputs show no focus.** `MagangHubCard.tsx:34,149,153` and `LocationPicker.tsx:14,100,104` use `focus-visible:ring-0` on top of `outline-none`. That makes 4 tab stops with no focus indicator. *2.4.7.* **H.** Fix: show Tanggal, Status, Latitude and Longitude as text in a `<dl>`. This also removes 4 tab stops.

**A4. "Unggah foto" shows no focus.** `CameraCapture.tsx:87-90`: focus goes to the `sr-only` file input, and the visible label does not change. *2.4.7.* **M.** Fix: add `focus-within:ring-2 focus-within:ring-ring` to the label, or use a real `<button>` that calls `inputRef.current.click()`.

**A5. The focus ring is weak and not the same everywhere.** `button.tsx:8`, `input.tsx:11`, `textarea.tsx:12` and `select.tsx:21` use `ring-1`: live, a 1 px `#1A85FF` line (3.61:1) next to a grey border. Custom controls have no focus style: day cells (`Riwayat.tsx:137`), `LogApi.tsx:18`, `LogList.tsx:28`, rail links (`AppShell.tsx:66`), the avatar (`:125`). The selected day's 2 px outline looks like a focus ring. *2.4.7 passes. 2.4.13 (AAA) fails.* **M.** Fix: add `:focus-visible{outline:2px solid hsl(var(--ring));outline-offset:2px}` in `index.css`, set light `--ring: 212 100% 42%` (5.53:1), and change `ring-1` to `ring-2 ring-offset-2`. Show the selected day with a fill, not an outline.

**A6. The sticky header can hide focused controls.** `AppShell.tsx:110` sets a sticky 56 px header, and the page has no `scroll-padding`. With Shift+Tab, focused controls scroll under the header. *2.4.11.* **M.** Fix: add `html{scroll-padding-top:4.5rem}`. Then remove `scroll-mt-20` (`Absen.tsx:117-118`).

**A7. Input borders fail non-text contrast.** Light `--input: 240 12% 86%` gives 1.43:1 on card. Dark `240 17% 24%` gives 1.39:1. The border is the only edge of an input. *1.4.11.* **M.** Fix: light `--input: 240 12% 58%` (≥3.1:1), dark `240 17% 48%` (≈3:1 on card).

**A8. The calendar top half uses colour only.** `Riwayat.tsx:25-36,140`: Hadir, Terlambat and Tidak hadir are only green, amber and red tints. Red-green colour-blind users cannot tell them apart. The legend swatches are 1.14:1 on white. Only the bottom half has glyphs. *1.4.1.* **H.** Fix: add a corner glyph for each bucket (✓ hadir, clock terlambat, × tidak hadir, "I" izin), also in the legend.

**A9. Some calendar tints fail text contrast.** Dark day numbers (14 px): `info-ink` on `info/20` 4.39:1, `destructive-ink` on `destructive/20` 4.31:1. The `index.css` comment ("≥4.68") measured over `--background`, but the calendar sits on `--card`. Bottom glyphs: light 3.57–4.07:1, dark 3.39:1. *1.4.3.* **M.** Fix: use `dark:bg-info/15` (4.72:1) and `dark:bg-destructive/15` (4.62:1). Use bottom fills of `/20` or less.

**A10. The Ubah Absen error text fails contrast.** `UbahAbsen.tsx:17` uses `text-destructive` on `destructive/10`: 3.36:1. *1.4.3.* **M.** Fix: use `text-destructive-ink` (5.23:1).

**A11. The page title never changes, and route changes are silent.** The title is "Phoenix" on every route (checked live). *2.4.2.* **M.** Fix: in `AppShell`, set `document.title = \`${item.label} · Phoenix\``. On each `pathname` change, focus `main h1` (`tabIndex={-1}`).

**A12. The shift select has no label.** `SheliaCard.tsx:193-195`: the `<Label>` has no `htmlFor`, and the trigger has no `id`. Its name comes from the placeholder only. *1.3.1, 4.1.2.* **M.** Fix: `<Label htmlFor="shift">` with `<SelectTrigger id="shift">`.

**A13. Live regions make too much noise.** `Absen.tsx:69` makes the whole status card live. `MagangHubCard.tsx:167` makes each counter live, so a screen reader speaks after every key press. `Absen.tsx:68` puts `aria-labelledby` on a div with no role. *4.1.3.* **M.** Fix: use one `sr-only` `role="status"` sentence for the status card. Link each counter with `aria-describedby`, and announce only at 100.

**A14. Errors are not tied to their fields.** `SheliaCard.tsx:68-71,214` and `LoginPage.tsx:20` show errors away from the field, with no `aria-invalid` or `aria-describedby`. *3.3.1 passes.* **L.** Fix: mark and focus the field. Give "Alasan" a 10–255 counter.

**A15. Undo toasts close too fast.** `MagangHubCard.tsx:91` and `GenerateLog.tsx:95`: the "Batalkan" toast is the only way to get back text that Generate or Kosongkan replaced. Sonner's default is 4 s. *2.2.1.* **M.** Fix: set `duration: 10000` on toasts that contain an undo action.

**A16. Target size.** The `h-6` (24 px) controls meet 2.5.8 with no margin: `SheliaCard.tsx:145,148`, `MagangHubCard.tsx:127,178`, `MhConnect.tsx:8,31`, `GenerateLog.tsx:13,146-150,209`, `LocationPicker.tsx:83`. "Keluar" sits 8 px from "Muat ulang status" and logs out with no confirmation. *2.5.8 passes. Fitts's law.* **M.** Fix: use `h-8` as the minimum and `max-sm:h-10`. Move "Keluar" into the avatar menu, where the design doc puts it.

**A17. Small issues.** **L.**
- `Riwayat.tsx:68`: the smooth scroll ignores reduced motion.
- `LocationPicker.tsx:44`: the map pin cannot move by keyboard.
- The Riwayat calendar has 31 tab stops. Use a roving tabindex.
- `TelegramFooter` gives no status message on copy. `AppShell.tsx:93` uses ✅ and "–" as marks.
- The 12 px inputs (`GenerateLog.tsx:161,180`) make iOS zoom.
- `Note` uses `role="alert"` for static notices.
- Delete the unused animations (`index.css`, `tailwind.config.ts`), `badge.tsx` and `tooltip.tsx`.

## B. Visual hierarchy and typography

**B1. A state often shows more than one primary action.** `Absen.tsx:91` shows a filled "Check-in sekarang", and the card below has its own filled primary. At step 3, "Foto ulang" (`CameraCapture.tsx:95`) and "Check-in" are both filled blue. This breaks "one Signal Blue per region". **H.** Fix: make the status-card actions `link` style and hide them at `lg`. Make "Foto ulang" outline after a photo exists.

**B2. The MagangHub form puts fixed data first.** `MagangHubCard.tsx:146-156`: about 400 px of read-only fields and map come before the three textareas, which are the real task. *Hick's law.* **H.** Fix: use one meta line, "Hari ini · 14 Des 2026 · Hadir · Titik kantor Surabaya [Ubah titik]". Show the map only after "Ubah titik". Put Generate above the fields.

**B3. Generate looks less important than it is.** `GenerateLog.tsx:142-155`: it is a 24 px outline button among three ghost toggles and a gear, but it saves the most typing every day. **M.** Fix: a 36 px secondary button with a Sparkles icon, "Buat dari commit". Put the date and commit modes in a popover.

**B4. The type scale has no system.** The app uses 11 sizes from 11 to 20 px, with half steps (`LogDetail.tsx:7,29,49`). The Absen h1 is 15 px (`Absen.tsx:71`), the same as the card h2s; other pages use 20 px. Most text is 12–13 px muted grey, so hierarchy is weak. **M.** Fix: use 5 steps: 12 (meta), 13 (secondary), 14 (body), 16 (card title), 20 (page title). Show status times at 20 px with `tabular-nums`.

**B5. Spacing is off the grid** (`mb-2.5`, `mb-3.5`, `gap-[5px]`, `gap-[18px]`). **L.** Fix: use 4, 8, 12, 16, 20 and 24 px only.

**B6. Some status signals add noise.** **L.**
- The "Terhubung" pill is hard-coded green (`SheliaCard.tsx:144`).
- The date shows two times (`AppShell.tsx:120`, `Absen.tsx:72`).
- The breadcrumb reads "Riwayat / Riwayat".
- Done and upcoming steps differ only by colour (`SheliaCard.tsx:183`). Add a Check icon (*1.4.1*, **M**).

**B7. The look is a generic template** (Metronic palette, stock shadcn cards). For best in class, make the status card a day timeline (Masuk → Log → Pulang) with real times and one next action.

## C. Motion and feedback

**C1. There is no success moment where the user acts.** `SheliaCard.tsx:107`, `MagangHubCard.tsx:113`. A toast appears far from the button, and the form collapses at once to one 13 px line. **M.** Fix: show an inline check that scales from 0.9 to 1 and fades in (200 ms ease-out). Cross-fade the status item tone (150 ms). Move focus as in A1.

**C2. A refresh dims the whole card.** `SheliaCard.tsx:151`, `MagangHubCard.tsx:131`: `opacity-50` and `inert` feel slow and remove focus. **M.** Fix: keep full opacity, show a 2 px bar at the card top (the unused `progress-sweep` keyframe fits), and disable only the actions.

**C3. Each card shows loading in a different way:** skeleton blocks (`Absen.tsx:78`, `SheliaCard.tsx:169`) or plain text (`MagangHubCard.tsx:138`, `Riwayat.tsx:121`). **M.** `Riwayat.tsx:72` clears the grid on each month change, so the page flashes. Fix: use skeletons with the real shape. Draw the Riwayat grid at once (the dates are known) and add tints when data arrives.

**C4. Busy labels move the layout** (`SheliaCard.tsx:146`), and `button.tsx:8` has no pressed state. **L.** Fix: keep the label, add a `Loader2` spinner and `min-w`, and add `active:bg-primary/80`.

**C5. Long waits show no progress.** Generate (5–20 s, `GenerateLog.tsx:78-96`) and the extension send (`MagangHubCard.tsx:104-115`) only change a label. **M.** Fix: after 400 ms, show stage text ("Mengambil commit…", "Menulis log…") and shimmer lines in the textareas. Add "Batalkan".

**C6. Dialog motion is heavy** (`dialog.tsx:21,38`: `bg-black/80`, slide from top left). **L.** Fix: `bg-black/50`, fade and zoom-95, 150 ms.

## D. Responsive (below lg and at 375 px)

**D1. The Shelia header overflows on a phone (measured).** `SheliaCard.tsx:139` has no `flex-wrap`. It needs 346 px, but a 375 px phone gives about 293 px. The card gets wider and the page scrolls sideways (431 px in my test). **H.** Fix: add `flex-wrap`, use a RefreshCw icon button at `max-sm`, and move "Keluar" to the avatar menu.

**D2. The MagangHub footer overflows in its error state.** `MagangHubCard.tsx:173` needs 369 px with "Belum bisa memastikan… Cek lagi". The normal state needs 280 px. **M.** Fix: add `flex-wrap`, and use `max-sm:w-full` on "Kirim log".

**D3. The header is crowded (checked live).** At 375 px, the breadcrumb and the date chip (`AppShell.tsx:114-120`) each wrap to two lines inside the 56 px bar. **M.** Fix: `hidden sm:inline` on the chip, and `truncate` on the breadcrumb.

**D4. Dialogs can be taller than the screen.** `dialog.tsx:38` has no max height, so Pengaturan Generate can be cut off on short phones. `DialogFooter` (`dialog.tsx:73`) stacks buttons with no gap. **M.** Fix: add `max-h-[calc(100dvh-2rem)] overflow-y-auto`, and `gap-2` in the footer.

**D5. The camera preview is too large from 768 to 1023 px.** The 4:3 preview (`CameraCapture.tsx:79`) is about 700 px tall, so the submit button moves off screen. **M.** Fix: add `max-w-md mx-auto`, or use two columns from `md`.

**D6. Riwayat at 375 px:** the legend wraps unevenly and "– dari 10 hari kerja" wraps. **L.** Fix: a two-column legend grid, and "Belum ada data" for unknown counts.

## Ranked top 10
1. **A1:** Move focus to the result after check-in and send.
2. **A2:** Make the shortcuts focus the real first field (`[data-goto]`).
3. **D1:** Stop the Shelia header overflow on phones.
4. **A8:** Add glyphs to the Shelia half of the calendar.
5. **A3 + A4:** Make focus visible on read-only fields and "Unggah foto".
6. **B1:** Use one filled primary for each state.
7. **B2 + B3:** Put the MagangHub task first, with Generate above the fields.
8. **A5 + A6:** Add a global 2 px `:focus-visible` outline and `scroll-padding-top`.
9. **A7 + A9 + A10:** Fix the `--input` token, the dark calendar tints and the Ubah Absen error colour.
10. **C1 + C2:** Add an inline success moment and a calm refresh bar.
