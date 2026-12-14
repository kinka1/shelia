# Riwayat redesign — design

## Intent
Riwayat is the month view of an intern's attendance and logs. Today each day is two tinted halves (Shelia above,
MagangHub below) with a ten-item legend, so the intern must combine two codes to answer "is this day done?", the
Logbook is missing, a rejected log has no path, the day detail starts below the fold, and each month change flashes.
This step gives every day one state, puts the problems first, shows the day beside the calendar, and adds the Logbook.

Success: on opening Riwayat the intern reads "6 dari 8 hari kerja lengkap", sees any problem days at the top with a
way to deal with them, and can open any day to see and copy what was sent.

## Decisions by the owner
- Direction: report 02 as played back (one state per day, duty bars, Perlu tindakan, day detail beside the calendar,
  Sorot, Pekan column, Logbook in history, motion, phone layout). "Nothing, go ahead."
- Rejected logs are rare: the fix is copy and open, no edit or resend inside Phoenix. A missed check-out gets the same
  treatment: what happened, how to correct it (Shelia app or HR), and a ready-made "Salin" text. No request form.
- Leave days (cuti, izin, sakit) still expect the MagangHub log (the rule already on main).
- Approach: one pure `dayState()` beside today's month code; the page rebuilt on it (below).

## Sources
`docs/2026-12-14-ux-research-2/02-riwayat.md` and `mock-riwayat.html`; design system item 16 (calendar cells);
the Hari ini day model and Timeline patterns on main. Where this document and the report differ, this document wins.

## Goals

### Day state
1. A pure function in `lib/riwayat.ts` returns, per day of the month: a state, the duty marks, a short word for
   problem and neutral days, and the facts for the detail.
   | State | When |
   |---|---|
   | Perlu tindakan | a rejected MagangHub log (`state` REJECTED), or a session without a check-out after its window (missed check-out) |
   | Lengkap | Masuk, Log harian sent, Logbook filled (only for an intern with the Logbook connected), Pulang |
   | Belum lengkap | a past work day with a duty missing |
   | Tidak dihitung | weekend or a `holidays.ts` date with nothing done |
   | Hari ini / Nanti | today (counted only when complete) / a future day |
   - Leave days: the Shelia duties are excused (word "Cuti" / "Izin"); the log is still a duty.
   - Lateness and a mentor's pending review do not break "Lengkap"; the detail and the summary show them.
   - A source that failed to load makes its marks "tidak diketahui" (dotted) and the day does not count either way.
2. Duty marks in the Hari ini order: Masuk, Log harian, Logbook (only with the Logbook connected), Pulang. Done uses
   `success-ink`, rejected `destructive-ink`, missing a neutral track, unknown dotted.
3. Headline counts: "N dari M hari kerja lengkap" (M = past work days, plus today when complete), Perlu tindakan
   count, Log harian sent, Logbook filled, Shelia late count. No streak.

### Page
4. Header: "Riwayat", the month with [‹] [›] and "Bulan ini"; a summary row of the counts. Each summary item is a
   "Sorot" toggle (`aria-pressed`) that dims the days that do not match.
5. "Perlu tindakan" card (only when it has items, newest first): a rejected log ("Log 10 Des ditolak" with "Salin
   teks" and "Buka MagangHub"), a missed check-out ("Belum check-out 9 Des" with "Salin" of a short correction
   message and the line "Ajukan koreksi lewat aplikasi Shelia atau HR").
6. Calendar: Monday to Friday wide, Sabtu and Minggu narrow, then a "Pekan" column ("4 dari 5 lengkap"). Each cell:
   the date top left, the state icon top right in a distinct shape (filled circle with a check, half circle, triangle,
   dashed circle, ring with a dot for today), the duty marks at the bottom, and a word only on problem and neutral
   days ("Log ditolak", "Libur Natal", "Cuti"). Selected: the date in a filled blue pill. Today: a 2 px inset ring.
   Focus: the global outline. The grid is one Tab stop; arrow keys move a day, Home/End the week, PageUp/PageDown
   the month; each cell's accessible name is a sentence ("Kamis, 3 Desember. Lengkap. 4 dari 4 tugas.").
7. A short legend: the four state icons and the bar order.
8. Day detail beside the calendar (sticky on desktop), with [‹] [›] for the previous and next day:
   - the date with weekday and the state ("Lengkap · 4 dari 4 tugas");
   - Absen · Shelia: shift, Masuk (with "Terlambat N menit"), Pulang, "Menunggu pemeriksaan HR" when flagged, one
     block per session; a missed check-out shows the copy-and-correct block;
   - Log harian · MagangHub: the review pill, the send time, the three texts (3 lines each, expandable) with "Salin";
     a rejected log shows "Salin semua" and "Buka MagangHub";
   - Logbook: the review value as given, the time range, "Sama dengan log harian" when the text matches;
   - a missing value is a link: "Belum ada log · Isi di Hari ini" (today only) or plain "Tidak ada log" for the past.
