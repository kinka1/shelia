# Ubah Absen redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild Ubah Absen so a Superadmin finds a record fast, sees what Shelia recorded and what changes, and has 10 s to cancel a check-in edit before it is written.

**Architecture:** A pure model (`features/ubah-absen/model.ts`: chips, labels, status to send, limits, diff) feeds a page with URL filters, a table (list rows on a phone) and a side `Sheet` editor. A small hook holds each save for 10 s before `editCheckIn` runs. `listAttendance` gains a date range and two row fields.

**Tech Stack:** React 19, TS 5.8, Tailwind 3.4, shadcn/ui (`components/ui/sheet.tsx`), sonner, react-router-dom 7 (`useSearchParams`), Vitest + Testing Library.

**Spec:** `docs/2026-12-14-ubah-absen-design.md` (with its Builder's calls).

## Global Constraints
- No new dependencies. Indonesian copy, no dashes in copy, times `HH.MM` with `tabular-nums`; a missing time reads "Belum masuk" / "Belum pulang".
- The PATCH body stays `{ check_in_time: 'YYYY-MM-DD HH:MM', status }`; every time is WIB.
- Keep: the stale guard (rows of an old filter cannot be edited), the paging notice "Menampilkan X dari Y", the access retry, the unknown-status rule (no silent status).
- Held save: 10 s, "Batalkan" cancels, nothing written before the 10 s end.
- Run from `web-app/`: `npx vitest run`, `npx tsc -b`, `npm run build`.

## Review Focus
1. Two held saves at once (two rows edited within 10 s) — each sends its own PATCH; cancelling one keeps the other. (Task 2 test.)
2. Editing a row that already has a held save — "Ubah" on that row is disabled until the save is sent or cancelled. (Task 4 test.)
3. A save refused after the hold (422/403/409) — the row shows the server reason and "Ubah lagi"; the list is not reloaded over it. (Task 4 test.)
4. A filter change during a held save — the save still sends for the record it was made on (it holds the id, not the row index). (Task 2 test: send uses the captured id.)
5. Check-in day H-1 / H+1 across a month end (2026-12-31 → 2027-01-01). (Task 1 test.)

---

### Task 1: Model and list fields

**Files:**
- Modify: `web-app/src/lib/adminAttendance.ts`
- Create: `web-app/src/features/ubah-absen/model.ts`
- Test: `web-app/src/lib/adminAttendance.test.ts`, `web-app/src/features/ubah-absen/model.test.ts`

**Interfaces:**
- Produces:
  - `AdminRow` gains `nik: string` (from `employee.nik`, '' when missing) and `hrOpen: boolean` (`!!needs_hr_review && !['approved','rejected'].includes(hr_review_status)`).
  - `listAttendance(from: string, to: string, search: string)` (was `(date, search)`): sends `start_date: from, end_date: to`.
  - `type Chip = 'semua' | 'hadir' | 'terlambat' | 'review' | 'tidak_hadir' | 'cuti'`; `CHIPS: [Chip, string][]` = Semua, Hadir, Terlambat, Tidak hadir, Cuti dan izin, Direview HR.
  - `chipOf(r: AdminRow): Exclude<Chip,'semua'>` — priority: review (`hrOpen`), tidak_hadir, cuti (bucket cuti/izin/dinas), terlambat, hadir, via `bucketOf(r.status)`.
  - `TAG: Record<Exclude<Chip,'semua'>, { label: string; tone: 'success'|'warning'|'review'|'danger'|'neutral' }>`; the cuti chip's row label is the real bucket (Cuti / Izin / Dinas) via `tagOf(r)`: `{ label, tone }`.
  - `clock(s: string | null): string` → `'08.40'` or `''`.
  - `sendStatus(recorded: string, late: boolean): CheckInStatus | null` — completed family (`completed`/`completedlate`) → that family; known `checked_in`/`late` → that family; unknown → `null` only when `late` is undefined (caller enforces a choice).
  - `isLate(recorded: string): boolean | null` — `late`/`completedlate` true; `checked_in`/`completed` false; else null.
  - `dayChoices(workDate: string): string[]` → `[H-1, H, H+1]` as `YYYY-MM-DD`.
  - `limitError(at: string, row: AdminRow, now: Date): string` — `''` when fine; else, in order: "Jam masuk belum boleh di masa depan." / "Jam masuk harus sebelum jam pulang {HH.MM}." / "Jam masuk paling jauh sehari dari tanggal kerja." (`at` = 'YYYY-MM-DD HH:MM' WIB).
  - `changes(row: AdminRow, at: string, late: boolean | null): { field: string; from: string; to: string }[]` — fields "Jam masuk" (`'Belum masuk'` when none, else `'Sen 14 Des 08.05'` style when the day differs from the work date, else `'08.05'`) and "Status" (Tepat waktu / Terlambat / the raw code when unknown).

- [ ] **Step 1: Write the failing tests** (`model.test.ts`)

```ts
it('puts each row in one chip by priority', () => {
  expect(chipOf(row({ status: 'late', hrOpen: true }))).toBe('review')
  expect(chipOf(row({ status: 'absent' }))).toBe('tidak_hadir')
  expect(chipOf(row({ status: 'sick' }))).toBe('cuti')
  expect(chipOf(row({ status: 'completedlate' }))).toBe('terlambat')
  expect(chipOf(row({ status: 'pending_review' }))).toBe('hadir') // status alone does not lock
})
it('keeps the record family when sending', () => {
  expect(sendStatus('completed', true)).toBe('completedlate')
  expect(sendStatus('late', false)).toBe('checked_in')
  expect(sendStatus('pending_review', true)).toBe('late')
})
it('offers H-1, H, H+1 across a month end', () => expect(dayChoices('2026-12-31')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']))
it('words the limits', () => {
  const now = new Date('2026-12-14T03:00:00Z') // 10.00 WIB
  expect(limitError('2026-12-14 10.30'.replace('.', ':'), row({ date: '2026-12-14' }), now)).toBe('Jam masuk belum boleh di masa depan.')
  expect(limitError('2026-12-13 17:10', row({ date: '2026-12-13', checkOut: '2026-12-13 17:08' }), now)).toBe('Jam masuk harus sebelum jam pulang 17.08.')
  expect(limitError('2026-12-11 08:00', row({ date: '2026-12-13' }), now)).toBe('Jam masuk paling jauh sehari dari tanggal kerja.')
  expect(limitError('2026-12-13 07:55', row({ date: '2026-12-13', checkOut: '2026-12-13 17:08' }), now)).toBe('')
})
it('lists only what changed', () => {
  const r = row({ date: '2026-12-13', checkIn: '2026-12-13 08:05', status: 'late' })
  expect(changes(r, '2026-12-13 08:05', true)).toEqual([])
  expect(changes(r, '2026-12-13 07:55', false)).toEqual([
    { field: 'Jam masuk', from: '08.05', to: '07.55' }, { field: 'Status', from: 'Terlambat', to: 'Tepat waktu' }])
})
```
And in `adminAttendance.test.ts`: `listAttendance('2026-12-08','2026-12-14','')` posts `start_date: '2026-12-08', end_date: '2026-12-14'`; a row with `employee: { nik: '123' }, needs_hr_review: 1, hr_review_status: 'pending'` maps to `nik: '123', hrOpen: true`; `hr_review_status: 'approved'` → `hrOpen: false`.

- [ ] **Step 2: Run** `npx vitest run src/features/ubah-absen src/lib/adminAttendance.test.ts` — Expected: FAIL (module missing, fields missing).
- [ ] **Step 3: Implement** the Interfaces above. Update the page's one `listAttendance(d, search)` call to `(d, d, search)` so the build stays green.
- [ ] **Step 4: Run** the same command — Expected: PASS; `npx tsc -b` clean.
- [ ] **Step 5: Commit** `feat(ubah-absen): model, row fields and date range`

### Task 2: Held save

**Files:**
- Create: `web-app/src/features/ubah-absen/useHeldSave.ts`
- Test: `web-app/src/features/ubah-absen/useHeldSave.test.tsx`

**Interfaces:**
- Produces: `useHeldSave(send: (job: Job) => Promise<void>, onResult: (job: Job, error: unknown | null) => void): { held: Set<string>; hold(job: Job): void; cancel(id: string): void }` with `type Job = { id: string; name: string; at: string; status: CheckInStatus }`.
  - `hold` starts a 10 000 ms timer per `id` and shows `toast('Menyimpan absen {name} dalam 10 dtk', { duration: 10_000, action: { label: 'Batalkan', onClick: () => cancel(id) } })`.
  - On the timer: `send(job)`, then `onResult(job, null)` or `onResult(job, err)`.
  - On unmount: every held job is sent at once (results still go to `onResult`; the toast is global).
  - While `held.size > 0`: a `beforeunload` listener calls `e.preventDefault()`.

- [ ] **Step 1: Write the failing tests** (real clock with `vi.useFakeTimers()` on `setTimeout` only):
  - `sends after 10 s, not before` — `send` not called at 9 999 ms, called once with the job at 10 000 ms; `held` empty after.
  - `Batalkan cancels: nothing is sent` — `cancel('u1')` at 5 s → `send` never called.
  - `two saves are independent` — hold u1 and u2, cancel u1 → only u2 sent.
  - `leaving the page sends at once` — unmount at 2 s → `send` called with the job.
  - `a refusal reaches onResult` — `send` rejects → `onResult(job, err)`.
  - `asks before closing the tab while a save is held` — a `beforeunload` Event dispatched on window has `defaultPrevented === true` while held, `false` after cancel.
- [ ] **Step 2: Run** `npx vitest run src/features/ubah-absen/useHeldSave.test.tsx` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `useHeldSave` (timers in a `useRef(Map)`; `held` as state).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(ubah-absen): held save with Batalkan`

### Task 3: Edit sheet

**Files:**
- Create: `web-app/src/features/ubah-absen/EditSheet.tsx`
- Test: `web-app/src/features/ubah-absen/EditSheet.test.tsx`

**Interfaces:**
- Consumes: Task 1 model functions.
- Produces: `EditSheet({ row, now, onClose, onSave }: { row: AdminRow; now: Date; onClose: () => void; onSave: (at: string, status: CheckInStatus) => void })`.
  - `Sheet` (side `right`; `bottom` below 768 px via `useMedia('(max-width: 767px)')`), title "Ubah absen · {name}", description = long Indonesian date of `row.date` (existing date formatter from `lib/dailyLog` or `Intl` `id-ID`).
  - "Tercatat di Shelia": Masuk, Pulang, Status (tag label).
  - Jam masuk: `role="radiogroup"` aria-label "Hari" with three day buttons (`aria-checked`), label `Sen 13 Des` style; `Input type="time"` labelled "Jam masuk" (prefill recorded time, else 08:00 on the work date).
  - Limit text under the field (`limitError`), `role="status"`.
  - Ketepatan: `role="radiogroup"` "Ketepatan", "Tepat waktu" / "Terlambat"; starts from `isLate(row.status)` (null → nothing chosen, with "Status sekarang: {code}. Pilih ketepatan untuk disimpan.").
  - Jam pulang: recorded value or "Belum pulang", with "Jam pulang belum bisa diubah dari Phoenix."
  - "Perubahan ({n})" list `from → to`, or "Belum ada perubahan."
  - `<form>`; "Simpan" (submit) disabled when no change, a limit error, or no Ketepatan. Submit → `onSave(at, sendStatus(row.status, late))`. Esc/Tutup → `onClose`.

- [ ] **Step 1: Write the failing tests:**
  - `shows the record and no change at first` — "Tercatat di Shelia" region has "08.05" and "17.08"; "Belum ada perubahan."; Simpan disabled.
  - `a time change lists the diff and saves with the family kept` — set time 07:55 → "Jam masuk" "08.05 → 07.55" shown; Enter in the time field submits; `onSave('2026-12-13 07:55', 'completedlate')` for a `completedlate` row.
  - `blocks a time after the check-out` — 17:10 → "Jam masuk harus sebelum jam pulang 17.08."; Simpan disabled.
  - `an unknown status needs a choice` — row status `pending_review`, change the time → Simpan disabled until "Terlambat" is clicked → `onSave(…, 'late')`.
  - `the check-out is locked` — text "Jam pulang belum bisa diubah dari Phoenix." and no input labelled "Jam pulang".
- [ ] **Step 2: Run** `npx vitest run src/features/ubah-absen/EditSheet.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** `EditSheet`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(ubah-absen): edit sheet with record, limits and diff`

### Task 4: The page

**Files:**
- Modify: `web-app/src/pages/UbahAbsen.tsx` (rewrite)
- Test: `web-app/src/pages/UbahAbsen.test.tsx` (update to the new layout; keep the access and stale tests)

**Interfaces:**
- Consumes: Tasks 1–3; `useSession().employee?.nik`; `useSearchParams`.
- Behavior:
  - Header "Ubah Absen", "Khusus Superadmin. Perubahan langsung tercatat di Shelia.", "Diperbarui HH.MM" (time of the last list answer).
  - URL: `tanggal=YYYY-MM-DD` (default today WIB), `rentang=7` (last 7 days to `tanggal`), `q`, `status=<Chip>`; written with `replace: true`.
  - Date chips "Hari ini", "Kemarin", "7 hari" (`aria-pressed`) plus `Input type="date"` labelled "Tanggal". Search `Input type="search"` labelled "Cari nama", 300 ms debounce, `/` focuses it.
  - Status chips: `CHIPS` with counts from the loaded rows (`aria-pressed`, e.g. "Terlambat 1").
  - "Terakhir diubah": up to 3 names from `localStorage['ubahAbsen.recent']` (newest first); a click sets `q`.
  - Table (≥768 px): Nama, Tanggal (only with `rentang=7`), Masuk, Pulang, Status (tag), Catatan, action. Phone: one `li` per row (name, Masuk–Pulang, tag) with the same "Ubah" button.
  - Catatan: "Diubah HH.MM oleh Anda" (from `localStorage['ubahAbsen.edited']` = `{[id]: 'HH.MM'}` for today), "Menyimpan…" while held, or the refusal text.
  - "Ubah" (`aria-label="Ubah absen {name}"`) disabled when: stale, held, `hrOpen` ("Direview HR"), own NIK ("Absen Anda"); a locked row shows its reason in Catatan.
  - Save: `onSave` → `hold({ id, name, at, status })` and close the sheet. `onResult` ok → update that row in place (checkIn, status), mark edited, add to recent, `toast.success('Absen {name} diubah')`. Error → row Catatan shows `errorText(e)` and an "Ubah lagi" button; 043 → "Absen Anda tidak bisa diubah di sini."
  - Empty: "Tidak ada absen di tanggal ini." vs filter with no match "Tidak ada yang cocok." + "Hapus filter".

- [ ] **Step 1: Write the failing tests** (update the file; reuse its `stub`/`ui` helpers; add `nik` and HR fields to fixtures):
  - `lists with labels and times` — "Budi" row shows "08.40" and "Terlambat"; "Sari" shows "Belum masuk" and "Tidak hadir".
  - `status chips count and filter, and the URL keeps them` — "Terlambat 1" click → only Budi; the router location search contains `status=terlambat`.
  - `Kemarin loads yesterday` — the last list call has `start_date: '2026-11-17', end_date: '2026-11-17'`; "7 hari" → `start_date: '2026-11-12', end_date: '2026-11-18'` and a "Tanggal" column header.
  - `locks HR review and own rows` — a row with `needs_hr_review: true, hr_review_status: 'pending'` → its Ubah disabled and "Direview HR" shown; a row with the session NIK → disabled, "Absen Anda".
  - `a save waits 10 s, Batalkan sends nothing` — edit Budi to 07:55, Simpan → no PATCH; click "Batalkan" → after 10 s still no PATCH.
  - `a save sends after 10 s and updates the row in place` — PATCH body `{ check_in_time: '2026-11-18 07:55', status: 'checked_in' }`… (Budi `late`, Ketepatan Tepat waktu); row shows "07.55" and "Diubah"; "Terakhir diubah" shows "Budi".
  - `a held row cannot be opened again` — after Simpan, "Ubah absen Budi" is disabled.
  - `a refusal shows on the row with Ubah lagi` — PATCH 422 → row shows the server message and an "Ubah lagi" button; no second list reload.
  - Keep: stale rows not editable; paging notice; access retry; non-Superadmin sent home; `/me/access` Superadmin.
- [ ] **Step 2: Run** `npx vitest run src/pages/UbahAbsen.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** the page.
- [ ] **Step 4: Run** the page tests, then `npx vitest run`, `npx tsc -b`, `npm run build` — Expected: all pass, build exit 0.
- [ ] **Step 5: Commit** `feat(ubah-absen): find, read and edit page`

### Task 5: Screenshots and checks

**Files:** `.playwright-mcp/uashots.js` (gitignored, from `dsshots.js`; mock `/api/admin/attendances` and `/api/me/access`).

- [ ] **Step 1:** Shots at 1440 and 390 px, light and dark: the list, the open sheet with a change, a locked row. Check `document.documentElement.scrollWidth` equals the viewport width.
- [ ] **Step 2:** Fix what the shots show (each fix: run the suite after). Expected: no horizontal overflow; tags and times readable in both themes.
- [ ] **Step 3: Commit** fixes, if any: `fix(ubah-absen): <what>`.
