# 02 · Riwayat (history) page

Mockup: `mock-riwayat.html` (3 frames and a states row; add `#dark` to the URL for the dark theme).

## 1. Current state

| # | Where | Finding | Sev |
|---|---|---|---|
| C1 | `Riwayat.tsx:22-42,140-141` | Two tinted halves per day give up to 60 coloured blocks a month. The user must combine two codes to see "is this day done?". The top half uses colour only (04 A8). | H |
| C2 | `riwayat.ts:58`, whole page | The Logbook is not in history. | H |
| C3 | `riwayat.ts:78-82,92` | A public holiday reads "Belum dikirim", and leave stays in the "hari kerja" count. After 25 December, Natal shows a missing log. Leave reads as failure. | H |
| C4 | `Riwayat.tsx:167-189,194-222` | The totals take the right column. The day detail starts below the fold. | M |
| C5 | `Riwayat.tsx:211-218,170` | A rejected log shows a red pill only: no mentor note, no action, no copy button. "Ditolak" in the totals does not link to the day. | H |
| C6 | `Riwayat.tsx:200-207`, `Sessions.tsx:38-40`, `SheliaCard.tsx:174` | A missed check-out has no path: "Ajukan koreksi absen" has no link. Riwayat shows "Pulang -" and hides `needs_hr_review`. | M |
| C7 | `Riwayat.tsx:72,121` | Each month change clears the grid and shows one line of text. The page flashes and jumps (04 C3). | M |
| C8 | `Riwayat.tsx:135-139` | 31 tab stops. `aria-pressed` gives a date toggle semantics. The selected day has an outline that looks like a focus ring. Today adds a second ring. | M |
| C9 | `Riwayat.tsx:39` vs `mhFormat.tsx:19-21` | "Menunggu review" is amber in the grid, blue in the pill. A mentor wait is not the intern's problem, so amber is a false alarm. `mhFormat.tsx:13-14` makes Izin and Sakit amber too. | M |
| C10 | `Riwayat.tsx:20,203-204,196` | Times show "08:01", not "08.01". The send time (`maganghub.ts:41`) is hidden. The title has no weekday (`mhFormat.tsx:4-8`). | L |
| C11 | `Riwayat.tsx:83,85,188`, `riwayat.ts:124` | Copy has dashes ("–", "Senin–Jumat"). The page-cap note refers to "tanda ✓", which the split design removed. | L |
| C12 | `Riwayat.tsx:113,116` | Errors are raw `role="alert"` text with no "Coba lagi". In the grid, unknown and missing look the same. | M |
| C13 | `Riwayat.tsx:147-164` | The legend has up to 10 items in two rows. The user must learn "atas" and "bawah". Swatches are 1.14:1. | M |
| C14 | `Riwayat.tsx:68` | Smooth scroll ignores reduced motion and also runs on desktop. | L |

Keep: the late-answer guard (`:65,74`), failure per source, unknown counts not shown as 0, and a sentence as each day's accessible name.

## 2. References

1. **GOV.UK summary list and summary card.** Key and value rows with actions; a missing value is a link, not a dash. https://design-system.service.gov.uk/components/summary-list/ → one list per system in the detail.
2. **GOV.UK task list.** "Completed" is plain text so open items stand out. https://design-system.service.gov.uk/components/task-list/ → complete days stay quiet.
3. **Carbon status indicators.** Icon, shape, colour and label; do not reuse one shape with several colours. https://carbondesignsystem.com/patterns/status-indicator-pattern/
4. **WCAG 2.2, Understanding 1.4.1.** Colour is fine when another visual cue repeats it. https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
5. **GitHub contribution graph (2023).** Table semantics, arrow keys, a sentence per cell, Enter filters the activity list. https://github.blog/changelog/2023-03-02-accessibility-improvements-for-the-contribution-graph/ → grid keys, and summary items that filter the grid.
6. **WAI-ARIA APG date picker.** Roving tabindex, one tab stop, live month heading. https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/
7. **Apple Fitness month view.** One composite mark per day: https://support.apple.com/108359. Users must open each day to find one ring: https://discussions.apple.com/thread/253668419 → add "Sorot".
8. **Strava Training Log, Polar Flow.** Weekly totals beside the calendar. https://support.strava.com/hc/en-us/articles/206535704-Training-Log → a quiet "Pekan" column, no streak.
9. **Timesheet approval (ClickUp, ServiceNow).** A rejected sheet returns with a reason and a resubmit action. https://help.clickup.com/hc/en-us/articles/27090646766231-Timesheet-approvals → "Perlu tindakan" list and fix mode.
10. **HR attendance regularization (greytHR, Zoho People).** Pick the day, give a reason, the manager approves. https://www.greythr.com/help-ess-web/attendance-activities/apply-attendance-regularization → "Ajukan koreksi absen" from the day.
11. **Month grid plus day list on phones.** https://mantine.dev/schedule/mobile-month-view
12. **Same-document view transitions, reduced motion.** https://developer.chrome.com/docs/web-platform/view-transitions/same-document

