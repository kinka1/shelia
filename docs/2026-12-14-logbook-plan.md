# Logbook in Phoenix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One click in the MagangHub card also adds today's row to the company logbook, and the status card and reminders count it.

**Architecture:** A small browser client (`lib/logbook.ts`) calls the logbook's Google Apps Script directly, with email + PIN kept in `localStorage`. A hook (`useLogbook`) and a row component (`LogbookRow`) live inside the MagangHub card; the card sends both logs in parallel and reports the logbook state up to the Absen page, which folds it into the existing `log` reminder flag.

**Tech Stack:** React 19, TypeScript 5.8, Vite 7, Tailwind 3, shadcn/ui, sonner, Vitest + Testing Library (jsdom); reminder service on Node 24 `node:test`.

**Spec:** `docs/2026-12-14-logbook-design.md`

## Global Constraints

- No new dependencies.
- The PIN must never appear in Log API, the console, or on the VPS. Task 1 (redaction) lands before any code sends a PIN.
- A logbook problem never blocks the MagangHub send. Every logbook call ends within 20 s.
- Logbook URL: `https://script.google.com/macros/s/AKfycbxhonQWiEiUkyLvGAHqhAl1-k5qVUWbfIDZmoLYfFep5ux9cYPBwGFe9d8xYJ8NoSH8TQ/exec`.
- Storage key: `localStorage["logbook.auth"] = { email, pin, user: { userId, nama, mentorId } }`.
- Row values: start `"08:00"`, end `"17:00"`, duration `540`, activitiesStatus `"Done"`, targetStatus `"Achieved"`, targetDesc `""`, note `""`, kendala `""`, kategori `"Mengerjakan Tugas"`.
- UI copy is Indonesian with no dashes (write "08:00 sampai 17:00", not "08:00–17:00").
- Mark the spec's known limits with `ponytail:` comments where the code lives.
- Web tests: `cd web-app && npx vitest run <file>`. Reminder tests: `node --test "reminder/**/*.test.ts"` from the repo root.
- Commits: `feat(logbook): …` style, one per task. Do not push or deploy without the owner's OK.
- No test writes to the real company logbook. Only Task 7 calls the real API, read-only, and only after the owner's OK.

## Review Focus

1. A PIN with a leading zero ("012345") stays a string, byte for byte → Task 2 test `keeps the pin as typed`.
2. The PIN was changed on the logbook site: the check fails with the site's message, and Keluar stays reachable so the intern can connect again → Task 3 test `a changed PIN shows the message and Keluar`.
3. A hand-edited row date with a zero-padded day or extra spaces ("Jumat,  04 Desember 2026") still counts as that day, so no duplicate row is added → Task 2 test `matches loose date text`.
4. A login answer without `mentorId` or `nama` still connects and sends (`""`), no crash → Task 2 test `login without mentorId`.
5. Aktivitas with leading or trailing spaces and newlines, and an email typed with spaces, go out trimmed → Task 2 tests `lbRow trims` and `login trims the email`.

---

### Task 1: Log API hides the PIN and knows the logbook

**Files:**
- Modify: `web-app/src/lib/redact.ts:3`, `web-app/src/lib/redact.test.ts`
- Modify: `web-app/src/lib/apiLog.ts` (`Source`, `loggedFetch` entry, `explain`), `web-app/src/lib/apiLog.test.ts`
- Modify: `web-app/src/pages/LogApi.tsx:27,53`

**Interfaces:**
- Produces: `Source = 'shelia' | 'maganghub' | 'logbook'`. A `loggedFetch` call to a `https://script.google.com/` URL logs `source: 'logbook'` and `title: <the action label>`.

- [ ] **Step 1: Write the failing tests**

