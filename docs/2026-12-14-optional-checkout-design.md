# Optional check-out and the Logbook start date — short design

## Decisions by the owner
- Shelia check-out (Pulang) is optional.
- The internal Logbook is not due before 10 December 2026.
- Reminders: option A — Telegram stops naming people for check-out, the Chrome "tutup" alarm goes, the Chrome
  "Absen pulang sudah dibuka" alarm stays as a soft hint.

## Changes
- **Hari ini (day model):** Pulang stays as a timeline row marked "Opsional" (its check-out still works from the row);
  it is left out of "N dari M", the badge and the tab title; the next steps end after the log (and Logbook), so the day
  reaches "Semua beres" without a check-out. The "Tinggal pulang" wait panel goes.
- **Riwayat:** Pulang is shown as information and is not a duty: a day is Lengkap without it, and a missing check-out
  is never Perlu tindakan (no copy-and-correct block).
- **Logbook start:** a fixed `LB_START = '2026-12-10'`; in Riwayat the Logbook mark for earlier days is `excused`.
- **Reminders:** `remindSchedule` stops sending `tutup` (the extension already clears that alarm when it is absent);
  `reminder/render.ts` names only the log as open in the afternoon; the Pulang column stays in the table as information.

## Approaches
One sensible way: change the rules where they live (day model, `riwayatMonth`, `remindSchedule`, `render.ts`). Hiding
Pulang in the UI only would leave the counts and reminders saying it is due.

## Verification
Unit tests for each rule (RED first), the existing suites updated where they asserted the old rule, reminder tests.
