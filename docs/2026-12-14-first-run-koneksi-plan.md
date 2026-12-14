# First Run + Koneksi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new intern logs in on a full page, follows "Siapkan Phoenix" through six checked steps, and later sees every connection's health on "Koneksi" with one fix each.

**Architecture:** A pure `setupModel()` turns live state (session, extension `hello`, MagangHub token, Telegram answer, Generate settings and its last check, Logbook) plus stored skips into steps, health and counts. A `SetupProvider` in the shell computes it once and serves the rail count, the avatar dot, the Hari ini setup card, `/siapkan` and `/koneksi`. Step panels reuse the existing connect components; the Logbook connect form and the Generate settings form become shared components.

**Tech Stack:** React 19.3, TypeScript 5.8, Vite 7, Tailwind 3.4 + tailwindcss-animate, shadcn/ui (Radix), sonner 2, react-router-dom 7 (`BrowserRouter`), Vitest + Testing Library.

**Spec:** `docs/2026-12-14-first-run-koneksi-design.md` (copy and states: `docs/2026-12-14-ux-research-2/05-first-run.md`, `mock-first-run.html`).

## Global Constraints

- No new dependencies. Indonesian copy, no dashes in UI text, `HH.MM` times. One filled primary button per screen.
- Each Keluar or Putuskan removes only its own data; the `phoenix:signed-out` event keeps open cards in step.
- The setup gate is for the first run only: `setup.state.done` becomes true once the three required steps are settled in this browser and never turns false by itself.
- On a phone (`(max-width: 767px)`) or a browser without `chrome.runtime`, the extension and MagangHub steps are `na` ("Di laptop") and count as settled.
- Class guards and the token test stay green. Web tests: `cd web-app && npx vitest run <file>`; full: `npx vitest run && npm run build`.
- One commit per task, `feat(setup): …` / `feat(koneksi): …`. Branch `feat/first-run` (exists).

## Review Focus

1. Chrome reloads the tab after the extension install: the page must reopen on the extension step, show "Terdeteksi" and start MagangHub without a click, and never loop → Task 6 test `after a reload with setup.resume=ext the step shows Terdeteksi and asks for the token once`.
2. A daily user with an expired MagangHub token after the first run must not see the setup gate again (no `/masuk` redirect, no Hari ini setup card) → Task 4 test `setup.done keeps the gate closed when a required step breaks later`.
3. Putuskan MagangHub then Batalkan within 10 s: the token, and the reminder flag, come back; the draft is not lost → Task 9 test `Batalkan restores the MagangHub token and tells the reminder again`.
4. The 6-digit Logbook PIN auto-check must run once per complete PIN, not on every render, and a paste of 6 digits counts → Task 3 test `six pasted digits check once; a seventh character is refused`.
5. A phone user is never blocked: no `/masuk` loop for a Shelia user, Hari ini check-in still works with the extension and MagangHub steps `na` → Task 1 matrix row (phone) and Task 8 test `on a phone the setup card does not replace the Shelia panel`.

---

### Task 1: The setup model and its storage

**Files:** Create `web-app/src/features/setup/setupModel.ts`, `setupModel.test.ts`.