```ts
// redact.test.ts
it('hides a pin, keeps words that only contain "pin"', () => {
  expect(redactJson({ action: 'login', email: 'a@b.c', pin: '123456' })).toEqual({ action: 'login', email: 'a@b.c', pin: HIDDEN })
  expect(redactJson({ shipping: 'x', pinned: 'y', PIN: 'z' })).toEqual({ shipping: 'x', pinned: 'y', PIN: HIDDEN })
})
// apiLog.test.ts
it('logs logbook calls with the action as title and the pin hidden', async () => {
  stub(async () => json({ status: 'success' }))
  await loggedFetch('https://script.google.com/macros/s/X/exec', { action: 'Cek logbook hari ini', method: 'POST', body: JSON.stringify({ action: 'getData', email: 'a@b.c', pin: '123456' }) })
  expect(log()[0]).toMatchObject({ source: 'logbook', title: 'Cek logbook hari ini', reqBody: { action: 'getData', email: 'a@b.c', pin: HIDDEN } })
})
it('explains a 200 answer with status error as a failure', () => {
  expect(explain({ ...entry, status: 200, resBody: { status: 'error', message: 'PIN salah' } })).toEqual({ bad: true, title: 'Gagal', text: 'PIN salah' })
})
```
(`entry` = any valid `LogEntry`; reuse the fixture the existing `explain` tests build.)

- [ ] **Step 2: Run them and see them fail**

Run: `cd web-app && npx vitest run src/lib/redact.test.ts src/lib/apiLog.test.ts`
Expected: the 3 new tests FAIL; the old ones pass.

- [ ] **Step 3: Implement**
- `redact.ts`: `SECRET = /token|password|secret|api[_-]?key|^pin$/i`.
- `apiLog.ts`: `source` = `'logbook'` when the original `url` starts with `https://script.google.com/`; `title` = `action` for logbook entries, `titleFor(...)` otherwise. In `explain`, a body with `status === 'error'` returns `{ bad: true, title: 'Gagal', text: message || 'Permintaan ditolak.' }` before the HTTP-status rules.
- `LogApi.tsx`: the source state type gets `'logbook'`; the "Sumber" options get `['logbook', 'Logbook']`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `cd web-app && npx vitest run src/lib/redact.test.ts src/lib/apiLog.test.ts src/pages/LogApi.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(logbook): hide the pin in Log API and label logbook calls"`

---

### Task 2: Logbook client

**Files:**
- Create: `web-app/src/lib/logbook.ts`, `web-app/src/lib/logbook.test.ts`
- Modify: `nginx.conf:3` (CSP `connect-src`)

**Interfaces:**
- Consumes: `loggedFetch` (Task 1), `repoLinks` and `Settings` from `@/lib/gitCommits`.
- Produces:
  ```ts
  export const LB_URL: string
  export type LbUser = { userId: string; nama: string; mentorId: string }
  export type LbAuth = { email: string; pin: string; user: LbUser }
  export function getLbAuth(): LbAuth | null
  export function setLbAuth(a: LbAuth): void
  export function clearLbAuth(): void
  export function lbDate(iso: string): string                 // '2026-12-14' → 'Senin, 14 Desember 2026'
  export function lbLogin(email: string, pin: string): Promise<LbAuth | { error: string }>
  export function lbToday(auth: LbAuth, date: string): Promise<{ sent: boolean } | { error: string }>
  export function lbRow(auth: LbAuth, date: string, activities: string, evidence: string): Record<string, unknown>
  export function lbSend(auth: LbAuth, date: string, activities: string, evidence: string): Promise<{ ok: true } | { error: string }>
  export function lbEvidence(): string                         // first repo URL in generate.settings, or ''
  export function logDone(p: { mhSent: boolean; lbConnected: boolean; lbSent: boolean }): boolean
  ```

- [ ] **Step 1: Write the failing tests** (`logbook.test.ts`; stub `fetch` with `vi.stubGlobal`, answer `new Response(JSON.stringify(b))`)