## 3. Target design

### 3.1 One state per day, four duties
Put one `dayState()` in `riwayat.ts`:
- **Lengkap:** Masuk, Log harian sent, Logbook filled (Logbook users only), Pulang. Mentor approval is not necessary; the intern does not control it.
- **Perlu tindakan:** a rejected log or Logbook row, or a missed check-out past its limit. Highest priority.
- **Belum lengkap:** a past work day with a missing duty.
- **Tidak dihitung:** weekend, public holiday (MagangHub `/holidays`), izin, sakit, cuti. Dinas counts as present.
- **Hari ini**, **Nanti.** Unknown data (source failed) is never "belum".
- Lateness does not break "Lengkap". The detail and the summary show it.

Headline: "6 dari 8 hari kerja lengkap". Today joins the count only when it is complete, as in the prototype. No streak.

### 3.2 Day cell
```
┌───────────────┐  ┌───────────────┐  ┌───────────────┐
│ 3          (✓)│  │ 10          ▲ │  │ 7           ◌ │
│               │  │ Log ditolak   │  │ Sakit         │
│ ▬  ▬  ▬  ▬    │  │ ▬  ▬  ▬  ▬    │  │               │
└───────────────┘  └───────────────┘  └───────────────┘
```
- Top left: date. Top right: state icon. Five shapes: filled circle with check, half circle, triangle, dashed circle, ring with dot (today).
- Bottom: four segments in the Hari ini order: Masuk, Log harian, Logbook, Pulang. Done uses `--success-ink`, rejected uses `--danger-ink`. Users without a Logbook get three.
- A word only on problem and neutral days ("Log ditolak", "Libur Natal").
- Selected: date in a filled blue pill. Today: 2 px inset ring (prototype `.today`). Focus: the global 2 px outline. Three different cues.
- Columns: Monday to Friday wide, Sab and Min narrow, then "Pekan" ("4 dari 4 lengkap"). Do not write "Minggu" for week, because it also means Sunday.

### 3.3 Page at 1440 px (Frame 1)
```
Riwayat                                    [‹] Desember 2026 [›]  [Bulan ini]
[Hari lengkap 6 dari 8 ▬▬▬▬▬▬▭▭][Perlu tindakan 2][Log harian 8][Logbook 8][Shelia 1× terlambat]
┌ Perlu tindakan (2) ─────────────────┐ ┌ Kamis, 3 Desember 2026   [‹][›] ┐
│ ▲ Log 10 Des ditolak    [Perbaiki]  │ │ (✓ Lengkap) 4 dari 4 tugas      │
│ ◐ Belum check-out 9 Des [Ajukan...] │ │ Absen · Shelia        (list)    │
├ Kalender ───────────────────────────┤ │ Log harian · (✓ Disetujui)      │
│ 5 wide + 2 narrow + Pekan           │ │   Terkirim, 3 texts, Salin      │
│ legend: 4 states + segment key      │ │ Logbook · (✓ Disetujui)         │
└─────────────────────────────────────┘ └ sticky, 430 px ─────────────────┘
```
- Each summary item is a "Sorot" toggle (`aria-pressed`). It dims the days that do not match (Frame 2).
- The detail stays beside the grid and is sticky. [‹][›] and the arrow keys move one day.

### 3.4 Day detail
One card with one summary list per system:
- **Absen · Shelia:** Shift, Masuk with a "Terlambat 21 menit" pill, Pulang, Lokasi. One list per session. "Menunggu pemeriksaan HR" when `needs_hr_review`.
- **Log harian · MagangHub:** review pill, Terkirim time, Aktivitas, Pembelajaran, Kendala. Each text shows 3 lines and a "Salin" button.
- **Logbook:** "Status Review" as given, Jam, "Sama dengan log harian" when equal, Bukti as the repo name.
- A missing value is a link: "Belum ada log · Isi di Hari ini".

### 3.5 Rejections and corrections (Frames 2 and 3)
- The "Perlu tindakan" card shows only when it has items, newest first, from all loaded months. The rail item "Riwayat" shows the count.
- **Perbaiki log** opens fix mode in the panel: the mentor note in a red callout, the editable texts, "Lihat teks yang ditolak", and one primary "Kirim ulang ke MagangHub" with the prototype's 10 s held send.
- **Ajukan koreksi absen** opens a small dialog: "Jam pulang sebenarnya" and "Alasan" (10 to 255 characters). After the send, the day shows "Koreksi diajukan 14 Des 09.20 · Menunggu HR".
- Verify before the build:
  - which MagangHub field holds the mentor note;
  - whether a REJECTED log accepts an edit (nginx blocks PUT, `docs/2026-11-16-maganghub-real-list-plan.md:24`, so the extension must send it);
  - whether Shelia has a correction endpoint;
  - which "Status Review" values the Logbook uses besides "Menunggu".
- Fallback for each: "Salin teks" plus "Buka MagangHub" or "Buka Shelia".