9. States: first load (dates at once, marks shimmer, the detail as a skeleton); month change (the grid keeps its
   shape, a 2 px bar, marks fill in); one source failed ("Log MagangHub tidak dimuat. <reason> [Coba lagi]", dotted
   marks); not connected (a line with a link to Hari ini; no Logbook connection means three marks); the page cap
   ("Log sebelum <date> tidak dimuat. [Muat lagi]"); an empty month with "Ke bulan ini".
10. Times as `HH.MM`; no dashes in copy; the old "tanda ✓" page-cap note goes.

### Phone (below 768 px)
11. Order: month bar (44 px buttons), headline, Perlu tindakan, compact grid (date, icon and marks; words and Pekan
    hidden), "Arti tanda" disclosure, day detail. Opening a day scrolls the detail into view only when it is below
    the fold (`auto` scroll under reduced motion).

### Motion
12. Month change: a view transition on the grid (old out 12 px, new in from the travel side; 160 ms out, 260 ms in);
    cells fill with a 12 ms stagger (at most 400 ms); marks scale in. Day open: the date pill pops; the detail swaps
    (220 + 420 ms). Sorot: other days fade to 35 % (200 ms). Reduced motion: all instant.

## Non-goals
- Editing or resending a rejected log, or a correction request form (copy and open instead).
- A week view; MagangHub `/holidays` (the static list stays); a streak.
- The mentor's rejection note (where MagangHub keeps it is unknown; shown only if the log already carries it).
- Changes to the reminder service, the extension or other pages, except the rail count.

## Anti-goals
- Colour as the only cue for a state.
- A day marked "Belum lengkap" because a source failed to load.
- A false alarm for things the intern does not control (a pending mentor review, lateness).
- The page flashing empty on a month change.

## Approaches
1. **One pure `dayState()`, the page rebuilt on it (chosen).** Same pattern as the Hari ini day model; the month fetches
   and the late-answer guard stay.
2. Restyle the two-halves grid — rejected: the two-code reading is the problem.
3. A separate new page — rejected: duplicates the month fetching that works.

## Constraints
- No new dependencies. Indonesian copy, no dashes, `HH.MM`. One filled primary button per screen.
- Keep: the late-answer guard, failure per source, unknown counts never shown as 0, a sentence per day as its name.
- Existing tests keep passing; tests that assert the old grid or legend change to the new structure, not weaker.
- Verification: unit tests for `dayState` (each state, leave, holiday, unknown source, Logbook on and off), component
  tests for the page (Sorot, keys, detail, Perlu tindakan, states), Playwright mock screenshots at 1440 and 390 px.

## Builder's calls (settled after the builder check; the owner can override)
- **No rail count.** The month data lives only in the Riwayat page; fetching it on every page for a badge costs a
  Shelia month call and up to 10 MagangHub pages per app load. The "Perlu tindakan" card on the page carries it.
  (This replaces the rail count in goal 5.)
- **Missed check-out rule:** a past day with a check-in and no check-out. Today is never flagged (Hari ini owns it).
  The HR review line and "Terlambat N menit" show only when the month row carries those fields; otherwise the detail
  shows "Terlambat" from the status alone. No extra fetch per day.
- **Not connected is unknown, not missing.** Its marks are dotted, those duties do not decide the day, and the summary
  says "Hubungkan MagangHub untuk menghitung log" (or Shelia) with a link to Hari ini. A day decided only by the
  connected sources can still be Lengkap or Belum lengkap.
- **Leave days:** the Shelia duties are excused; the log and the Logbook (when connected) are duties; the day counts
  in M. A leave day without the log is Belum lengkap. (Same rule as Hari ini.)
- **Weekend or holiday with something done:** stays Tidak dihitung, shows its marks and its word ("Sabtu",
  "Libur Natal"), never Belum lengkap, and does not count in M.
- **Logbook fields (checked against a real `getData` reply):** rows carry `Date` ("Kamis, 10 Desember 2026"),
  `Start`, `End`, `Activities`, `Status Review` (seen: "Menunggu") and `Status`. The detail shows `Status Review` as
  given and `Start`–`End` as "08.00 sampai 17.00". A row counts as filled when it exists for the day.

## Left to the builder
- How the Logbook rows are fetched for a month (the existing `getData` call returns every row; reuse it, and the
  memo from the Logbook fix where it fits).
- File layout (expected `features/riwayat/`), icon choices, the exact correction text to copy.
- The MagangHub site URL for "Buka MagangHub" (the one the extension already uses).
