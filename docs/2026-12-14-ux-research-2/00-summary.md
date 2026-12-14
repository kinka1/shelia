# UX research team 2 · every page · summary (2026-12-14)

Seven researchers each studied one area of Phoenix. Each wrote a report (`01`–`07`) and a static mockup (`mock-*.html`; open in Chrome, most have a light/dark switch and live motion). The approved "Hari ini" prototype is `prototype-hari-ini.html`. Team 1 research is in `../2026-12-14-ux-research/`.

## Direction (decided by the owner)

- The admin-panel family look: dark rail `#1E1E2D`, Inter, primary blue, white bordered cards, status = label + icon + tint, light and dark themes, Indonesian copy without dashes.
- The A+ "Hari ini" prototype: a day list with times, one primary action per state, AI drafts in the background, one send for both logs with a 10 second undo, a calm completion peak, rich but purposeful motion, no daily confetti, reduced motion respected.

## 1. Bugs in the live app (fix whatever the redesign order)

| # | Where | Problem | Source | Effort |
|---|---|---|---|---|
| B1 | Hari ini | A tab left open overnight can offer yesterday's text as today's log with "Kirim log" enabled. Found by reading; confirm with a test first. | 01 G1 | S |
| B2 | Ubah Absen | Old rows keep live "Ubah" buttons while a new date loads. | 04 #1 | S |
| B3 | Ubah Absen | An unknown status silently becomes `checked_in` on save. | 04 #2 | S |
| B4 | Ubah Absen | Records after the first 100 are missing, with no sign. | 04 #8 | S–M |
| B5 | Ubah Absen | A failed role check sends a real Superadmin home with no message. | 04 #5 | S |
| B6 | Log API | A logbook or Shelia answer of HTTP 200 with `status: "error"` shows a green 200 and is missed by the "Gagal" filter (from the logbook work). | 03 #1 | S |
| B7 | Riwayat | Holidays and leave count as missing ("Belum dikirim"), and leave lowers the work-day score. | 02 #1 | S |
| B8 | Reminders | Check-out gap: the Chrome alarm fires before check-out opens, nothing fires before it closes, and Telegram never names a missed check-out. | 07 #1 | S |
| B9 | Design system | The prototype's reduced-motion rule (`animation: none`) hides the completion check and rings; field edges and the dark toast focus ring fail contrast. | 06 #1–3 | S |

**Decision for the owner (not a plain bug):** MagangHub "Keluar" also deletes the Generate repo tokens, the DeepSeek key and the draft, with no undo (a deliberate privacy choice in the code). Since the Logbook evidence link comes from the Generate settings, it empties that too. Report 05 proposes: each disconnect removes only its own keys, with a 10 second "Batalkan", plus one "Keluar dan hapus semua".

## 2. Themes that cross pages

1. **One status per destination, on the page, with a retry for only the failed one** (01, 03).
2. **"Perlu tindakan" over silence:** problems get a word, an icon and one fix button; done things stay quiet (01, 02, 03).
3. **Deep links `?do=masuk|pulang|log`:** every reminder opens Hari ini in the right state, camera on, focus on the one button (07, 01).
4. **One "Koneksi" page** replaces the three scattered "Keluar" buttons and shows the health of each connection (05, 07).
5. **Holidays from MagangHub `/holidays`** (already proxied by nginx) for Hari ini, Riwayat and both reminder channels (01, 02, 07).
6. **Fresh data without buttons:** refresh on focus and on date change; remove "Muat ulang status" (01, 04).
7. **One error formula:** cause, effect on the duty, steps, one button; technical detail behind "Detail dari …" (01, 03).
8. **Design system first:** tokens with contrast numbers, one 2 px focus ring, 5 durations and 3 easings, 3 view-transition names, reduced motion that still shows the end state (06).

## 3. Per page, the top changes

- **Hari ini (01):** date rollover (B1); per-destination results on the page; MagangHub connect inside its card so the draft stays; offline banner; rest state on weekends, holidays and leave; check-in edge states; phone sticky action bar.
- **Riwayat (02):** one state per day (Lengkap / Belum lengkap / Perlu tindakan) with an icon and four bars (Masuk, Log harian, Logbook, Pulang); "Perlu tindakan" card; day detail beside the grid with "Salin"; Logbook in history; no streak number.
- **Log API (03):** one failure rule (B6); explanation table per source and code; answer in place on phones; links from Hari ini errors to their entry; safe "Salin laporan".
- **Ubah Absen (04):** bug fixes B2–B5; edit sheet with recorded values, before/after, reason, who/when; 10 second undo (confirm only where undo cannot work); date and status chips, URL state, real pagination; no bulk edit.
- **First run (05):** "Siapkan Phoenix" checklist (3 required, 3 optional, each checked for real); extension step that survives Chrome's reload; Koneksi page; better login; Logbook PIN check at 6 digits.
- **Design system (06):** 18 ranked token and component changes, mostly S; full light and dark contrast tables.
- **Shell and reminders (07):** check-out gap (B8); rewritten Chrome and Telegram copy; deep links; page titles and h1 focus; account menu with Keluar per system; flat rail with an open-task badge; phone bottom bar.

## 4. Open questions (need the backend or the owner)

- MagangHub: where is the mentor's rejection note, and does it accept an edit through the extension? (02)
- Shelia: is there a correction ("Ajukan koreksi absen") endpoint and a reset-password route? (02, 05)
- Logbook: which review values exist besides "Menunggu"? Is the Logbook email the same as the Cloudflare Access email? (02, 05)
- Ubah Absen API: Q1–Q6 in report 04 §10 (status meanings, PATCH limits, filters, employee id, `updated_at`, side effects).

## 5. Proposed order (for the owner to confirm)

1. **Bug fixes B1–B9** (small, independent; each with a failing test first).
2. **Design system foundation** (06): tokens, focus, motion tokens, components. Every page builds on it.
3. **Shell + Hari ini redesign** (07 + 01 + prototype), with deep links.
4. **First run + Koneksi** (05).
5. **Riwayat** (02), then **Log API** (03), then **Ubah Absen** (04).