```ts
const AUTH = { email: 'a@b.c', pin: '012345', user: { userId: 'MH1', nama: 'Ayu', mentorId: 'MNT1' } }
const row = (Date: string, o = {}) => ({ No: '1', Date, Activities: 'x', ...o })
test('lbDate', () => {
  expect(lbDate('2026-12-14')).toBe('Senin, 14 Desember 2026')
  expect(lbDate('2026-12-06')).toBe('Minggu, 6 Desember 2026')
  expect(lbDate('2027-01-01')).toBe('Jumat, 1 Januari 2027')
})
test('lbRow trims', () => expect(lbRow(AUTH, '2026-12-14', '  A \n', 'https://gitlab.com/o/r')).toEqual({
  date: 'Senin, 14 Desember 2026', start: '08:00', end: '17:00', duration: 540, activities: 'A', activitiesStatus: 'Done',
  targetDesc: '', targetStatus: 'Achieved', note: '', evidence: 'https://gitlab.com/o/r', userId: 'MH1', namaPeserta: 'Ayu',
  mentorId: 'MNT1', tanggal: '2026-12-14', deskripsi: 'A', kategori: 'Mengerjakan Tugas', outputLink: 'https://gitlab.com/o/r', kendala: '' }))
test('keeps the pin as typed / login trims the email', async () => {
  // answer { status: 'success', user: { userId: 'MH1', nama: 'Ayu', mentorId: 'MNT1' } }
  expect(await lbLogin('  a@b.c ', '012345')).toEqual(AUTH)
  // the request: POST to LB_URL, header Content-Type 'text/plain;charset=utf-8',
  // body exactly {"action":"login","email":"a@b.c","pin":"012345"}
})
test('login without mentorId', async () => {
  // answer { status: 'success', user: { userId: 'MH1' } }
  expect(await lbLogin('a@b.c', '1')).toEqual({ email: 'a@b.c', pin: '1', user: { userId: 'MH1', nama: '', mentorId: '' } })
})
test('login error → the site message', async () => {
  // answer { status: 'error', message: 'PIN salah' }
  expect(await lbLogin('a@b.c', '1')).toEqual({ error: 'PIN salah' })
})
test('lbToday finds the row by Date or Tanggal', async () => {
  // getData answer { status: 'success', data: { dailyActivities: [row('Jumat, 11 Desember 2026'), row('', { Tanggal: '2026-12-10' })] } }
  expect(await lbToday(AUTH, '2026-12-11')).toEqual({ sent: true })
  expect(await lbToday(AUTH, '2026-12-10')).toEqual({ sent: true })
  expect(await lbToday(AUTH, '2026-12-14')).toEqual({ sent: false })
})
test('matches loose date text', async () => {
  // dailyActivities: [row('Jumat,  04 Desember 2026 ')]
  expect(await lbToday(AUTH, '2026-12-04')).toEqual({ sent: true })
})
test('lbToday errors: status error, non-JSON, offline, timeout', async () => {
  // { status: 'error', message: 'PIN salah' } → { error: 'PIN salah' }
  // new Response('<html>') → { error: expect.any(String) }
  // fetch rejects → { error: expect.any(String) }
  // fetch never resolves, vi.useFakeTimers(), advance 20_000 ms → { error: 'Logbook terlalu lama menjawab.' }
})
test('lbSend saves once, never on top of an existing row', async () => {
  // today has a row → one getData call, no saveDailyActivity, result { ok: true }
  // no row → getData then saveDailyActivity with data === lbRow(AUTH, date, 'A', 'E'), result { ok: true }
  // save answers { status: 'error', message: 'Gagal' } → { error: 'Gagal' }
})
test('lbEvidence reads the repo list even without a DeepSeek key', () => {
  localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'https://gitlab.com/o/r', token: 'T' }] }))
  expect(lbEvidence()).toBe('https://gitlab.com/o/r')
  localStorage.setItem('generate.settings', JSON.stringify({ repo: 'https://github.com/o/r' }))
  expect(lbEvidence()).toBe('https://github.com/o/r')
  localStorage.clear(); expect(lbEvidence()).toBe('')
})
test('logDone', () => {
  expect(logDone({ mhSent: false, lbConnected: false, lbSent: false })).toBe(false)
  expect(logDone({ mhSent: true, lbConnected: false, lbSent: false })).toBe(true)
  expect(logDone({ mhSent: true, lbConnected: true, lbSent: false })).toBe(false)
  expect(logDone({ mhSent: true, lbConnected: true, lbSent: true })).toBe(true)
  expect(logDone({ mhSent: false, lbConnected: true, lbSent: true })).toBe(false)
})
```