**Interfaces — Produces:**
```ts
export type StepKey = 'shelia' | 'ext' | 'mh' | 'telegram' | 'generate' | 'logbook'
export type StepState = 'done' | 'open' | 'skipped' | 'na'
export type Health = 'ok' | 'soon' | 'action' | 'unset' | 'unknown'
export type Step = { key: StepKey; label: string; kind: 'Wajib' | 'Disarankan' | 'Opsional'; state: StepState; detail: string; health: Health }
export type SetupInput = {
  now: number; laptop: boolean // false on a phone or without chrome.runtime
  shelia: { token: boolean; name?: string }
  ext: { version: string | null | undefined; lost: boolean } // lost: answered earlier in this session, not now
  mh: { status: 'ok' | 'none' | 'expired'; expiry: Date | null }
  telegram: { invite: string | null; joined: boolean }
  generate: { saved: boolean; check: 'ok' | 'rejected' | 'network' | null; reason?: string }
  logbook: { connected: boolean; pinError: boolean }
  skips: Partial<Record<'shelia' | 'telegram' | 'generate' | 'logbook', true>>
}
export type Setup = { steps: Step[]; requiredLeft: number; optionalLeft: number; next: StepKey | null; healthy: number; applicable: number; needsAction: boolean }
export function setupModel(i: SetupInput): Setup
export type Stored = { done?: true; skips?: SetupInput['skips']; telegram?: 'yes'; genCheck?: { check: 'ok' | 'rejected' | 'network'; reason?: string } }
export const readSetup: () => Stored; export const writeSetup: (p: Partial<Stored>) => void // key 'setup.state'
```
- [ ] **Step 1: Failing tests**, one `it` per row:

  | Case | Expect |
  |---|---|
  | nothing set, laptop | steps in order shelia, ext, mh, telegram, generate, logbook; all `open` (telegram hidden as `na` when no invite); requiredLeft 3; next `shelia`; healthy 0 |
  | Shelia token, name Ayu | shelia `done` detail "Ayu", health `ok`; next `ext` |
  | extension answers 1.2.7 | ext `done` "Versi 1.2.7"; next `mh` |
  | MagangHub token ok, expiry in 3 h | mh `done` "Berlaku sampai HH.MM", health `ok`; requiredLeft 0; next `telegram` |
  | MagangHub expiry in 30 min | mh health `soon` |
  | MagangHub expired | mh `open` health `action`, needsAction true |
  | extension lost | ext health `action` |
  | phone (`laptop: false`) | ext and mh `na` "Di laptop", requiredLeft counts only shelia |
  | Shelia skipped | shelia `skipped`, counts as settled |
  | Telegram joined / Generate saved check ok / Logbook connected | each `done`, health `ok`; optionalLeft 0; next null |
  | Generate saved, check `rejected` reason "Token tidak bisa membaca repo" | generate `open`, health `action`, detail is the reason |
  | Generate saved, check `network` | generate `done`, health `unknown` "Belum bisa dicek" |
  | Logbook PIN error | logbook health `action` "PIN Logbook ditolak" |
  | Logbook skipped ("Tidak pakai"), Telegram without invite | both left out of `applicable`; healthy/applicable counts the rest |
  | `readSetup`/`writeSetup` | merge into one JSON key; corrupt JSON reads as `{}` |
- [ ] **Step 2:** `npx vitest run src/features/setup/setupModel.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement. Health: `ok` done and checked; `soon` MagangHub `expiry - now < 60 min`; `action` per the table above plus an expired Shelia session is simply "no token" (`unset` before `done` was ever reached, `action` when `Stored.done`: pass `wasDone` from storage); `unset` not set or skipped; `unknown` network.
- [ ] **Step 4:** Run file, then `npx vitest run` → PASS.
- [ ] **Step 5:** Commit `feat(setup): setup model for the six steps, health and counts`.

---

### Task 2: Real checks for Generate

**Files:** Create `web-app/src/lib/setupChecks.ts`, `setupChecks.test.ts`.

**Interfaces — Produces:** `checkRepo(url: string, token: string): Promise<'ok' | 'rejected' | 'network'>` (GitLab `GET {api}/projects/{encodeURIComponent(path)}` with `PRIVATE-TOKEN`, GitHub `GET {api}/repos/{path}` with `Authorization: Bearer`; reuse `parseRepo`), `checkDeepseek(key: string): Promise<'ok' | 'rejected' | 'network'>` (`GET https://api.deepseek.com/user/balance`, `Authorization: Bearer`), `checkGenerate(s: Settings): Promise<{ check: 'ok' | 'rejected' | 'network'; reason?: string }>` (first failing item wins; reasons "Token tidak bisa membaca <repo>" / "Key DeepSeek ditolak").
- [ ] **Step 1: Failing tests:** 200 → ok; 401/403/404 → rejected; fetch throws → network; GitHub and GitLab URLs and headers exact; `checkGenerate` reports the first rejected repo by name.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement (20 s timeout like `logbook.ts`). **Step 4:** run + full → PASS. **Step 5:** commit `feat(setup): check repo tokens and the DeepSeek key`.

---

### Task 3: Shared Logbook connect form with the 6-digit PIN

**Files:** Create `web-app/src/features/maganghub/LogbookConnect.tsx`, `LogbookConnect.test.tsx`; Modify `LogbookRow.tsx` (its `ConnectDialog` renders `<LogbookConnect>`).

**Interfaces — Produces:** `<LogbookConnect connect={(email, pin) => Promise<string>} defaultEmail?: string onDone(): void onSkip?(): void />` — email, one PIN input (`inputMode="numeric"`, `maxLength={6}`, `autoComplete="current-password"`, Tampilkan PIN toggle with `aria-pressed`), "Hubungkan Logbook", optional "Saya tidak pakai Logbook", trust line "Disimpan hanya di browser ini. Dikirim langsung ke situs Logbook."
- [ ] **Step 1: Failing tests:** non-digits are dropped; Review Focus 4 `six pasted digits check once; a seventh character is refused`; an error reply shows "PIN Logbook ditolak. Periksa PIN di situs Logbook." under the PIN with `aria-invalid`; success calls `onDone`; the existing `MagangHubCard` Logbook tests keep passing through the dialog.
- [ ] **Step 2–5:** run → FAIL; implement (auto-submit in an effect keyed on the 6-digit value, guarded by a ref of the last checked PIN); run + full → PASS; commit `feat(setup): one Logbook connect form with a 6-digit PIN check`.

