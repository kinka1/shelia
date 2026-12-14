# Ubah Absen redesign — design

## Intent
Ubah Absen is the Superadmin page to correct an intern's Shelia record. The owner uses it to fix clock-in times.
Today an edit opens a centred dialog with a raw datetime field and status codes, shows no recorded values or
before/after, cannot be undone, and the server's refusals (own record, HR review, time limits) appear only after
"Simpan". This step makes the correction safe and fast: find the person and day quickly, see what Shelia recorded,
see exactly what changes, and have 10 seconds to cancel.

## Decisions by the owner
- What is fixed: clock-in (and clock-out) times, by an administrator. "You go figure that out yourself."
- Scope: option A — the API has no admin route to change a check-out (only `PATCH /v2/attendance/admin/{id}/check-in`
  in the Shelia backend), so this step edits the check-in time and status only; the check-out shows, locked, with
  "Jam pulang belum bisa diubah dari Phoenix". A check-out route is a separate backend project, not now.

## Sources
`docs/2026-12-14-ux-research-2/04-ubah-absen.md`, `mock-ubah-absen.html`; the backend controller
`AdminAttendanceCheckInController` (rules below); the design system and patterns on main. This document wins.

## Backend facts used
- Superadmin only. Body `{ check_in_time: 'YYYY-MM-DD HH:MM', status: checked_in | late | completed | completedlate }`.
- A record without a check-in gets one (so an "undo" by a second write could not remove it).
- Refusals: ERR-HR-043 (403) the caller's own record; ERR-HR-085 (409) an open HR review; ERR-VAL-001 when the time is
  in the future, not before the session's check-out, or more than a day from the work date.

## Goals