- [ ] **Step 2: Run them and see them fail**

Run: `cd web-app && npx vitest run src/lib/logbook.test.ts`
Expected: FAIL, module `./logbook` not found.

- [ ] **Step 3: Implement `web-app/src/lib/logbook.ts`**
- One private `call(action, auth, label, data?)`: `loggedFetch(LB_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, email, pin, ...(data ? { data } : {}) }), action: label })`, raced against a 20 s timer. It never throws: offline → `'Logbook tidak bisa dihubungi.'`; timeout → `'Logbook terlalu lama menjawab.'`; not ok → `` `Logbook menjawab HTTP ${status}.` ``; not JSON → `'Jawaban logbook tidak terbaca. Coba lagi nanti.'`; `status: 'error'` → its `message`.
- Labels: `login` → `'Masuk Logbook'`, `getData` → `'Cek logbook hari ini'`, `saveDailyActivity` → `'Kirim logbook'`.
- `lbDate` builds the weekday from `Date.UTC(y, m - 1, d)` and the YYYY-MM-DD parts; never parses the string as a date.
- Row-date match: read `/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/` from `Date` and map the month name to a number (so "04" and extra spaces still match); fall back to `String(Tanggal).startsWith(date)`.
- `lbLogin` trims the email, keeps the pin as given, maps missing `nama`/`mentorId` to `''`.
- `lbSend` calls `lbToday` first; `{ sent: true }` → `{ ok: true }` with no save. Add `// ponytail: read-then-save; two devices in the same second can still add two rows.`
- `lbEvidence` reads `localStorage["generate.settings"]`, `repoLinks(...)[0]?.url ?? ''`, inside try/catch.
- Storage helpers follow `lib/maganghub.ts` (try/catch, storage may be blocked). Add `// ponytail: the PIN sits in localStorage in plain text, like the other tokens.`
- On `logDone` add `// ponytail: a browser without the logbook login reports log on the MagangHub send alone; add a per-person "uses logbook" flag in the reminder service if that matters.`

- [ ] **Step 4: Add the CSP domains**

In `nginx.conf`, append `https://script.google.com https://script.googleusercontent.com` to the app CSP `connect-src` (the `default` line of the `map`). Nothing else changes.

- [ ] **Step 5: Run the tests and see them pass**

Run: `cd web-app && npx vitest run src/lib/logbook.test.ts && grep -c "script.googleusercontent.com" ../nginx.conf`
Expected: PASS, and `1`.

- [ ] **Step 6: Commit** — `git commit -m "feat(logbook): browser client for the logbook Apps Script"`

---

### Task 3: Connect the logbook in the MagangHub card

**Files:**
- Create: `web-app/src/features/maganghub/useLogbook.ts`, `web-app/src/features/maganghub/LogbookRow.tsx`
- Modify: `web-app/src/features/maganghub/MagangHubCard.tsx` (render the row above the footer; new prop), `web-app/src/features/maganghub/MagangHubCard.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`getLbAuth`, `setLbAuth`, `clearLbAuth`, `lbLogin`, `lbToday`, `lbSend`, `lbEvidence`, `LB_URL`).
- Produces:
  ```ts
  export type LbStatus = 'none' | 'checking' | 'open' | 'sent' | 'error'
  export type Logbook = {
    auth: LbAuth | null; status: LbStatus; error: string        // last check or send error, '' when none
    connect(email: string, pin: string): Promise<string>        // '' on success, else the message
    disconnect(): void; recheck(): void
    send(activities: string): Promise<{ ok: true } | { error: string }>   // uses lbEvidence(); 'sent' on ok
  }
  export function useLogbook(date: string): Logbook
  export function LogbookRow(p: { lb: Logbook; sendText?: string }): JSX.Element   // root id="form-logbook"
  // MagangHubCard new prop:
  onLogbook?: (s: { connected: boolean; sent: boolean; error: boolean }) => void
  ```

- [ ] **Step 1: Write the failing tests** (new `describe('MagangHubCard logbook')`)

Extend the test `setup()` with an option `lb?: (req: { action: string; data?: any }) => unknown`: the `fetch` stub answers `json(lb(JSON.parse(init.body)))` when the URL is `LB_URL`, and the MagangHub rows otherwise. Seed a connected logbook with `localStorage.setItem('logbook.auth', JSON.stringify(AUTH))` (same `AUTH` shape as Task 2).

```ts
it('not connected: a Hubungkan line, and no logbook call', …)
  // text 'Logbook belum terhubung', button 'Hubungkan'; no fetch to LB_URL
