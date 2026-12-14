# Shell + Hari ini Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new shell (flat rail with badge, header, account menu, phone bottom bar, titles and focus) and a Hari ini page built from one day model: timeline + one panel, per-site results, freshness, offline, deep links and motion.

**Architecture:** A pure `dayModel()` turns Shelia, MagangHub, Logbook, the date and the time into duties, an open count and the next panel. Hari ini renders the timeline and a panel host from it and publishes the open count to a small context the shell reads (badge, tab title). The existing `SheliaCard`, `LoginPage` and `MagangHubCard` become panel bodies; all panels stay mounted (inactive ones `hidden`) because `MagangHubCard` is the source of MagangHub and Logbook state. Keluar moves to an account menu through one sign-out event.

**Tech Stack:** React 19.3, TypeScript 5.8, Vite 7, Tailwind 3.4 + tailwindcss-animate, shadcn/ui (Radix), sonner 2, react-router-dom 7 (`BrowserRouter`), Vitest + Testing Library.

**Spec:** `docs/2026-12-14-shell-hari-ini-design.md` (values and copy: `docs/2026-12-14-ux-research-2/01-hari-ini.md`, `07-shell-notifications.md`, `prototype-hari-ini.html`).

## Global Constraints

- No new dependencies. Copy in Indonesian, no dashes in UI text, new times as `HH.MM` (`fmtTime`/`wib` output with `:` → `.` where new copy shows a time).
- Sending behaviour unchanged: read-back before each save, parallel MagangHub + Logbook send, draft in `maganghub.draft`, each Keluar removes only its own data.
- Midnight rules stay: `Absen` keys the day by `useWibDate()`.
- One filled primary button on screen. Class guards and the token test stay green (`text-label`, 4 px grid, `-ink` for coloured text).
- Motion uses the tokens (`duration-fade|state|enter|travel`, `ease-out|in|spring`); reduced motion is already global.
- Web tests: `cd web-app && npx vitest run <file>`; full: `npx vitest run && npm run build`. One commit per task, `feat(shell): …` or `feat(hari-ini): …`. Branch `feat/shell-hari-ini` (exists).
- Tests that assert removed things (card Keluar buttons, `TodayStatus`, `sheliaItem`/`mhItem`/`lbItem`, the breadcrumb, the hamburger, the send dialog) are rewritten for the new structure with equal or stronger assertions, never deleted without a replacement.

## Review Focus

1. Leaflet inside a `hidden` panel initialises at 0 × 0 and shows grey tiles or a misplaced pin when the panel opens → Task 6 step: call the map's `invalidateSize()` when the Log harian panel becomes visible; Task 9 browser check opens Log harian after Masuk and looks at the map.
2. A refresh on focus (or a send from another device) changes `next` while the intern types in a field: the panel must not swap and focus must not move → Task 5 test `does not swap the panel while a field in it has focus`.
3. Phone: the sticky action bar, the bottom nav and the safe-area inset must not cover each other or the last field; the toast sits at the top → Task 9 screenshot at 390 × 844 with the Log harian panel scrolled to its end.
4. Keluar from the account menu on Riwayat, then opening Hari ini: the card must start disconnected from storage, with an empty form → Task 3 test `Keluar dari MagangHub on another page leaves Hari ini disconnected with an empty form`.
5. The completion peak must run once when the last duty finishes in this session, never on a reload of a finished day, and not again after midnight rollover → Task 7 test `peak runs on the change to done, not on a finished load`.

---

### Task 0: "Before" screenshots (no code change)

- [ ] Start `npx vite --port 3001 --strictPort` (background) in `web-app`. Set `OUT` in `.playwright-mcp/dsshots.js` to `…/.playwright-mcp/sh-before`, run it with the Playwright MCP tool (`browser_run_code_unsafe`, `filename`), move the 16 files to `/private/tmp/claude-501/s/120992341005/scratchpad/sh-before/`. Expected: 16 non-blank shots. Stop the server. No commit.

---

### Task 1: The day model

**Files:**
- Create: `web-app/src/features/today/dayModel.ts`, `web-app/src/features/today/dayModel.test.ts`
- Modify: `web-app/src/lib/riwayat.ts` (export `CUTI`, `IZIN`)

