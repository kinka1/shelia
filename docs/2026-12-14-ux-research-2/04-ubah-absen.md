# 04 · Ubah Absen (Superadmin page)

Scope: `pages/UbahAbsen.tsx`, `lib/adminAttendance.ts`, `components/ListPagination.tsx`, the 2026-11-25 design and plan. Mockup: `mock-ubah-absen.html` (list 1440, edit 1440, states, phone 390 in dark and light).

## 1. Top three

1. **Make every edit visible and reversible.** Show the recorded values, a before/after diff and a who/when line. After a normal save, give 10 s to "Batalkan" (a PATCH with the old values). Confirm only when the API cannot restore the old record.
2. **Never act on stale or hidden data.** Disable "Ubah" while the list reloads. Never change a field that the admin did not touch. Lock own records and records in HR review before the server refuses them.
3. **Find the person and day in two actions.** Date chips, status chips with counts, `/` for search, recently edited people, filters in the URL.

## 2. Current state

| # | Where | Problem | Sev |
|---|---|---|---|
| C1 | `UbahAbsen.tsx:83-97,117-139` | After a date or search change, old rows keep live "Ubah" buttons until the new response arrives. No loading sign. The admin can edit a row of the previous date. | H |
| C2 | `UbahAbsen.tsx:22-23` | A status outside the four codes (`absent`, `pending_review`, `leave`) silently becomes `checked_in`. A time-only edit then changes the status too. | H |
| C3 | `UbahAbsen.tsx:45-66` | No recorded values, diff, reason, audit line or undo. "Simpan" is on with no change (`:66`), so a no-op PATCH writes an official record. | H |
| C4 | `SessionProvider.tsx:38`, `UbahAbsen.tsx:99-100` | A failed role check (network) counts as "not allowed": a real Superadmin goes to `/` with no message. During the check, the page is blank. | M |
| C5 | `adminAttendance.ts:33` | `per_page: 100`; `data.meta` is ignored. Records after 100 are missing with no sign. `ListPagination` is not used. | M |
| C6 | `UbahAbsen.tsx:14,59,131` | Raw codes (`completedlate`). "08:40", not the family's "08.40". "–" for a missing time. | M |
| C7 | `UbahAbsen.tsx:51` | `datetime-local` accepts any date. The server refuses future, after check-out and more than 1 day from the work date (422), but only after "Simpan". | M |
| C8 | design doc | Own record (ERR-HR-043) and HR review (ERR-HR-085) fail only after save. The list already shows both. | M |
| C9 | `UbahAbsen.tsx:105-116` | One date only: no "Kemarin", range, status filter or URL state. One empty text for "no rows" and "no match". | M |
| C10 | `UbahAbsen.tsx:42-69` | No `<form>`, so Enter does not save. The centred dialog hides the list. | L |
| C11 | `UbahAbsen.tsx:17` | Error text 3.36:1 (prior A10). | M |
| C12 | `table.tsx:9` | At 390 px the 5-column table scrolls sideways. | M |

## 3. References