it('Hubungkan saves the login and checks today', …)
  // click 'Hubungkan' → dialog 'Hubungkan Logbook'; fill 'Email' and 'PIN'; click 'Masuk'
  // lb answers login success, then getData with no row
  // → localStorage 'logbook.auth' has the user; text 'Juga dikirim ke Logbook · Ayu'
it('a failed login shows the message and saves nothing', …)
  // login → { status: 'error', message: 'PIN salah' } → role alert 'PIN salah' in the dialog; 'logbook.auth' null
it('a row for today already: Logbook terisi', …)
it('a changed PIN shows the message and Keluar', …)
  // getData → { status: 'error', message: 'PIN salah' }
  // → text contains 'Belum bisa memastikan logbook hari ini' and 'PIN salah'; buttons 'Cek lagi' and 'Keluar dari Logbook'
it('Keluar dari Logbook forgets only the logbook', …)
  // click 'Keluar dari Logbook' → 'logbook.auth' null, 'maganghub.token' still 'mh-tok', 'Hubungkan' visible
it('reports the logbook state up', …)
  // onLogbook = vi.fn(); connected + open → last call { connected: true, sent: false, error: false }
```

- [ ] **Step 2: Run them and see them fail**

Run: `cd web-app && npx vitest run src/features/maganghub/MagangHubCard.test.tsx`
Expected: the new tests FAIL; the existing tests pass.

- [ ] **Step 3: Implement**
- `useLogbook`: status `'none'` without auth; on mount and on auth change, `'checking'` → `lbToday` → `'sent' | 'open' | 'error'` (keep the message in `error`). Drop stale answers with a sequence counter, like `check()` in the card.
- `LogbookRow` copy, by status:
  - `none`: "Logbook belum terhubung" + button "Hubungkan".
  - `checking`: "Memeriksa logbook hari ini…".
  - `open` without `sendText`: "Juga dikirim ke Logbook · {nama}" + button "Keluar" with `aria-label="Keluar dari Logbook"`.
  - `sent`: check icon + "Logbook terisi".
  - `error`: "Belum bisa memastikan logbook hari ini: {error}" + "Cek lagi" + the same Keluar button.
  - (`open` with `sendText` is Task 4.)
- Hubungkan dialog: title "Hubungkan Logbook"; description "Email dan PIN disimpan hanya di browser ini, seperti token Shelia dan MagangHub."; fields "Email" (`type="email"`) and "PIN" (`type="password"`, `inputMode="numeric"`, `autoComplete="off"`), checkbox "Tampilkan PIN", button "Masuk" (busy "Memeriksa…"); an error shows with `role="alert"`. Success: close, toast "Logbook terhubung". The dialog sits inside the MagangHub `<form>`, so use no nested `<form>`, as `GenerateLog` does.
- Keluar: `clearLbAuth()`, toast "Keluar dari Logbook di halaman ini".
- Card: `const lb = useLogbook(date)`; render `<LogbookRow lb={lb} />` above the footer row of the form view; call `onLogbook` in an effect on `[lb.auth, lb.status]`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `cd web-app && npx vitest run src/features/maganghub/`
Expected: PASS (old and new).

- [ ] **Step 5: Commit** — `git commit -m "feat(logbook): connect the logbook in the MagangHub card"`

---

### Task 4: One send for both, and the logbook alone after MagangHub

**Files:**
- Modify: `web-app/src/lib/dailyLog.ts` (`fetchMyToday`), `web-app/src/lib/dailyLog.test.ts`
- Modify: `web-app/src/features/maganghub/MagangHubCard.tsx` (`check`, `sendViaExtension`, dialog, sent view), `LogbookRow.tsx`, `MagangHubCard.test.tsx`

**Interfaces:**
- Consumes: `Logbook` (Task 3).
- Produces: `fetchMyToday(date): Promise<{ sentAt: string; activity: string } | { error: string } | null>`. `activity` is the row's `activity_log` when it is a string, else `''`.

- [ ] **Step 1: Write the failing tests**

```ts
// dailyLog.test.ts: update the existing expectation to { sentAt: '16:40', activity: '' }, and add:
expect(await fetchMyToday('2026-11-17')).toEqual({ sentAt: '16:40', activity: 'TEKS' }) // row has activity_log 'TEKS'
// MagangHubCard.test.tsx, describe('MagangHubCard logbook send'):
it('one click sends both: the dialog says so, the logbook gets the Aktivitas', …)
  // connected, open; generate.settings { repos: [{ url: 'https://gitlab.com/o/r', token: 'T' }] }
  // fill(); click 'Kirim log' → dialog lists 'Aktivitas, 08:00 sampai 17:00'; click 'Kirim ke MagangHub dan Logbook'
  // → one extension send; one saveDailyActivity with data.activities === L and data.evidence === 'https://gitlab.com/o/r'
  // → dialog closes; text 'Log terkirim ke MagangHub dan Logbook'