### Find
1. Header: "Ubah Absen", the line "Khusus Superadmin. Perubahan langsung tercatat di Shelia.", and "Diperbarui HH.MM".
2. Filters: name search (server, 300 ms debounce, `/` focuses it); date chips "Hari ini", "Kemarin", "7 hari" plus a date
   field; status chips with counts (Semua, Hadir, Terlambat, Belum pulang, Tidak hadir, Cuti dan izin, Direview HR),
   filtered in the page (one chip per row, see Builder's calls 5). "7 hari" adds a Tanggal column and groups rows by day.
3. The URL holds `tanggal` (or `rentang=7`), `q` and `status`, so a reload and Back keep the view.
4. "Terakhir diubah": up to 3 names edited in this browser (a small local list), one tap fills the search.

### Read
5. Table columns: Nama, Masuk, Pulang, Status, Catatan, action. Status labels from `bucketOf()` in `lib/riwayat.ts`
   (Hadir, Terlambat, Direview HR, Cuti, Izin, Dinas, Tidak hadir) as icon + label + tint. Times `HH.MM` with tabular
   figures; a missing time reads "Belum masuk" / "Belum pulang". Catatan: "Diubah HH.MM oleh Anda" for edits made in
   this browser today.
6. A row under an open HR review (the server's rule, Builder's calls 1) shows a lock and "Direview HR"; the admin's own
   row (same NIK as the login) shows a lock and "Absen Anda". Their "Ubah" is disabled with that reason.
7. While the list reloads, rows stay visible but "Ubah" is disabled and a 2 px bar runs (the stale guard stays).
8. Phone (below 768 px): one row per person (name, Masuk, Pulang, status tag), tapping opens the edit sheet.

### Edit (side sheet)
9. A side sheet (bottom sheet on a phone) titled "Ubah absen · <nama> · <hari, tanggal>". It shows:
   - "Tercatat di Shelia": Masuk, Pulang, Status as recorded;
   - Jam masuk: the day as three chips (H-1, the work date, H+1: the backend's window) and a time field `HH.MM`;
   - inline limits before saving: not in the future, before the recorded check-out, within a day of the work date —
     each as text under the field, and "Simpan" disabled while a rule is broken;
   - Status: one choice, Ketepatan "Tepat waktu" / "Terlambat" (Builder's calls 2); an unknown recorded status starts
     with no choice (existing rule);
   - Jam pulang: shown, locked, "Jam pulang belum bisa diubah dari Phoenix.";
   - "Perubahan (N)": each changed field "lama → baru"; "Simpan" disabled with no change.
   Enter saves; Esc closes.
10. **Held save:** "Simpan" closes the sheet, marks the row "Menyimpan dalam 10 dtk", and shows a toast with
    "Batalkan". After 10 s the PATCH is sent; Batalkan cancels it (nothing was written). Leaving the page or closing
    the tab while a save is held asks the browser's "leave the page?"; leaving to another Phoenix page sends the held
    save at once and its result shows as a toast there. After the send: the row updates in place (no jump), toast "Absen <nama>
    diubah". A refusal shows on the row with the server reason and "Ubah lagi".
11. Own record: locked before saving by NIK (goal 6). If the server still answers ERR-HR-043, the row shows
    "Absen Anda tidak bisa diubah di sini." 

## Non-goals
Check-out editing (needs a backend route); bulk edit; a reason field (the API has none); saved views; site time
zones (the live server runs with `ATTENDANCE_SITE_TIMEZONE_ENABLED` unset, so every time is WIB).

## Anti-goals
A write the admin did not intend (no-op PATCH, untouched fields, stale rows); a change that cannot be cancelled within
10 s; a server refusal that could have been shown before saving.

## Approaches
1. **Rebuild the page on the existing list and edit calls (chosen).** `listAttendance` and `editCheckIn` stay; the page,
   a side sheet and a small held-save queue are new.
2. Undo by a second PATCH with the old values — rejected: a record without a check-in cannot be restored, and the
   backend's side effects of a write are unknown; the held save writes once.
3. Inline editing in table cells — rejected: no room for the recorded values and the before/after on a phone.

## Constraints
No new dependencies; Indonesian copy, no dashes, `HH.MM`; the stale guard, paging notice and access retry from the bug
batch stay; tests for the held save (send after 10 s, Batalkan, flush on leave), limits, filters in the URL, locks,
labels; Playwright mock screenshots at 1440 and 390 px.

## Left to the builder
File layout (expected `features/ubah-absen/`), the local "recently edited" storage key, chip styling, the exact
grouping layout for "7 hari".

## Builder's calls (from the builder check; the owner handed over the how)
1. **HR lock rule:** the server's own rule, `needs_hr_review && hr_review_status` not `approved`/`rejected`; `AdminRow`
   gains `hrOpen: boolean` from those fields. A `pending_review` status alone does not lock. Cost if wrong: a row
   locked that the server would accept, or the reverse; ERR-HR-085 still shows on the row.
2. **Status:** the admin picks only Tepat waktu / Terlambat. The record's code family is kept: a record with
   `completed`/`completedlate` sends `completed`/`completedlate`; any other sends `checked_in`/`late`. So a time-only
   edit never changes the stored code, and "masih bekerja / sudah pulang" is never asked (V2 keeps `checked_in`/`late`
   after check-out). Cost: an admin cannot move a record between families (no known need).
3. **Leaving with a held save:** `beforeunload` prompt while a save is held; on in-app navigation the page sends the
   held save on unmount, and its result toast shows on the next page (sonner is global). No `keepalive` path. Cost: a
   forced tab kill during the 10 s loses that save (the admin saw the "leave?" prompt).
4. **Day chips:** always three (H-1, work date, H+1), the backend's exact window; the recorded day starts selected.
5. **Status chips:** one chip per row, in this order of priority: Direview HR (call 1), Tidak hadir, Cuti/Izin/Dinas
   (one chip "Cuti dan izin"), Terlambat, Hadir — from `bucketOf()` plus the HR rule in the page; `riwayat.ts` does
   not change. "Belum pulang" is not a chip (check-out is optional now). Counts add up to Semua.
6. **Time zone:** all WIB (live flag unset, checked 2026-12-14).
7. **Own record:** locked before saving by comparing the row's `employee.nik` with the logged-in NIK; `AdminRow`
   gains `nik`. Cost: none if NIKs match; ERR-HR-043 still shows on the row.
