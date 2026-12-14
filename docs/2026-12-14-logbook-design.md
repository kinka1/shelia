# Logbook in Phoenix — design

## Intent
Each intern must fill three things every workday: Shelia attendance, the MagangHub daily log, and now an
internal company logbook (https://logbook-maganghubshelter.vercel.app). The logbook is a cheap copy of
MagangHub. Three daily duties on three sites make it likely that the intern forgets one. Phoenix exists
to put every daily duty in one place. This change adds the logbook to Phoenix, so the logbook costs no
extra typing and no extra visit.

Success: on a normal workday the intern sends the MagangHub log from Phoenix as today, and the same
click also adds today's logbook row. The status card and the reminders show when the logbook is still
open.

UX research for the wider Phoenix redesign is in `docs/2026-12-14-ux-research/` (`00-summary.md`).
This change does **not** do that redesign. The redesign is the next project, and it reuses this code.

## Decisions by the owner
- The logbook row is a **copy of the MagangHub Aktivitas**, one row per workday.
- **Logbook first, in today's layout.** The "Hari ini" redesign comes after, as a separate project.
- Reminders: **merge the logbook into the existing `log` flag**. No new flag, no new extension version.
- **Only some interns use the logbook.** A logbook that is not connected means "not needed".
- No online Claude artifacts. Docs stay in this repo.

## Goals
1. Connect the logbook once (email + PIN). Phoenix keeps it in this browser.
2. One send in the MagangHub card sends both: the logbook row and the MagangHub log.
3. Each destination shows its own result. Phoenix retries only the destination that failed.
4. Phoenix never adds a second logbook row for the same day.
5. If today's MagangHub log is already sent (before this change, or from another device) and the
   logbook row is not, Phoenix offers "Kirim ke Logbook" alone, with the Aktivitas text that MagangHub has.
6. When the logbook is connected, the status card shows a third item, "Logbook".
7. The Telegram reminder and the extension reminder count "log" as done only when both logs are sent.

## Non-goals
- The "Hari ini" redesign, background drafts, the held send with undo, and the camera changes from the research.
- Logbook Kanban, weekly plans, mentor review, HR features, Ganti PIN, Lupa PIN.
- Edits or deletes of past logbook rows. Backfill of missed days.
- Logbook history in Riwayat.
- A new extension version. Holiday logic (the MagangHub card has none today either).

## Anti-goals
- The PIN must never appear in Log API, in the console, or on the VPS.
- A logbook problem must never block or delay the MagangHub send. The MagangHub log is the official one.
- No duplicate logbook rows, and no duplicate MagangHub logs (the existing read-back before send stays).
- No more clicks than today for a person who never connects the logbook.

## Facts about the logbook (read from its site on 2026-12-14)
- Backend: one Google Apps Script web app,
  `https://script.google.com/macros/s/AKfycbxhonQWiEiUkyLvGAHqhAl1-k5qVUWbfIDZmoLYfFep5ux9cYPBwGFe9d8xYJ8NoSH8TQ/exec`.
- Every call is `POST`, `Content-Type: text/plain;charset=utf-8`, body = JSON
  `{ action, email, pin, data? }`. Google answers with a 302 to `https://script.googleusercontent.com/macros/echo?...`.
  `fetch` follows it. The answer has `Access-Control-Allow-Origin: *`, so a browser call from Phoenix works.
- There is no token. Each call sends the email and the 6-digit PIN. The site itself keeps them in
  `sessionStorage` (`maganghub_user`, `maganghub_pin`), which the browser deletes when the tab closes.
- Answers are `{ status: "success", ... }` or `{ status: "error", message }`. A non-JSON answer means a
  Google deployment problem.
- `login` → `{ status, user: { userId, nama, email, role, divisi, mentorId } }`.
- `getData` → `{ status, data: { mentorName, currentWeek, today, kanbanItems, weeklyPlans, dailyActivities } }`.
  A `dailyActivities` row has (among others) `No`, `Date` ("Jumat, 11 Desember 2026"), `Start`, `End`,
  `Duration`, `Activities`, `Activities Status`, `Target Status`, `Achieved Target Evidence`,
  `Status Review` ("Menunggu" until the mentor reviews). It has no time of creation.
  A real row from the owner's account (2026-12-14), trimmed:
  ```
  { "_rowIndex": 157, "No": "157", "Date": "Jumat, 11 Desember 2026", "Start": "8:00", "End": "17:00",
    "Duration": "540", "Activities": "Merombak halaman business trip …", "Activities Status": "Done",
    "Target Desc": "", "Target Status": "Achieved", "Note": "",
    "Achieved Target Evidence": "https://gitlab.com/…/projectshelia-mobile", "User_ID": "MH16",
    "Mentor_ID": "MNT10", "Status Review": "Menunggu", "Status": "Menunggu" }
  ```
  `Date` is plain text, not an ISO date. The owner's rows have no `Tanggal` field. Match on `Date`;
  `Tanggal` is only a fallback.
- The site's own form requires only Date and Activities. It sends `evidence: ""` when the field is empty,
  so an empty Evidence is accepted.
- `saveDailyActivity`, `data` as the site sends it for a new row:
  ```
  { date: "Senin, 14 Desember 2026",  // see the date format below
    start: "08:00", end: "17:00", duration: 540,
    activities, activitiesStatus: "Done", targetDesc: "", targetStatus: "Achieved",
    note: "", evidence,
    userId, namaPeserta, mentorId,     // from the login answer
    tanggal: "2026-12-14", deskripsi: activities, kategori: "Mengerjakan Tugas",
    outputLink: evidence, kendala: note }
  ```
  `no` and `logId` are absent for a new row (they update an existing row).
- Date format: `<weekday>, <day without zero> <month> <year>` with Indonesian names
  (Minggu…Sabtu, Januari…Desember), from the local calendar date.
- The site locks weekends and its own holiday list in its form. We do not know if the server checks them.
- The owner's past rows: one per day, 08:00–17:00, 540, Done, Achieved, evidence = the GitLab repo link,
  Note empty, Target Desc empty.

## Approaches
### Order of work
1. **Logbook first, in today's layout (chosen).** Small. The daily risk ends soon. The redesign reuses
   the logbook client and the reminder change; only the card layout is redone.
2. "Hari ini" redesign first, logbook built in. Rejected by the owner: the logbook stays manual for longer.

### How Phoenix talks to the logbook
1. **Direct call from the browser, credentials in `localStorage` (chosen, only sensible way).**
   Same storage as the Shelia and MagangHub tokens, behind Cloudflare Access and the strict CSP.
2. nginx proxy — rejected: the PIN would pass through the VPS, and the 302 goes to a second Google
   domain, so the CSP needs it anyway.
3. Through the extension, from a logbook tab — rejected: the site deletes the PIN when its tab closes,
   so the intern would log in there every day.

### How reminders count the logbook
1. **Merge into the existing `log` flag (chosen).** `log` = MagangHub sent and (logbook not connected or
   logbook sent). Telegram copy changes from "MagangHub" to "Log". No extension release.
   Trade-off: the channel does not say which of the two logs is open.
2. A separate `logbook` flag everywhere — rejected: a reminder-service schema change, a third Telegram
   column, and a new unpacked extension that every user must reload by hand.

## Design

### 1. Logbook client — new `web-app/src/lib/logbook.ts` (+ `logbook.test.ts`)
- `LB_URL` constant (the `/exec` URL above).
- Stored credentials: `localStorage["logbook.auth"] = { email, pin, user: { userId, nama, mentorId } }`.
  `getLbAuth()`, `setLbAuth()`, `clearLbAuth()`, with the same try/catch style as `lib/maganghub.ts`.
- `call(action, auth, data?)`: `loggedFetch(LB_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, email, pin, data }), action: <Indonesian label> })`.
  Returns the parsed answer, or `{ status: 'error', message }` for a network error or a non-JSON answer.
  It never throws.
- `lbLogin(email, pin)` → the `user` on success, or the error message.
- `lbDate(iso)` → "Senin, 14 Desember 2026". Builds the date from the `YYYY-MM-DD` parts, not from `Date` parsing.
- `lbToday(auth, date)` → `{ sent: true } | { sent: false } | { error }`: `getData`, then looks for a
  `dailyActivities` row whose `Date` equals `lbDate(date)` (trimmed), or whose `Tanggal` starts with `date`.
- `lbRow(auth, date, activities, evidence)` → the `saveDailyActivity` `data` above. Pure function, tested.
- `lbSend(auth, date, activities, evidence)` → `{ ok: true } | { error }`. Calls `lbToday` first. If a row
  for the date exists, returns `ok` without saving (no duplicate).
- `logDone({ mhSent, lbConnected, lbSent })` → `mhSent && (!lbConnected || lbSent)`. The single rule for the
  merged reminder flag, used by both reminder paths. Tested.

### 2. Log API — `lib/redact.ts`, `lib/apiLog.ts`, `pages/LogApi.tsx`
- Add `pin` to the secret keys in `redact.ts` (match the whole key `pin`, not words that contain "pin").
  Test: `{ action: 'login', email: 'a@b.c', pin: '123456' }` → the pin is `[disembunyikan]`.
- `Source` gets `'logbook'`. `loggedFetch` sets it when the URL host is `script.google.com`.
- Titles: `login` → "Masuk Logbook", `getData` → "Cek logbook hari ini", `saveDailyActivity` → "Kirim logbook".
  All logbook calls share one path, so the title comes from the `action` label passed by the client, not
  from the `TITLES` map. (Builder: choose the smallest change that gives these titles.)
- LogApi "Sumber" filter gets a "Logbook" option.

### 3. MagangHub card — `features/maganghub/MagangHubCard.tsx` (+ a small logbook component if it keeps the card readable)
- **Logbook row inside the card**, above the footer buttons, with `id="form-logbook"`:
  - Not connected: "Logbook belum terhubung" + button "Hubungkan".
  - Connected, not sent: "Juga dikirim ke Logbook · <nama>" + small "Keluar".
  - Sent: "Logbook terisi" with a check icon.
  - Check failed: "Belum bisa memastikan logbook hari ini" + "Cek lagi".
- **Hubungkan** opens a dialog: email, PIN (password field with a show toggle, `inputMode="numeric"`,
  `autoComplete="off"`), button "Masuk". It calls `lbLogin`. On success it saves the credentials and checks
  today. On failure it shows the logbook's message in the dialog.
- **Keluar** (logbook) removes `logbook.auth` only. A toast confirms. The MagangHub "Keluar" stays as it is.
- On mount, and after Hubungkan, the card calls `lbToday` for today.
- **The send** (`sendViaExtension`):
  1. The existing MagangHub read-back runs first, as today.
  2. Then the MagangHub send and, if the logbook is connected and not sent, `lbSend` run **in parallel**.
     `activities` = the Aktivitas text exactly as sent to MagangHub. `evidence` = the first repo URL in
     `localStorage["generate.settings"]` (read with `repoLinks`, so it works even when the DeepSeek key is
     missing and `getGenSettings()` returns `null`), or `""`.
  3. The dialog shows one line per destination: MagangHub and Logbook, each "Mengirim…", "Terkirim" or
     "Gagal: <message>".
  4. Both succeed: the dialog closes, one toast "Log terkirim ke MagangHub dan Logbook".
     MagangHub succeeds and the logbook fails: the dialog stays open. MagangHub shows "Terkirim", the
     logbook shows the error and a button "Coba lagi (Logbook)". The draft is removed as today.
     MagangHub fails: the existing error text shows. The logbook result shows next to it.
  5. Button label: "Kirim ke MagangHub dan Logbook" when the logbook is connected and not sent;
     else "Kirim ke MagangHub" as today. The dialog lists "Logbook: Aktivitas, 08:00–17:00" when it will send.
- **MagangHub already sent, logbook not sent** (the `sentAt` view): under "Terkirim <jam>" show
  "Logbook belum diisi" + "Kirim ke Logbook". It sends the Aktivitas of today's MagangHub row.
  `fetchMyToday` (`lib/dailyLog.ts`) also returns that row's `activity_log` for this. No dialog: the
  logbook row is editable on its own site. The result shows in place.
- The card reports `lbConnected` and `lbSent` up to the page, like `onSentAt` and `onConnected` today.

### 4. Status card — `pages/Absen.tsx`
- New `lbItem(sent, error)` next to `mhItem`, used **only when the logbook is connected**:
  - sent → done "Terisi";
  - not sent → todo "Belum diisi", action "Isi log", target `form-maganghub`;
  - check failed → todo "Status belum dimuat".
- Not connected → no Logbook item at all. The card is exactly as today ("n dari 2"). The way in is the
  "Logbook belum terhubung · Hubungkan" line in the MagangHub card. (Builder's call, approved with this doc:
  an always-visible "Hubungkan" item would become the filled primary button every day for people who do
  not use the logbook, because `next` is the first item with an action.)
- Connected → three items, "n dari 3 selesai", grid `sm:grid-cols-3`, three skeleton blocks.

### 5. Reminders
- **Web** (`Absen.tsx`, `features/remind/useRemindReport.ts`): both the extension status
  (`remindStatus(...).log`) and the Telegram report (`remindToday(date, { log: true })`) use
  `logDone(...)` instead of `!!sentAt`. Only `true` is reported, as today.
- **Telegram copy** (`reminder/render.ts` + `render.test.ts`):
  - pulang table column header "MagangHub" → "Log" (keep the cell centred under the shorter header);
  - "Belum: X (MagangHub)" → "Belum: X (Log)";
  - nudge "Masih belum kirim log MagangHub: …" → "Masih belum kirim log: …".
  - `renderFinal` texts stay ("Tidak kirim log", "Semua sudah kirim log ✅").
  - No change to the store, the server, or the schedule.
- **Extension**: no change. Its text "kirim log MagangHub" stays until the redesign.

### 6. nginx — `nginx.conf`
- Add `https://script.google.com https://script.googleusercontent.com` to the app CSP `connect-src`.
  Nothing else changes. `deploy.sh` already validates nginx.conf with `nginx -t` before it swaps it in.

## Known limits (mark in code with `ponytail:` where they live)
- If MagangHub fails after the logbook row is saved, and the intern edits Aktivitas before the retry, the
  logbook keeps the first text. The intern can edit it on the logbook site.
- Duplicate protection reads today's rows right before each save. Two sends at the same second from two
  devices can still add two rows.
- The logbook login lives in one browser. A MagangHub send from a browser without it (a phone, a second
  laptop) reports `log: true`, so Telegram and the extension show the log as done while the logbook row
  may still be empty. The reminder service keeps the highest value, so a later report cannot undo it.
  The status card in the connected browser still shows "Belum diisi". Accepted by the owner, because only
  some interns use the logbook. Upgrade path: a per-person "uses logbook" flag in the reminder service.
- `localStorage` holds the PIN in plain text, like the other tokens. Anyone with this browser profile can read it.
- Start/End are fixed at 08:00–17:00, as in the owner's past rows.

## Tests (smallest set that fails when the logic breaks)
- `lib/logbook.test.ts`: `lbDate` (a single-digit day, December, a Sunday); `lbRow` field values;
  `lbToday` finds the row by `Date` and by `Tanggal`, and returns `error` on a non-JSON or `status:error`
  answer; `lbSend` does not save when a row exists; `logDone` truth table.
- `lib/redact.test.ts`: the pin is hidden; a key such as `shipping` is not.
- `features/maganghub/MagangHubCard.test.tsx`: the label with a connected logbook; the partial failure
  (MagangHub ok, logbook error) shows "Coba lagi (Logbook)"; no logbook call when today's row exists.
- `pages/Absen.test.tsx`: `lbItem` states; no Logbook item and "n dari 2" when not connected; "n dari 3" when connected.
- `reminder/render.test.ts`: the new copy.
- All existing suites stay green: `cd web-app && npx vitest run`, and the reminder tests.

## Verification
- Local: `npx vitest run`, `npm run build`, the reminder tests.
- Local dev, read-only, with the owner's logbook account (the owner gave it for this work): connect the
  logbook and see "Belum diisi" or "Terisi" for today (`login` and `getData` only). Check that 11 Dec 2026
  reads as sent and 14 Dec 2026 as not sent (on the day of the check). The MagangHub send cannot run on localhost (the extension accepts only the Phoenix origin).
- Log API: the logbook calls show with the pin hidden.
- After deploy, on a workday with the owner present: one real send from Phoenix. Then check the logbook
  site shows today's row with the same Aktivitas, and that a second click does not add a second row.
  No test rows are written to the company logbook without the owner's OK.

## Left to the builder
- File split inside `features/maganghub/` (one card file or a small `LogbookRow` component).
- Exact Indonesian copy where this doc gives none, following the existing card copy (no dashes).
- How the action label reaches the Log API title.