it('a row that appeared meanwhile is not saved again; MagangHub still goes', …)
  // getData: no row at mount, a row for today at send time → no saveDailyActivity; one extension send
it('MagangHub ok, logbook fails: retry the logbook alone from the Terkirim view', …)
  // save → { status: 'error', message: 'Gagal' }; MagangHub rows return today's row with activity_log 'TEKS' after the send
  // → 'Terkirim …' view shows 'Logbook belum diisi', role alert 'Gagal', button 'Kirim ke Logbook'
  // click it (save now succeeds) → saveDailyActivity with data.activities === 'TEKS'; then 'Logbook terisi'; no 2nd extension send
it('MagangHub fails, logbook ok: the next click only sends MagangHub', …)
  // extension send → { error: 'http', status: 422, message: 'x' } → alert shows it, and 'Logbook: sudah terisi'
  // the button is now 'Kirim ke MagangHub'
it('MagangHub sent before the page opened: Kirim ke Logbook alone, no dialog', …)
  // rows today with activity_log 'TEKS', logbook open → click 'Kirim ke Logbook' → save with 'TEKS'; no dialog
it('not connected: the dialog and the send stay exactly as before', …)
  // button 'Kirim ke MagangHub'; no fetch to LB_URL
```

- [ ] **Step 2: Run them and see them fail**

Run: `cd web-app && npx vitest run src/lib/dailyLog.test.ts src/features/maganghub/MagangHubCard.test.tsx`
Expected: the new and updated tests FAIL.

- [ ] **Step 3: Implement**
- `fetchMyToday` also returns `activity`. `check()` in the card keeps it in state.
- `const lbWill = lb.status === 'open'`. Dialog: when `lbWill`, add `<dt>Logbook</dt><dd>Aktivitas, 08:00 sampai 17:00</dd>`; button "Kirim ke MagangHub dan Logbook", else "Kirim ke MagangHub" as today.
- `sendViaExtension`: keep the MagangHub read-back first. Then start `const lbRun = lbWill ? lb.send(v.activity_log) : Promise.resolve(null)` **before** `await extSend(...)`, then `await lbRun` (bounded by the 20 s client timeout).
  - MagangHub ok: as today (draft removed, dialog closed, `check()`). Toast "Log terkirim ke MagangHub dan Logbook" when the logbook went too; `toast.warning("Log terkirim ke MagangHub. Logbook gagal: {msg}")` when it failed; "Log harian terkirim ke MagangHub" when there was no logbook send.
  - MagangHub failed: `sendErr` as today, plus one line under it: "Logbook: sudah terisi" or "Logbook: gagal, {msg}".
  - Add `// ponytail: if MagangHub fails after the logbook saved and Aktivitas is edited, the logbook keeps the first text.`