| Source | Finding → use here |
|---|---|
| [NN/g, Data tables](https://www.nngroup.com/articles/data-tables/) | Find, compare, edit one row, act. Edit in place only for narrow tables; a side panel keeps the table visible. → Side sheet, visible filter chips. |
| [Carbon, Edit pattern](https://v10.carbondesignsystem.com/community/patterns/edit-pattern) | High-impact edits: warn that the edit "cannot be undone" and show a change summary. → Diff; confirm only when irreversible. |
| [Cloudscape, Inline edit](https://cloudscape.design/patterns/resource-management/edit/inline-edit/) | Errors next to the field. An edited row stays in place until refresh. → Inline errors; the saved row does not jump. |
| [Cloudscape, Filter persistence](https://cloudscape.design/patterns/general/filter-patterns/filter-persistence-in-collection-views/) | Filters in the URL. → `?tanggal=&q=&status=` |
| [PatternFly, Inline edit](https://www.patternfly.org/components/inline-edit/design-guidelines) | Row edit and field edit are different patterns. → No edit controls in cells. |
| [TimeTrex, Correction policy](https://www.timetrex.com/blog/timesheet-correction-policy) | Keep the original and a reason; "record who made the change and when". → Audit line, reason. |
| [LifeLenz, Punch change report](https://intercom.help/lifelenz/en/articles/9261784-time-punch-change-approval-report) | Original punch next to the changed one. → "Tercatat di Shelia" block. |
| [Oracle, Change audit options](https://docs.oracle.com/en/cloud/saas/human-resources/faitl/change-audit-options.html) | Reasons from a set list. → Reason chips. |
| [Quickbase, Audit logs](https://help.quickbase.com/docs/manage-data-changes-in-audit-logs) | Previous and current value, plus "Restore previous values". → Diff and undo. |
| [Basis, Bulk editing](https://design.basis.com/bulk-editing); [MODX, Preview and apply](https://docs.modx.pro/en/components/msbulkeditor/interface/preview-and-apply) | Bulk edits need per-row before/after and row exclusion. → Reason to skip bulk. |
| [Raskin, Never use a warning when you mean undo](https://alistapart.com/article/neveruseawarning/); [NN/g, Confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/) | Routine confirms become reflex; undo protects. → Undo by default. |
| [W3C APG, Table](https://www.w3.org/WAI/ARIA/apg/patterns/table/); [Roselli, ARIA grid](https://adrianroselli.com/2020/07/aria-grid-as-an-anti-pattern.html) | Rows with buttons need a native table, not a grid. → Keep `<table>`. |
| [NN/g, Mobile tables](https://www.nngroup.com/articles/mobile-tables/) | About 2 columns fit on a phone. → List rows at 390 px. |

## 4. Target design

### 4.1 Find

```
Ubah Absen   Khusus Superadmin. Perubahan langsung tercatat di Shelia.      Diperbarui 17.40
[ Cari nama        / ] [Hari ini | Kemarin | 7 hari] [Sen, 14 Des 2026 v]       [ ] ganti hari
(Semua 58) (Terlambat 9) (Belum pulang 5) (Tidak hadir 3) (Cuti dan izin 2) (Direview HR 1)
Terakhir diubah: Arif Hidayat · Citra Maharani
```

- Keep the server search and its 300 ms debounce. `/` focuses it.
- "7 hari" adds a "Tanggal" column and groups rows by day.
- Status chips filter on the client, unless the list has a status parameter (Q3).
- The URL holds date, query and status, so refresh and Back keep the view.
- "Terakhir diubah" comes from the edit log (4.5). The admin often edits the same test employee again.
- Read `data.meta.total`; reuse `ListPagination` (10, 25, 50).
- Skipped: saved views. Add them when several admins share fixed filters.

### 4.2 Read

```
Nama ^             Masuk        Pulang         Status            Catatan
Arif Hidayat       08.21        17.30          [clock Terlambat] Diubah 17.38 oleh Anda  [Ubah]
Kantor Surabaya
Dimas Anggara      07.44        17.01          [check Hadir]     Absen Anda              [lock Ubah]
Fajar Ramadhan     Belum masuk  Belum pulang   [x Tidak hadir]                           [Ubah]
```

Reuse `bucketOf()` from `lib/riwayat.ts`, so Riwayat and Ubah Absen use the same labels.

| Codes | Tag (label, icon, tint) |
|---|---|
| `checked_in`, `completed` | Hadir, check, success |
| `late`, `completedlate` | Terlambat, clock, warning |
| `pending_review` | Direview HR, eye, purple; locked |
| leave, sick, trip | Cuti / Izin / Dinas, minus, neutral |
| `absent`, unknown | Tidak hadir, x, danger |

Times use "08.40" with tabular figures. A missing time reads "Belum masuk" or "Belum pulang". The second line shows branch or NIK if the list sends it (Q4).

### 4.3 Edit in a side sheet

```
Ubah absen · Citra Maharani · Senin, 14 Desember 2026 · Kantor Malang      [Tutup Esc]
Tercatat di Shelia:  Masuk 08.05 | Pulang 17.08 | Terlambat, sudah pulang
Jam masuk  [Sen 14 Des | Sel 15 Des] [07.55]   Sebelum jam pulang 17.08, dan sudah lewat.
Status     Ketepatan [Tepat waktu | Terlambat]
           Tahap     [Masih bekerja | Sudah pulang]       dikirim sebagai `completed`
Jam pulang 17.08 (lock) tidak bisa diubah di sini.
Perubahan (2)                              Bisa dibatalkan 10 dtk setelah simpan
  Jam masuk  08.05 -> 07.55
  Status     Terlambat, sudah pulang -> Tepat waktu, sudah pulang
Alasan (opsional)  (Uji coba) (Koreksi lupa absen) (Koreksi jam salah) [.......]
Riwayat di Phoenix  16.02 · Anda · Status Tepat waktu -> Terlambat · Uji coba
                                              [Batal] [Simpan perubahan  Ctrl Enter]
```

- Reuse `ui/sheet.tsx`: right side, 460 px, light scrim; the row stays marked. Phone: bottom sheet.
- Ketepatan × Tahap maps to the four codes. The code stays visible. "Sudah pulang" is off with no check-out.
- Fields start at the recorded values. An unknown status starts empty, and the admin must pick one (fixes C2).
- The day choice replaces `datetime-local`: work date or next day (night shift).
- Client checks copy the 422 rules. Errors sit under the field with `aria-invalid`; server field errors use the same place.
- "Simpan" is off until the diff has a row.
- A `<form>`: Enter in the time field and Ctrl+Enter save.

### 4.4 Undo or confirm

| Case | Rule |
|---|---|
| Recorded check-in, status in the 4 codes | Save at once. Undo bar "Arif Hidayat disimpan · Batalkan · Ctrl Z", 10 s, pauses on hover or focus. Undo sends the old time and status. |
| No recorded check-in | Footer step: "Tidak bisa dibatalkan. Absen ini belum punya jam masuk, dan Shelia tidak bisa menghapusnya." [Kembali] [Simpan permanen]. Focus on "Kembali". |
| Old status outside the 4 codes | Same step; it names the status that cannot come back. |
| Own record, HR review | Locked. |

A held save is safer but slower. The admin checks Riwayat right after a save, and the PATCH can reverse itself. If the PATCH starts notifications or payroll work, use a held save (Q6). If undo fails, show a persistent toast with the old values and "Coba lagi".

### 4.5 Audit and reason

- Phoenix keeps an edit log in `localStorage` (last 200): time, admin, record, name, date, before, after, reason, result.
- It feeds the "Riwayat di Phoenix" line, the "Diubah 17.38 oleh Anda" note and the recent chips.
- The reason is optional. Its label says it stays in Phoenix, because the PATCH has no reason field.
- If the list sends `updated_at` or `updated_by`, show that instead (Q5).

### 4.6 Bulk actions: none

Each PATCH changes an official record, there is no bulk endpoint, and partial failures would follow. The job is one employee at a time. If a need comes, use a per-row preview with exclusion and a result per row (Basis, MODX).

### 4.7 Phone, 390 px

- Rows of 64 px: name and tag, then "Masuk 08.21 · Pulang 17.30".
- Date and status chips scroll sideways.
- A tap opens a bottom sheet with a sticky footer and 44 px buttons. The native time input gives the wheel.

## 5. States

| State | What shows |
|---|---|
| Role check runs | Page skeleton after 300 ms. |
| Role check failed | "Phoenix belum bisa memeriksa akses Superadmin." [Coba lagi]. No redirect. |
| Not Superadmin | "Halaman ini khusus Superadmin. Akun Anda: Administrator." [Kembali ke Hari ini] |
| First load | Toolbar works; 5 shimmer rows. |
| Reload | 2 px sweep bar; rows at full opacity; "Ubah" off. |
| Empty day | "Belum ada absen pada Selasa, 15 Desember." [Lihat kemarin] |
| No match | "Tidak ada nama "rizki" pada Senin, 14 Desember." [Hapus pencarian] [Cari di 7 hari terakhir] |
| Load failed | `errorText` in `destructive-ink`, [Coba lagi]. Old rows stay, marked "Data jam 17.40", "Ubah" off. |
| Saving | Spinner and "Menyimpan"; fields read-only; focus stays. |
| Save refused | Alert above the footer with plain text per code (043, 085, 404). The edits stay. |

## 6. Keyboard

- `/` search. `[` and `]` change the day (not while typing).
- Enter on "Ubah" opens the sheet; focus goes to the time field. Ctrl+Enter saves. Esc closes.
- After a save, focus returns to the row's "Ubah". Ctrl+Z (outside text fields) undoes.
- Never put "Batalkan" on the focused row button: a second Enter would undo (prior A2).

## 7. Motion

Prototype tokens: `--ease`, `.roll`, `.undo`, `pIn`, `rise`.

| Event | Motion | Time |
|---|---|---|
| Sheet open / close | Slide 24 px and fade; scrim to 10 % | 240 / 160 ms |
| Phone sheet | Slide up | 280 ms |
| Row select | 3 px primary bar, `--cur` tint | 150 ms |
| Diff row | `rise` 6 px | 300 ms |
| Save | Sheet closes; cells roll in; row keeps `--success-soft` while undo is open, then fades; tag cross-fades | 380 ms; 10 s + 1 s; 150 ms |
| Undo window | `.undo` bar enters; ring counts down | 350 ms; 10 s |
| Undo done | Cells roll back down; toast "Dibatalkan, kembali ke 07.50, Hadir" | 380 ms |
| Reload | Sweep bar; rows fade in, 20 ms stagger, max 6 | 120 ms |
| Date change | View transition on the table body | 220 / 420 ms |

Reduced motion: all changes are instant. The undo window stays 10 s, with a seconds number in place of the ring. No shake on errors.

## 8. Accessibility

- Native `<table>`, sr-only `<caption>`, `th scope="col"`, sort buttons with `aria-sort`.
- Locked rows keep a focusable button with `aria-disabled` and a visible reason.
- Button name "Ubah absen Arif Hidayat, 14 Desember" (keeps the tests working).
- One polite `role="status"` line for list counts and save or undo results.
- Tags: `*-ink` on soft tints; icons `aria-hidden`.
- Sheet: Radix focus trap, `aria-labelledby`, focus back to the row. Footer visible at 200 % zoom.
- Targets 32 px desktop, 44 px phone. `document.title` = "Ubah Absen · Phoenix".

## 9. Ranked changes

| # | Change | Files | Effort |
|---|---|---|---|
| 1 | Stale-row guard, sweep bar, skeleton | `UbahAbsen.tsx` | S |
| 2 | Recorded values, diff, no-op guard, no silent status | `UbahAbsen.tsx` | S |
| 3 | Tags via `bucketOf`; "08.40"; "Belum pulang"; `destructive-ink` | `UbahAbsen.tsx`, `riwayat.ts` | S |
| 4 | Lock own and HR-review rows; text per error code | `UbahAbsen.tsx`, `adminAttendance.ts` | S |
| 5 | Role check "failed" state; no-access panel | `SessionProvider.tsx`, `UbahAbsen.tsx` | S |
| 6 | Undo window; confirm step; Ctrl+Z | `UbahAbsen.tsx`, `adminAttendance.ts` | M |
| 7 | Side sheet, `<form>`, day and time, Ketepatan × Tahap, validation, focus | `UbahAbsen.tsx`, `ui/sheet.tsx` | M |
| 8 | Date chips, range, status chips, URL state, keys, pagination | `UbahAbsen.tsx`, `adminAttendance.ts` | M |
| 9 | Edit log: reason, who/when, row note, recent chips | new `lib/adminEditLog.ts` | M |
| 10 | Phone rows and bottom sheet | `UbahAbsen.tsx` | M |
| 11 | Motion per section 7 | `UbahAbsen.tsx`, `index.css` | S |

Items 1 to 5 are bug fixes, about one day in total. Skipped: bulk edit, saved views, cell edit, next-record stepping.

## 10. Questions for the backend

1. Q1: Is `completed` "checked out on time"? The Ketepatan × Tahap mapping depends on it.
2. Q2: Does the PATCH work on a record with no `check_in_record`?
3. Q3: Does `POST /admin/attendances` take a status filter?
4. Q4: Does each row send `employee.id`, NIK or branch? The own-record lock needs one.
5. Q5: Does each row send `updated_at` or `updated_by`?
6. Q6: Does the PATCH start notifications, recaps or payroll work? If yes, use a held save.