**Interfaces:**
- Produces:
  ```ts
  export type DutyKey = 'masuk' | 'log' | 'logbook' | 'pulang'
  export type DutyState = 'done' | 'open' | 'problem' | 'later' | 'rest'
  export type Duty = { key: DutyKey; label: string; state: DutyState; detail: string }
  export type Panel = 'login' | 'shelia' | 'log' | 'wait' | 'done' | 'rest'
  export type DayInput = {
    date: string; now: number; holiday: boolean // admin switch, remindMe()?.holiday
    shelia: { loggedIn: boolean; today: any | null }
    mh: { connected: boolean; sentAt: string | null }
    lb: { connected: boolean; sent: boolean; error: boolean }
  }
  export type Day = {
    ready: boolean // false while Shelia is logged in but today is not loaded
    duties: Duty[]; open: number; total: number
    next: Panel; current: DutyKey | null
    rest: null | { kind: 'weekend' | 'holiday' | 'leave'; label: string }
    checkOutAt: number | null // epoch ms when check-out opens, when known
  }
  export function dayModel(i: DayInput): Day
  export const panelOf: (k: DutyKey, d: Day) => Panel // masuk/pulang → 'shelia' ('login' when not logged in), log/logbook → 'log'
  ```

- [ ] **Step 1: Write the failing tests** (`dayModel.test.ts`; fixtures build `today` objects like the existing tests: `{ status, next_action, sessions: [{ check_in_time, check_out_time, work_date, shift: { check_out_start_at } }] }`). One `it` per row:

  | Case | Expect |
  |---|---|
  | weekday, not checked in, MH connected not sent, no Logbook | duties masuk `open` "Belum masuk", log `open` "Belum diisi", pulang `later`; total 3, open 3, next `shelia`, current `masuk` |
  | checked in 07.41 (`status: 'checked_in'`, `next_action: 'check_out'`), check-out opens in 2 h | masuk `done` detail contains "07.41"; next `log`; pulang `later` "Dibuka HH.MM"; `checkOutAt` set |
  | log sent, check-out not open yet | next `wait`, current `pulang` |
  | check-out open | pulang `open`, next `shelia` |
  | all done (`next_action` not `check_out`, log sent) | open 0, next `done`, current null |
  | Logbook connected, not sent | logbook duty present, total 4; after MH sent and Logbook not: next `log`, logbook `open` |
  | Logbook check failed | logbook `problem` "Status belum pasti" |
  | MH not connected | log `problem` "Belum terhubung", still counts open |
  | not logged in to Shelia | masuk `problem` "Perlu login", next `login`, open counts masuk and pulang |
  | logged in, `today` null | `ready: false` |
  | Saturday (`2026-12-19`) | rest `{ kind: 'weekend', label: 'Akhir pekan' }`, every not-done duty `rest` "Tidak perlu hari ini", open 0, next `rest` |
  | `2026-12-25` (in `holidays.ts`) and a weekday with `holiday: true` | rest kind `holiday`, label contains the holiday name / "Libur" |
  | Saturday with a check-in done | masuk `done` (a done duty stays done on a rest day) |
  | leave (`status: 'annual_leave'`) and izin (`'sick'`) | masuk and pulang `rest` "Cuti, tercatat di Shelia" / "Izin, tercatat di Shelia"; log `open`; rest kind `leave`; next `log`; open counts log (and Logbook when connected) |