- Sent view (`sentAt`): render `<LogbookRow lb={lb} sendText={activity} />` under "Terkirim …". In `LogbookRow`, `open` with `sendText` shows "Logbook belum diisi" + button "Kirim ke Logbook" (busy "Mengirim…"), and `lb.error` from the last send with `role="alert"`. On ok, toast "Logbook terisi". No dialog: the row can be edited on the logbook site.
- Deviation from the spec, on purpose: after a partial failure the retry lives in the Terkirim view, not in a dialog that stays open, because the dialog unmounts when the card switches to the sent view. Same behaviour for the intern; less state.

- [ ] **Step 4: Run all web tests**

Run: `cd web-app && npx vitest run`
Expected: PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(logbook): send the logbook row with the MagangHub log"`

---

### Task 5: Status card item and the merged reminder flag

**Files:**
- Modify: `web-app/src/pages/Absen.tsx` (`lbItem`, `remindStatus`, `TodayStatus`, `Absen`), `web-app/src/pages/Absen.test.tsx`
- Modify: `web-app/src/features/remind/useRemindReport.ts`, `useRemindReport.test.ts`

**Interfaces:**
- Consumes: `logDone`, `getLbAuth` (Task 2); `onLogbook` (Task 3).
- Produces: `lbItem(sent: boolean, error: boolean): Item`; `remindStatus(today: any, log: boolean, date: string)` (second parameter was `sentAt`); `TodayStatus` is now exported with props `{ shelia: Item | null; mh: Item; lb: Item | null; loading: boolean }`; `useRemindReport` prop `log: boolean` replaces `sentAt`. Each changed function has one caller, in `Absen.tsx`.

- [ ] **Step 1: Write the failing tests**

```ts
// Absen.test.tsx
it('lbItem', () => {
  expect(lbItem(false, false)).toMatchObject({ name: 'Logbook', tone: 'todo', value: 'Belum diisi', action: 'Isi log', target: 'form-maganghub' })
  expect(lbItem(true, false)).toMatchObject({ tone: 'done', value: 'Terisi' })
  expect(lbItem(false, true)).toMatchObject({ tone: 'todo', value: 'Status belum dimuat' })
  expect(lbItem(false, true).action).toBeUndefined()
})
// remindStatus tests: pass false / true where they passed null / '16:50'; same expected objects.
it('TodayStatus counts the logbook only when connected', () => {
  const mh = mhItem('08:01', true), sh = sheliaItem(null, false, false)!
  const { rerender } = render(<TodayStatus shelia={sh} mh={mh} lb={null} loading={false} />)
  expect(screen.getByText('1 dari 2 selesai')).toBeInTheDocument()
  expect(screen.queryByText('Logbook')).toBeNull()
  rerender(<TodayStatus shelia={sh} mh={mh} lb={lbItem(true, false)} loading={false} />)
  expect(screen.getByText('2 dari 3 selesai')).toBeInTheDocument()
})
// useRemindReport.test.ts: props default { log: false }; 'MagangHub only' passes log: true and still expects { date: D, log: true }
it('never reports log while it is false', …) // mhConnected: true, log: false → no '/remind-api/me/today' call with log
```

- [ ] **Step 2: Run them and see them fail**