---

### Task 4: Full-page login and the first-run gate

**Files:** Modify `web-app/src/features/session/LoginPage.tsx`, `LoginPage.test.tsx`, `web-app/src/App.tsx`, `web-app/src/components/AppShell.tsx`; Create `web-app/src/features/setup/SetupProvider.tsx`.

**Interfaces:**
- Produces: `SetupProvider` (wraps the shell inside `DayProvider`), `useSetup(): { setup: Setup; stored: Stored; update(p: Partial<Stored>): void; recheckExt(): void }`. It builds `SetupInput` from `useSession`, `useExtension`, `useMhToken`, `useRemindMe` (the shell's instance, passed in), `getGenSettings` + `stored.genCheck`, `getLbAuth` + the Logbook memo, `useMedia('(max-width: 767px)')`, and writes `done: true` the first time `requiredLeft` is 0.
- Produces: `<LoginPage full />` — the full-page variant.
- [ ] **Step 1: Failing tests:**
  - `no session and no setup.done: every route goes to /masuk, without the rail` and `with setup.done and no session: Hari ini shows its login panel, no redirect` — Review Focus 2 `setup.done keeps the gate closed when a required step breaks later`.
  - `/masuk`: heading "Selamat datang di Phoenix", "Langkah 1 dari 3 yang wajib", NIK `inputmode="numeric"` `autocomplete="username"`, the trust line; empty fields show errors under each field with `aria-invalid`; a 401 shows "NIK atau password salah." under the password; a 429 with `Retry-After: 42` shows "Coba lagi dalam 42 dtk" and disables the button, counting down; an expired session keeps the NIK (`localStorage['shelia.lastNik']`).
  - `after login with required steps open, /siapkan; otherwise the page the user asked for`.
  - `Lewati, saya hanya pakai MagangHub stores the Shelia skip and opens /siapkan`.
- [ ] **Step 2–5:** run → FAIL; implement (`App` renders `/masuk` outside `AppShell`; the gate lives in one `RequireSetup` wrapper); run + full → PASS; commit `feat(setup): full-page login and the first-run gate`.

---

### Task 5: Siapkan page, rail item, Telegram and Logbook steps

**Files:** Create `web-app/src/pages/Siapkan.tsx`, `Siapkan.test.tsx`; Modify `App.tsx`, `AppShell.tsx` (rail item), reuse `features/today/PanelHost.tsx` and a step list styled like `Timeline`.

- [ ] **Step 1: Failing tests:**
  - `shows "Siapkan Phoenix", "1 dari 3 wajib" and the six steps with kind and state words; done rows show proof ("09.02 · Ayu")` (time of `done` stored in `Stored.at?.[key]` when first seen).
  - `the panel follows next; a row click opens its step and focuses its heading`.
  - `Telegram: Buka di Telegram and Salin link; after the tab is visible again, Sudah gabung? Ya, sudah stores telegram=yes and the step is done; Nanti closes the question`.
  - `Logbook step uses LogbookConnect; Saya tidak pakai Logbook marks it skipped`.
  - `after the three required steps a banner "Yang wajib sudah lengkap" with Buka Hari ini`.
  - `the rail shows "Siapkan Phoenix" with the open count above Hari ini while a step is open, and hides it when all are done or skipped`.
- [ ] **Step 2–5:** run → FAIL; implement; run + full → PASS; commit `feat(setup): Siapkan Phoenix page with Telegram and Logbook steps`.

---

### Task 6: Extension step that survives the reload, MagangHub step

**Files:** Modify `Siapkan.tsx`, `Siapkan.test.tsx`, `web-app/src/features/maganghub/MhConnect.tsx` (export `InstallSteps`), `SetupProvider.tsx`.

- [ ] **Step 1: Failing tests:**
  - `the extension step shows the three install cards, the two notes and "Menunggu ekstensi terpasang"; the download link writes sessionStorage setup.resume=ext`.
  - Review Focus 1: `after a reload with setup.resume=ext the step shows Terdeteksi and asks for the token once` (`extToken(false)` once, then `extToken(true)` only when it fails; `setup.resume` removed).
  - `found: the MagangHub step starts by itself and a valid token marks it done`.
  - `on a phone: "Pasang dari Chrome di laptop" with Salin link, and both steps say Di laptop`.
  - `a hint appears after 90 s of waiting` (fake timers); the live region says "Ekstensi terpasang" once.
- [ ] **Step 2–5:** run → FAIL; implement (poll `extAvailable()` every 2 s while the step shows); run + full → PASS; commit `feat(setup): extension step that continues after Chrome reloads, MagangHub by itself`.

---

### Task 7: Generate settings form with Cek

**Files:** Create `web-app/src/features/maganghub/GenerateSettings.tsx`; Modify `GenerateLog.tsx` (its dialog renders `<GenerateSettings>`), `GenerateLog.test.tsx`, `Siapkan.tsx`.

**Interfaces — Produces:** `<GenerateSettings onSaved(s: Settings, check: Awaited<ReturnType<typeof checkGenerate>>): void onSkip?(): void />` — today's fields and "Hapus semua", a "Buat key di DeepSeek" link, a per-field Tampilkan toggle; Simpan saves, then runs `checkGenerate`, stores `genCheck`, and shows "Bisa membaca repo dan key berfungsi" / the reason / "Belum bisa dicek".
- [ ] **Step 1: Failing tests:** save always stores the settings; a rejected token shows its reason and keeps the step open; network → saved with "Belum bisa dicek · Cek lagi"; "Hapus semua" offers a 10 s undo; the existing Generate tests keep passing (save from the gear still starts a generate).
- [ ] **Step 2–5:** run → FAIL; implement; run + full → PASS; commit `feat(setup): Generate settings with a check on save`.

---

### Task 8: Hari ini setup card

**Files:** Modify `web-app/src/pages/Absen.tsx`, `Absen.test.tsx`.

- [ ] **Step 1: Failing tests:** `before setup.done with the extension open, the log panel shows "Siapkan Phoenix dulu · 1 dari 3 wajib · Lanjutkan"; the timeline stays`; Review Focus 5 `on a phone the setup card does not replace the Shelia panel`; `with setup.done no card`.
- [ ] **Step 2–5:** run → FAIL; implement (card replaces only the panels whose duty depends on an open required step: `shelia` panel ← shelia step; `log` panel ← ext or mh step); run + full → PASS; commit `feat(setup): Hari ini points to Siapkan until the required steps are done`.

---

### Task 9: Koneksi page, Putuskan with undo, Keluar semua, avatar dot

**Files:** Create `web-app/src/pages/Koneksi.tsx`, `Koneksi.test.tsx`; Modify `App.tsx`, `AccountMenu.tsx`, `AccountMenu.test.tsx`, `AppShell.tsx`.

- [ ] **Step 1: Failing tests:**
  - `six rows in fixed order with pill words (Terhubung, Segera berakhir, Perlu tindakan, Belum diatur, Belum bisa dicek), a detail line and one fix; header "N dari M sehat" and a button for the first row that needs action`.
  - Review Focus 3 `Batalkan restores the MagangHub token and tells the reminder again` (and the draft stays); `Putuskan Logbook then Batalkan restores logbook.auth`; `Hapus pengaturan Generate with undo`; `Keluar dari Shelia has no undo`.
  - `Keluar dan hapus semua opens one dialog listing what it deletes; focus starts on Batal; confirming removes Shelia, MagangHub, Logbook, Generate and setup.state`.
  - `"Disimpan di mana?" card with the trust copy`.
  - `the account menu has a Koneksi link; the avatar shows a red dot with an sr-only "Ada koneksi yang perlu tindakan" while needsAction`.
- [ ] **Step 2–5:** run → FAIL; implement; run + full → PASS; commit `feat(koneksi): connection health, Putuskan with undo, Keluar semua`.

---

### Task 10: Motion, after screenshots and checks

- [ ] **Step 1: Failing test** `a step that turns done pops its dot (data-tick)` in `Siapkan.test.tsx` (reuse the Timeline tick pattern).
- [ ] **Step 2–4:** implement the step tick, the two waiting rings (`animate-ping` twice, 1.2 s apart), the found pop, the banner rise (`animate-in slide-in-from-bottom-2 duration-enter`), pill cross-fade (`transition-colors duration-state`); `npx vitest run && npm run build` → PASS.
- [ ] **Step 5: Screenshots** with the Playwright mock script (`.playwright-mcp/dsshots.js`, extended with `/masuk`, `/siapkan`, `/koneksi`; a no-session context for `/masuk`): 1440 and 390, light and dark, into `/private/tmp/claude-501/s/120992341005/scratchpad/fr-after/`. Checks: the reload resume (Review Focus 1) in a real browser with `sessionStorage` set; Tab order on each new page; reduced motion. Fix findings test-first.
- [ ] **Step 6: Commit** `feat(setup): motion` (and `fix(setup): <finding>`).