### 3.6 Week or month
Keep the month as the only view. Five work days fit in one grid row, so a week view adds a mode but no facts. Timesheet week views exist to enter hours; Phoenix enters none. The "Pekan" column gives the weekly total. Add a week view only if Logbook weekly plans (`getData.weeklyPlans`) come into Phoenix.

### 3.7 Phone at 390 px (Frame 3)
- Order: month bar (44 px buttons), "6 dari 8" line, Perlu tindakan, grid, "Arti tanda" disclosure, day detail.
- Cells are 51 × 52 px with date, icon and segments. Words and "Pekan" hide.
- Scroll the detail into view only when it is below the fold.
- Actions are full width and 44 px tall.

## 4. States
- **First load:** dates show at once; segments shimmer; the panel shows a skeleton.
- **Month change:** the grid keeps its shape; a 2 px bar runs at the top; tints fill as data comes.
- **One source fails:** "Log MagangHub tidak dimuat. Gagal terhubung. [Coba lagi]". Its segments are dotted ("tidak diketahui"); the day does not count.
- **Not connected:** Shelia or MagangHub, with a link to Hari ini. No Logbook login: three segments.
- **Token expired:** one line plus "Perbarui".
- **Page cap:** "Log sebelum 3 Okt tidak dimuat. [Muat lagi]".
- **Empty month:** "Belum ada catatan di Juli 2026. Riwayat mulai Senin, 3 Agustus 2026." plus "Ke bulan ini". Disable [‹] before the first month with data.
- **All clear:** no Perlu tindakan card.
- **Offline:** keep the last data with "Data dari 09.12".

## 5. Motion

| Event | Motion | Time | Reduced motion |
|---|---|---|---|
| Month change | View transition `cal`: old grid out 12 px, new grid in from the travel side; title rolls (prototype `.roll`) | 160 ms out, 260 ms in, `--ease` | Instant swap |
| Cells fill | Tint fades in, 12 ms stagger in reading order (max 400 ms); segments `scaleX` 0 to 1 | 450 ms | Final state |
| Day open | Date pill `pop`; panel uses prototype `pOut` and `pIn` (`view-transition-name: day`) | 220 + 420 ms | Instant; scroll `auto` |
| Sorot | Other days go to 35 % opacity | 200 ms | Instant |
| Hover | Border colour only, no lift | 150 ms | Same |
| Calm peak: fix sent | Row collapses (`grid-template-rows` 1fr to 0fr); the cell goes from red to green with prototype `glow` once; count rolls 2 to 1 | 300 ms + 1.6 s | Swap; a status line says it |

No confetti. No shake on errors. Only the loading bar loops.

## 6. Accessibility
- Grid: `role="grid"`, one row per week, roving tabindex (one tab stop). Arrows, Home and End (week), Page Up and Page Down (month), Enter opens the panel. Use `aria-selected` and `aria-current="date"`.
- Each cell name is a sentence: "Kamis, 10 Desember: Perlu tindakan. Masuk 07.55, log harian ditolak mentor, Logbook menunggu review, pulang 17.02".
- The month heading is `aria-live="polite"`. Enter moves focus to the panel heading (`tabIndex={-1}`); Escape returns it to the day.
- Colour always repeats with a shape, and for problems with a word.
- Contrast, light and dark: success-ink on tint 4.97 and 8.21; warning-ink 5.0 and 8.56; danger-ink `#C0123E` 5.51, dark `#FF8FA8` 7.04; muted on chip 4.69; white on primary 5.65 and 4.63. Done segments on the tint: 4.97 (≥3:1). Dark `--input` `#545870` is 2.57:1; use `#7A7E96` (4.49:1).
- Targets: phone cells 51 × 52 px, buttons 44 px. Empty weekend cells are not buttons.

## 7. Ranked changes

| # | Change | Fixes | Effort |
|---|---|---|---|
| 1 | Holidays and leave are neutral: read `/holidays`, no "Belum dikirim" on them, correct the count | C3 | S |
| 2 | `dayState()` and the new cell: one icon, a word for problems, four segments; remove the halves; blue for "Menunggu" | C1, C9, C13 | M |
| 3 | "Perlu tindakan" card, mentor note, "Salin" per text | C5 | M |
| 4 | Keep the grid on month change; "Coba lagi" per source; unknown is not missing | C7, C12 | S |
| 5 | Detail beside the grid, summary lists, send time, weekday, "08.21" | C4, C10 | M |
| 6 | Logbook in history: one `getData`, match on `Date` | C2 | M |
| 7 | Grid roles and keys; selected day as a filled pill | C8 | M |
| 8 | Summary items as "Sorot" toggles | C5 | S |
| 9 | Motion and reduced motion | C14 | S |
| 10 | Copy: no dashes, remove the "tanda ✓" note | C11 | S |
| 11 | "Ajukan koreksi absen" and HR status | C6 | M (L without an API) |
| 12 | Fix mode with resend through the extension, after the API check | C5 | L |