Run: `cd web-app && npx vitest run src/pages/Absen.test.tsx src/features/remind/useRemindReport.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**
- `Absen` keeps `const [lb, setLb] = useState({ connected: !!getLbAuth(), sent: false, error: false })` and passes `onLogbook={setLb}`. `const log = logDone({ mhSent: !!sentAt, lbConnected: lb.connected, lbSent: lb.sent })` feeds both `remindStatus(...)` and `useRemindReport({ ..., log })`.
- `TodayStatus` takes `lb: Item | null` (null when not connected). Items `[shelia, mh, lb]` without the null; "{n} dari {items.length} selesai"; grid `sm:grid-cols-3` with 3 items; the skeleton draws as many blocks as there will be items.

- [ ] **Step 4: Run all web tests and the build**

Run: `cd web-app && npx vitest run && npm run build`
Expected: PASS, and the build ends without type errors.

- [ ] **Step 5: Commit** — `git commit -m "feat(logbook): status card item and merged log reminder"`

---

### Task 6: Telegram copy says "Log"

**Files:**
- Modify: `reminder/render.ts` (`grid`, `renderTable` tail, `renderNudge`), `reminder/render.test.ts`

**Interfaces:** none new. Rows keep `maganghub` as the platform flag for the log column.

- [ ] **Step 1: Update the tests to the new copy**

```ts
'<pre>Nama      Shelia  Log',
'────────  ──────  ───',
'Bagas       ✅     ⏳',
'Rina        ⏳     –',
'Dimas       –      ✅</pre>', '',
'Belum: Bagas (Log)'
// ended: 'Bagas       ✅     ❌' and 'Rina        ❌     –'
// nudges: 'Masih belum kirim log: Bagas' and 'Masih belum kirim log: &lt;i&gt;'
// renderFinal texts unchanged
```

- [ ] **Step 2: Run them and see them fail**

Run: `node --test "reminder/**/*.test.ts"`
Expected: `render.test.ts` FAILS; other files pass.

- [ ] **Step 3: Implement** — header `Nama      Shelia  Log`, rule `────────  ──────  ───`, log cell `cell(mark(r.maganghub, r.log, ended), 1, 3)`, tail label `Log`, nudge text `kirim log`.

- [ ] **Step 4: Run the tests and see them pass**

Run: `node --test "reminder/**/*.test.ts"`
Expected: PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(reminder): call the log column Log"`

---

### Task 7: Verify, live read-only check, deploy, first real send

**Files:**
- Create: `web-app/src/lib/logbook.live.test.ts` (skipped unless `LB_EMAIL` and `LB_PIN` are set)

- [ ] **Step 1: Write the live check** — `describe.skipIf(!process.env.LB_EMAIL)`: `lbLogin(env email, env pin)` returns a user with a non-empty `userId`; `lbToday(auth, '2026-12-11')` → `{ sent: true }`; print `lbToday(auth, todayWIB())`. It only calls `login` and `getData`.

- [ ] **Step 2: Run every suite and the build**

Run: `cd web-app && npx vitest run && npm run build && cd .. && node --test "reminder/**/*.test.ts"`
Expected: all PASS; the live file shows as skipped.

- [ ] **Step 3: Ask the owner, then run the live check with the owner's logbook login**

Run: `cd web-app && LB_EMAIL=… LB_PIN=… npx vitest run src/lib/logbook.live.test.ts` (values typed at run time, never written to a file)
Expected: PASS; 11 Dec 2026 reads as sent.

- [ ] **Step 4: Commit** — `git commit -m "test(logbook): opt-in live read-only check"`

- [ ] **Step 5: Ask the owner before deploying, then deploy**

Run: `./deploy.sh`
Expected: `nginx -t` passes on the VPS, the web container is recreated, the reminder container is rebuilt.

- [ ] **Step 6: Check in the browser with the owner** (https://phoenix.holo.my.id)
- Hubungkan the logbook → the card shows "Belum diisi" or "Terisi" for today; the status card shows 3 items.
- Log API shows the logbook calls with the pin hidden.
- On a workday with nothing sent yet, and with the owner's OK: one real "Kirim ke MagangHub dan Logbook". The logbook site shows today's row with the same Aktivitas. The page then offers no second logbook send.