- [ ] **Step 2: Run and see it fail** — `npx vitest run src/features/today/dayModel.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement `dayModel`.** Masuk done = `sheliaDone(today)` (from `SheliaCard.tsx`, move it into `dayModel.ts` and re-export from `SheliaCard.tsx`); pulang done = masuk done && `next_action !== 'check_out'` (same as `remindStatus`). `checkOutAt` = `Date.parse(last session .shift.check_out_start_at)`; pulang is `later` "Dibuka HH.MM" while `now < checkOutAt`, else `open`. Next order: rest (weekend/holiday) → login → masuk open → log/logbook open or problem → pulang open → pulang later (`wait`) → `done`. On a leave day the Shelia rows are `rest`. `total` excludes nothing; `open` counts `open` + `problem`. Times via `fmtTime` with `:` → `.`.
- [ ] **Step 4: Run and see it pass**, then `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(hari-ini): day model for duties, open count and next step`

---

### Task 2: Riwayat expects the log on leave days

**Files:** Modify `web-app/src/lib/riwayat.ts`, `web-app/src/lib/riwayat.test.ts`

- [ ] **Step 1: Failing test** `a cuti or izin weekday without a MagangHub log is belum_kirim` (today `restDay()` makes it not expected). Keep the existing test that weekends and holidays are not expected.
- [ ] **Step 2: Run** `npx vitest run src/lib/riwayat.test.ts`. Expected: FAIL.
- [ ] **Step 3:** In `restDay()` (or its caller), stop treating `cuti` / `izin` buckets as a rest day for the MagangHub expectation; `workDays` keeps counting them as work days for the log. Shelia's own bucket stays `cuti` / `izin`.
- [ ] **Step 4: Run** the file, then `npx vitest run`. Expected: PASS (update only tests that pinned the old leave rule, to the new rule).
- [ ] **Step 5: Commit** — `feat(riwayat): a leave day still expects the daily log, like Hari ini`

---

### Task 3: One sign-out event and the account menu

**Files:**
- Create: `web-app/src/components/AccountMenu.tsx`, `web-app/src/components/AccountMenu.test.tsx`
- Modify: `web-app/src/lib/maganghub.ts` (`signOutMh` dispatches), `web-app/src/lib/logbook.ts` (`clearLbAuth` dispatches), `features/maganghub/useMhToken.ts`, `features/maganghub/useLogbook.ts`, `features/maganghub/MagangHubCard.tsx`, `features/maganghub/LogbookRow.tsx`, `features/shelia/SheliaCard.tsx`, `components/AppShell.tsx`, `components/AppShell.test.tsx`, `components/ThemeToggle.tsx`

**Interfaces:**
- Produces: `export const SIGNED_OUT = 'phoenix:signed-out'` (in `lib/maganghub.ts`), event `CustomEvent<'maganghub' | 'logbook'>` on `window`; `<AccountMenu phone={boolean} />` (Dropdown on desktop, `Sheet side="bottom"` when `phone`).

- [ ] **Step 1: Failing tests** (`AccountMenu.test.tsx`, plus flip `AppShell.test.tsx` "the profile menu has no Keluar"):
  - `lists Shelia, MagangHub and Logbook with their state in words` (Terhubung / Belum terhubung / Kedaluwarsa from session token, `getMhToken` + `tokenExpiry`, `getLbAuth`).
  - `Keluar dari MagangHub removes only the MagangHub token and draft, tells the reminder, toasts` (`remindPlatforms({ maganghub: false })` called; `generate.settings` kept; toast "Keluar dari MagangHub").
  - `Keluar dari Logbook clears only logbook.auth`; `Keluar dari Shelia calls the session logout`.
  - `Hubungkan opens Hari ini on the log panel` (navigates to `/?do=log`; Shelia → `/`).
  - `Tema is a radio group Sistem, Terang, Gelap` that calls `setTheme`.
  - `Pengingat shows the Telegram state and, for an admin, the Libur hari ini switch` (moved from AppShell, same calls).
  - `present for a MagangHub-only user` (no Shelia token, MH token set).
  - Review Focus 4: `Keluar dari MagangHub on another page leaves Hari ini disconnected with an empty form` (render App at `/riwayat`, Keluar, navigate to `/`, expect MagangHub "Belum terhubung" and empty Aktivitas).
  - The cards no longer render a Keluar button (`SheliaCard`, `MagangHubCard`, `LogbookRow`).
- [ ] **Step 2: Run** `npx vitest run src/components/AccountMenu.test.tsx src/components/AppShell.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** `signOutMh()` and `clearLbAuth()` dispatch `SIGNED_OUT` with their system; `useMhToken` and `useLogbook` listen and reset their state; `MagangHubCard` listens for `'maganghub'` and resets `v`/`point` (today's Keluar handler body). Remove the three card Keluar buttons. `ThemeToggle` becomes two-state: Terang ↔ Gelap (from `system` it goes to the opposite of what shows). The menu replaces the header dropdown in `AppShell`.
- [ ] **Step 4: Run** the files, then `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(shell): account menu with Keluar per system, theme choice and reminders`

---

### Task 4: Shell: rail, badge, header, phone bar, titles and focus

**Files:**
- Create: `web-app/src/features/today/dayContext.tsx`
- Modify: `web-app/src/components/AppShell.tsx`, `web-app/src/components/AppShell.test.tsx`, `web-app/src/features/remind/TelegramFooter.tsx`

**Interfaces:**
- Produces: `DayProvider` (wraps the shell), `useDayOpen(): number | null`, `usePublishDayOpen(open: number | null): void` (sets on change, resets to null on unmount is NOT done: the badge stays while the user visits other pages).
- Consumes: `AccountMenu` (Task 3).

- [ ] **Step 1: Failing tests** in `AppShell.test.tsx`:
  - `the rail is flat: Hari ini, Riwayat, Log API, and Ubah Absen under Admin for a superadmin` (no "Absensi"/"Riwayat"/"Alat" group titles; "Absen" text gone).
  - `the badge shows the published open count and hides at 0 or null` (a test child calls `usePublishDayOpen(2)` → link "Hari ini" contains "2"; 0 → no badge).
  - `the tab title is "(2) Riwayat · Phoenix" and "Riwayat · Phoenix" at 0`.
  - `the first Tab stop is the skip link "Lompat ke isi utama" to #main`.
  - `a route change focuses the page h1; the first load does not`.
  - `below 768 px a bottom bar replaces the menu button` (matchMedia `(max-width: 767px)` true → `navigation` "Menu utama" inside the bottom bar, no "Buka menu" button).
  - `the header shows the WIB clock as HH.MM and no breadcrumb or date chip`.
- [ ] **Step 2: Run** `npx vitest run src/components/AppShell.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Rail items `[{to:'/',label:'Hari ini'},{to:'/riwayat',label:'Riwayat'},{to:'/log-api',label:'Log API'}]` + admin `{to:'/ubah-absen',label:'Ubah Absen'}` under an "Admin" label; badge pill `min-w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs` with `aria-label="N tugas terbuka"`; badge number change uses M3/roll (`animate-in zoom-in-95 duration-state`). Header: page name (from the item), clock (`useNow(30_000)` → `wib(now)` with `.`), `ThemeToggle`, avatar → `AccountMenu`. Phone (`max-width: 767px`, same matchMedia hook pattern as `sonner.tsx`): 52 px header (mark, "Phoenix", avatar), `<nav>` fixed bottom `h-16 pb-[env(safe-area-inset-bottom)] bg-sidebar` with icon + label items, active pill `bg-sidebar-accent`; main gets `pb-24`. Remove the hamburger and the rail `Sheet`. Tab title effect: `document.title = (open ? `(${open}) ` : '') + page + ' · Phoenix'`. Skip link `sr-only focus:not-sr-only` first in the shell, `main id="main" tabIndex={-1}`. On pathname change (not first render): `scrollTo(0,0)` and focus `main h1` (pages' h1 get `tabIndex={-1}`). Pages' h1 "Absen"/"Status absen hari ini" → "Hari ini".
- [ ] **Step 4: Run** the file, then `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(shell): flat rail with badge, clock header, phone bottom bar, titles and focus`

---

### Task 5: Hari ini: timeline and panel host

**Files:**
- Create: `web-app/src/features/today/Timeline.tsx`, `web-app/src/features/today/PanelHost.tsx`, `web-app/src/features/today/useNow.ts`
- Modify: `web-app/src/pages/Absen.tsx`, `web-app/src/pages/Absen.test.tsx`, `web-app/src/pages/Absen.day.test.tsx`, `web-app/src/features/shelia/SheliaCard.tsx`

**Interfaces:**
- Consumes: `dayModel`, `panelOf` (Task 1); `usePublishDayOpen` (Task 4); `useRemindMe().me?.holiday`.
- Produces: `<Timeline day onPick={(k: DutyKey) => void} />`; `<PanelHost show={Panel} panels={Record<Panel, ReactNode>} />` rendering every panel, inactive ones `hidden`, the active one in a `section aria-labelledby` with its h2 `tabIndex={-1}`; `useNow(ms): number`.

- [ ] **Step 1: Failing tests** (`Absen.test.tsx` rewritten; keep `remindStatus` tests):
  - `shows "Hari ini", the long date and "1 dari 3" with a 3-segment bar`.
  - `the timeline lists Masuk, Log harian, Pulang (and Logbook when connected) with state words`.
  - `the panel follows the next step: Shelia form before check-in, log form after`.
  - `a click on a timeline row opens that duty's panel and focuses its h2`.
  - Review Focus 2: `does not swap the panel while a field in it has focus` (focus Aktivitas, make `next` change by re-render with the log sent elsewhere → panel stays, focus stays).
  - `publishes the open count to the shell` (badge shows it); `on a rest day publishes null`.
  - `no "Muat ulang status" button and no card Keluar`.
  - `Absen.day.test.tsx` midnight tests keep passing (update selectors only).
- [ ] **Step 2: Run** `npx vitest run src/pages`. Expected: FAIL.
- [ ] **Step 3: Implement.** `AbsenDay` builds `DayInput` (Shelia from `useToday`, MH/LB from the `MagangHubCard` callbacks as today, `holiday` from `useRemindMe`), calls `dayModel`, keeps `remindStatus` → `extRemind` and `useRemindReport` unchanged. `shown = picked ?? day.next`; `picked` resets to null when `day.next` changes, except while `document.activeElement` is a field inside the shown panel (then `picked` = the shown panel). A user pick runs the swap inside `document.startViewTransition(() => flushSync(...))` when `canTransition()` (M1, `view-transition-name: hari-panel` on the host; old fades and rises 6 px, new rises 10 px; `--dur-fade` out, `--dur-enter` in, `--ease-out`), then focuses the panel h2. Desktop grid `lg:grid-cols-[minmax(260px,320px)_1fr]`; phone: timeline compact list above the panel. Panels: `login` → `<LoginPage />`, `shelia` → `<SheliaCard {...shelia} />` (remove its header row: title, pill, "Muat ulang status", Keluar; remove the `refreshing` greying), `log` → `<MagangHubCard … />`, `wait`/`done`/`rest` → placeholders until Task 7. Delete `TodayStatus`, `sheliaItem`, `mhItem`, `lbItem`, `goTo`. A polite `sr-only` live region says "<duty> <detail>. N dari M selesai." on each duty change.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(hari-ini): timeline and one panel from the day model`

---

### Task 6: Log harian panel: confirm view and per-site results

**Files:** Modify `web-app/src/features/maganghub/MagangHubCard.tsx`, `web-app/src/features/maganghub/MagangHubCard.test.tsx`, `web-app/src/features/maganghub/LocationPicker.tsx`

- [ ] **Step 1: Failing tests** (rewrite the dialog tests to the inline view):
  - `Kirim log shows the confirm view in place: date, Hadir, point, the three texts, the Logbook line, Kirim and Ubah` (no `role="dialog"`); `Ubah returns to the form with the texts kept`.
  - `after Kirim each site shows its result: MagangHub Terkirim 13.05, Logbook Terkirim`.
  - `MagangHub failed, Logbook sent: "MagangHub belum menerima log. Belum ada log hari ini di MagangHub, jadi aman dikirim ulang." and Kirim ulang ke MagangHub, which sends to MagangHub only` (no second Logbook send).
  - `MagangHub sent, Logbook failed: the Logbook result says Gagal with the reason and offers Kirim ulang ke Logbook` (existing `LogbookRow` resend).
  - `read-back failed: "Belum bisa memastikan log hari ini, jadi Phoenix belum mengirim. Ini mencegah log ganda." with Cek lagi`.
  - `not connected (no token, or no extension): the connect step shows above the form, the form and its draft stay visible, and Kirim log says why it cannot send` (today `MhConnectPanel` replaces the form; spec goal 11).
  - Existing send tests (read-back stops a duplicate, parallel start, draft removed on success) keep passing with the new selectors.
- [ ] **Step 2: Run** `npx vitest run src/features/maganghub/MagangHubCard.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Replace `Dialog` with a `confirming` view inside the card (same `dl` and texts). Keep `sendViaExtension`; add `only?: 'mh'` so the MagangHub retry skips the Logbook when it already sent. Results list (`aria-live="polite"`) per site with `CheckCircle2`/`XCircle` + `-ink` colours; a failure row carries its retry button (outline; the panel's single primary stays "Kirim"). Review Focus 1: `LocationPicker` takes `visible?: boolean` and calls `map.invalidateSize()` when it turns true; the card passes the panel's visibility (prop `visible` from `PanelHost`).
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(hari-ini): confirm and per-site results inside the log panel`

---

### Task 7: Wait, done and rest panels, the peak, and the reminder line

**Files:**
- Create: `web-app/src/features/today/StatePanels.tsx`, `web-app/src/features/today/StatePanels.test.tsx`
- Modify: `web-app/src/features/today/dayModel.ts` (+ `nextReminder`), `dayModel.test.ts`, `web-app/src/pages/Absen.tsx`, `web-app/src/features/today/dayContext.tsx` (+ reminder line), `web-app/src/features/remind/TelegramFooter.tsx`

**Interfaces:**
- Produces: `<WaitPanel at={number} now={number} />`, `<DonePanel peak={boolean} duties={Duty[]} />`, `<RestPanel rest={Day['rest']} nextWorkDay={string} />`; `nextReminder(s: { masuk: string; pulang: string; tutup?: string } | null, day: Day, now: number): { at: string; what: string } | null`; context adds `reminder: { tone: 'aktif' | 'sebagian' | 'diam'; text: string } | null`.

- [ ] **Step 1: Failing tests:**
  - `WaitPanel shows "Tinggal pulang", "Absen pulang dibuka 17.00" and the minutes left, and a ring at the right fraction`.
  - `DonePanel shows "Semua beres hari ini" with each duty's time`; Review Focus 5: `peak runs on the change to done, not on a finished load` (Absen: render a finished day → no `data-peak`; render open then finish → `data-peak` once; localStorage `hariini.peak` = date blocks a second run).
  - `RestPanel: "Akhir pekan. Tidak ada absen dan log hari ini." / "Libur nasional, <name>." and "Hari kerja berikutnya: Senin, 28 Desember"` (skips weekends and `holidays.ts`); `Cuti` rest uses "Cuti, tercatat di Shelia. Log harian tetap dikirim."
  - `nextReminder`: open masuk before `masuk` time → `{ at: '07.45', what: 'absen masuk' }` using the Chrome lead (masuk − 15 min); after check-in with pulang open later → pulang time; all done or rest → null.
  - Footer line: `Pengingat aktif · Berikutnya 17.00, absen pulang.` (extension present), `Pengingat sebagian · Telegram saja. Pasang ekstensi.` (no extension, Telegram on), `Pengingat diam · Semua tugas hari ini selesai.` / `· Libur: <name>.`; before Hari ini publishes: today's footer (Telegram link only).
- [ ] **Step 2: Run** `npx vitest run src/features/today`. Expected: FAIL.
- [ ] **Step 3: Implement.** Ring = SVG circle, `stroke-dashoffset` by the fraction of the wait elapsed since check-in, `transition-[stroke-dashoffset] duration-travel ease-out`. Peak (M9): `data-peak` triggers the prototype's completion animation (check draw + ring scale, `animate-in zoom-in-95 duration-enter ease-spring`), set only when `day.next` changes to `done` during this mount and `hariini.peak` ≠ date; then write the date. Hari ini publishes `reminder` with the schedule it already sends (`remindSchedule(shift)`), `useExtension().version` and `useRemindMe().me`; the rail footer shows the line above the Telegram link.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(hari-ini): wait, done and rest panels, completion peak, reminder line`

---

### Task 8: Freshness, offline and deep links

**Files:**
- Create: `web-app/src/features/today/useFreshness.ts`, `useFreshness.test.ts`
- Modify: `web-app/src/pages/Absen.tsx`, `Absen.test.tsx`, `web-app/src/features/maganghub/GenerateLog.tsx` (keep `?generate=1`)

**Interfaces:**
- Produces: `useFreshness(reload: () => void): { refreshing: boolean; online: boolean; backOnline: boolean }` — reload when `visibilitychange` → visible after ≥ 60 s hidden, and on `online`; `backOnline` true for 4 s after `online`.

- [ ] **Step 1: Failing tests:**
  - `reloads after 60 s hidden, not after 30 s` (fake timers + `document.visibilityState`).
  - `offline: banner "Tidak ada koneksi internet. Teks Anda tersimpan di browser ini. Absen dan kirim log menunggu koneksi." and Kirim and the check-in button disabled with that reason`; `online again: "Terhubung lagi. Status diperbarui." for 4 s and a reload; nothing sends`.
  - `refresh shows a 2 px bar on the panel and keeps the content usable` (no `inert`, no opacity change).
  - Deep links: `/?do=masuk` before check-in opens the Shelia panel and focuses its primary; `/?do=log` opens the log panel and focuses Aktivitas; `/?do=masuk` after check-in toasts "Masuk sudah tercatat 07.41" and focuses the h1; the parameter is removed (`history.replaceState`); `?generate=1` still starts Generate.
- [ ] **Step 2: Run** `npx vitest run src/features/today/useFreshness.test.ts src/pages/Absen.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** Reload = `shelia.reload()` + the card's `check()` and `lb.recheck()` (expose a `reloadKey` prop on `MagangHubCard` that re-runs them when it changes). Bar: `absolute inset-x-0 top-0 h-0.5 overflow-hidden` with `animate-progress-sweep`, shown after 400 ms of refreshing. Offline banner `bg-inverse text-inverse-foreground` above the grid (M4: `animate-in fade-in slide-in-from-top-1 duration-enter`). `?do=` read once on mount after the day is `ready`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** — `feat(hari-ini): refresh on focus, offline banner and ?do= deep links`

---

### Task 9: Motion pass, phone action bar, after screenshots and checks

**Files:** Modify `Timeline.tsx`, `SheliaCard.tsx`, `MagangHubCard.tsx`, `web-app/src/index.css` (view-transition names); output `/private/tmp/claude-501/s/120992341005/scratchpad/sh-after/`

- [ ] **Step 1: Failing test** `Timeline marks a duty that just finished with data-tick` (M2: row dot pops `zoom-in-50 duration-enter ease-spring`, check draws; progress segment fills `duration-travel`, 120 ms stagger via `style={{ transitionDelay }}`) and `the panel primary sits in a sticky action bar on a phone` (class `max-md:sticky max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))]` on the primary row in `SheliaCard` and `MagangHubCard`).
- [ ] **Step 2: Run** `npx vitest run src/features/today`. Expected: FAIL.
- [ ] **Step 3: Implement** M2, M3 (tone `transition-colors duration-state`), M4 notices, the sticky bar, and `::view-transition-old(hari-panel)` / `new(hari-panel)` keyframes in `index.css` (no `animation: none` under reduced motion beyond the global rule).
- [ ] **Step 4: Run** `npx vitest run && npm run build`. Expected: PASS, exit 0.
- [ ] **Step 5: Screenshots and Review Focus checks** (server on 3001; `dsshots.js` with `OUT` `sh-after`; extend `dscheck.js`): 16 shots; Review Focus 1 (open Log harian after Masuk, map tiles and pin centred), Review Focus 3 (390 × 844, log panel scrolled to the end: last field, sticky bar and bottom nav do not overlap; a toast at the top), keyboard pass (skip link first, h1 focus after a rail click, outlines not clipped), reduced motion (panel swap and peak show end states). Fix any finding test-first in its task's file.
- [ ] **Step 6: Commit** — `feat(hari-ini): motion, phone action bar` (and `fix(hari-ini): <finding>` for fixes).
