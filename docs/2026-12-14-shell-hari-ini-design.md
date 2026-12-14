# Shell + Hari ini redesign — design

## Intent
Phoenix is the intern's daily attendance hub: Shelia check-in and check-out, the MagangHub daily log, and (for some
interns) the company Logbook. This step rebuilds the frame around every page (rail, header, account menu, phone
navigation) and the Hari ini page in the approved direction: the admin-panel family look plus the A+ prototype
(`docs/2026-12-14-ux-research-2/prototype-hari-ini.html`). The goal: each day costs fewer clicks and less thought,
and no duty is missed. The page always says what is done, what is next, and offers one button for the next step.

Success: an intern opens Phoenix, sees today's duties as a timeline and one next-step panel, completes each duty
from that panel, and sees per-site send results with a retry for only the failed site. The rail badge and the tab
title show the open duties on every page. On a phone the same works with a bottom bar.

## Decisions by the owner
- Direction: admin-panel family look + A+ prototype with its motion ("overkill animations, simplicity as the goal").
- Redesign order: bugs (done), design system foundation (done, on main), **this step**, first run + Koneksi, Riwayat, Log API, Ubah Absen.
- Scope: option A, the web app only. Chrome notification and Telegram copy (report 07 §4–5) are a later, separate step.
- Approach: one day model, with today's flows moved into panels (below).
- Leave or sick days (Shelia status cuti, izin, sakit): the Shelia duties rest, but the MagangHub log is still a duty, sent with status "Hadir" as today.
- Riwayat changes in this step to match: on cuti and izin days a missing MagangHub log counts as "belum kirim" (one rule in `lib/riwayat.ts`, with its test).
- "Kirim log" keeps its review step, but as a confirm view inside the Log harian panel, not a dialog: date, location, the three texts and the Logbook line, then "Kirim" and "Ubah". Sending stays two clicks.

## Sources
- `docs/2026-12-14-ux-research-2/01-hari-ini.md` (states, copy, motion codes M1–M9, accessibility) and
  `07-shell-notifications.md` §3 (shell), §6 (motion), §7 (accessibility). Mockups: `mock-hari-ini.html`, `mock-shell.html`.
- The design system on main: tokens, `text-label`, motion tokens (`--dur-*`, `--ease-*`), focus rules,
  `canTransition()` in `lib/theme.ts`, the circular theme reveal.
- Where this document and the reports differ, this document wins.

## Goals

### Shell (every page)
1. **Rail:** a flat list "Hari ini", "Riwayat", "Log API", then an "Admin" label and "Ubah Absen" (superadmin only).
   "Absen" becomes "Hari ini" everywhere (rail, h1, tab title). The route stays `/`.
2. **Badge:** the number of open duties today on the "Hari ini" item. Hidden when it is 0, on rest days, and until
   the day model has loaded once in this session (no badge on a first visit to another page).
3. **Rail footer:** the reminder line from report 07 §3.1 (Pengingat aktif / sebagian / diam, with the next reminder
   time and the Telegram channel link that the footer shows today).
4. **Header:** the page name, a clock (WIB, `HH.MM`), the theme button and the avatar. Remove the breadcrumb and the
   date chip. The theme button has two states (Terang and Gelap) and keeps the circular reveal; "Sistem" moves into
   the account menu as a radio group (Sistem, Terang, Gelap).
5. **Account menu** (always present, also for a MagangHub-only user): name and details, then "Akun terhubung" with one
   row per system (Shelia, MagangHub, Logbook): state in words and "Keluar dari Shelia" / "… MagangHub" /
   "… Logbook", or "Hubungkan" when not connected. Each Keluar keeps today's behaviour (each removes only its own
   data) and shows a toast. Then "Pengingat" (the rows the footer area shows today, plus the admin "Libur hari ini"
   switch where it exists now) and "Tema". The Keluar buttons inside the Shelia, MagangHub and Logbook cards are
   removed. The test that forbids Keluar in the menu flips.
6. **Phone (below 768 px):** a 52 px header (mark, "Phoenix", avatar) and a bottom bar in the rail colour with 3 items
   (4 for superadmin), icon and label, 64 px plus `env(safe-area-inset-bottom)`, badge on Hari ini. The hamburger
   and the rail sheet go. The account menu opens as a bottom sheet.
7. **Titles and focus:** tab title `(N) <page> · Phoenix` (no count at 0). A skip link "Lompat ke isi utama" is the
   first Tab stop. On a route change, scroll to top and focus the page h1 (`tabIndex={-1}`); not on first load.

### Hari ini
8. **Layout:** header row "Hari ini", the long date, and "N dari M" with a segmented progress bar. Below it, two
   columns on desktop: the timeline (left) and one panel (right). On a phone: progress, the timeline as a compact
   list, then the panel, with the panel's primary button in a sticky bottom action bar above the nav bar.
9. **Duties (timeline rows):** Masuk, Log harian (MagangHub), Logbook (only when connected in this browser), Pulang.
   Each row: label, time or state in words, an icon and a tint (done, current, waiting, problem, rest). The current
   row is marked. A problem row says what is wrong in a few words.
10. **Day model:** one pure function computes the duties, the open count and the next step from Shelia's today
    status (and login state), MagangHub (connected, sent time), Logbook (connected, sent, check failed), the WIB date
    and the time. The timeline, the panel choice, the rail badge, the tab title and `?do=` all read this result, so
    they never disagree. It replaces `sheliaItem`, `mhItem`, `lbItem` and `TodayStatus`. It keeps feeding the
    extension reminder (`remindStatus`) and the Telegram report (`useRemindReport`) with the same flags as today.
11. **Panels (one at a time):**
    - Login: the Shelia login when there is no Shelia session (today's `LoginPage` content).
    - Absen masuk / Absen pulang: today's check-in and check-out flow from `SheliaCard` (shift, reason, camera,
      face check, bypass, outside-area and missed-check-out notes), moved into the panel. The code moves; it is not
      rewritten.
    - Log harian: today's MagangHub form with Generate and the Logbook line, from `MagangHubCard` and `LogbookRow`,
      moved into the panel. When MagangHub is not connected, the connect step shows inside the panel and the form
      stays visible (no draft is lost).
    - Tinggal pulang: the wait panel from the prototype (check-out opens at …, a ring, minutes left) when only
      Pulang is open and it is not open yet.
    - Semua beres: the completion card, with the peak motion once per day (never on reload of a finished day).
    - Rest: weekend or holiday ("Akhir pekan. Tidak ada absen dan log hari ini." / "Libur nasional, <name>."), with
      the next work day. Holidays come from `lib/holidays.ts` (already in the app).
    The user can open another duty's panel from its timeline row (for example the log before check-in).
12. **Send results on the page:** "Kirim log" opens the confirm view in the panel (see the owner's decisions); after "Kirim", each site (MagangHub, Logbook) shows its own result inside the
    panel: sending, sent with time, or failed with the reason and what is safe ("Belum ada log hari ini di
    MagangHub, jadi aman dikirim ulang."), and a retry for only the failed site. No result dialog. Today's send
    logic stays: read-back before each save, parallel sends, the existing duplicate protection.
13. **Freshness:** reload the day when the tab gets focus after 60 s or more hidden (a 2 px bar sweeps across the card
    top; content stays usable). Remove "Muat ulang status". Keep the midnight rollover (`useWibDate`, keyed day).
14. **Offline:** `online` / `offline` events. Offline: a banner "Tidak ada koneksi internet. Teks Anda tersimpan di
    browser ini. Absen dan kirim log menunggu koneksi." and the send and check-in buttons disabled with that reason.
    Back online: a short banner "Terhubung lagi. Status diperbarui." and a reload. Nothing sends by itself.
15. **Deep links:** `/?do=masuk`, `/?do=pulang`, `/?do=log` open that panel and focus its primary control; if the duty
    is done, a toast says so ("Masuk sudah tercatat 07.41") and focus goes to the h1. `?generate=1` keeps working.
    The parameter is removed with `history.replaceState`.
16. **Motion** (codes from report 01 §4, using the motion tokens): M1 panel swap (view transition on the panel only),
    M2 row tick and progress fill, M3 tone shift, M4 notice in and out, M8 refresh bar, M9 completion peak. Errors use
    only M3 and M4. Reduced motion: end states at once, as the global rule already does.
17. **Accessibility:** after a panel swap that the user caused, focus the panel h2 (`tabIndex={-1}`); never move focus
    while the user types. One polite live sentence per change ("Masuk tercatat 08.02. 1 dari 4 selesai.").
    `role="alert"` only for an error from the user's own action. Times in `<time dateTime>`.

## Non-goals
- Chrome notification and Telegram copy, schedules and buttons (report 07 §4–5): a later step. The `?do=` links are
  built now so that step only adds them to the messages.
- The first-run checklist ("Siapkan Phoenix") and the Koneksi page: step 4. Until then, setup works as today inside
  the panels (login, connect MagangHub, install extension, connect Logbook).
- New check-in edge states that need new copy or server data (rate-limit countdown, reason chips "Terakhir dipakai",
  last-shift memory, face-not-enrolled detection, camera-denied guidance) and new Generate states (report 01 C1, C2,
  C4): later. Existing notes move into the panel as they are.
- The month mini-calendar from the prototype: it belongs to the Riwayat redesign.
- Holidays from the MagangHub `/holidays` endpoint, and "Buka absen tetap" on holidays.
- Command menu, letter shortcuts, the extension, the reminder service.

## Anti-goals
- A behaviour change in sending: no lost draft, no duplicate log, no send without the read-back, no change to what
  each Keluar removes.
- Yesterday's state or text shown as today's (the midnight rules from the bug batch stay).
- More than one filled primary button on the screen.
- Motion that blocks input, or hides an end state under reduced motion.
- Any colour pair below AA (the token test and class guards stay green).

## Approaches
1. **One day model, today's flows moved into panels (chosen).** A pure function drives every view of the day;
   the tested check-in and send code moves into panels unchanged. Cost: a careful refactor of `Absen.tsx`,
   `SheliaCard`, `MagangHubCard` and `LogbookRow`.
2. Rebuild from the prototype markup — rejected: it re-implements check-in, sending and duplicate protection, where
   most past bugs were.
3. Restyle only (cards stay, a timeline strip on top) — rejected: not the approved layout; loses "one next step".

## Constraints
- No new dependencies. React 19, react-router 7 with `BrowserRouter`, Tailwind 3.4, shadcn/ui, sonner 2.
- Copy in Indonesian, no dashes in UI text, times as `HH.MM` in new copy.
- Existing tests keep passing, except tests that assert the removed card Keluar buttons, the old status card, the
  breadcrumb or the hamburger; those change to the new structure, not weaker.
- Verification: unit tests for the day model (every state in goals 9–11 and rest/leave days), component tests for
  the panels, shell and deep links, and the Playwright mock screenshots (script kept in `.playwright-mcp/`) at 1440
  and 390 px, light and dark.

## Builder's calls (settled after the builder check; the owner can override)
- **No Shelia session:** Masuk and Pulang show "Perlu login" and count as open, as today; the Login panel is the
  next step. The intern can still open the Log harian panel from its row.
- **Rest days are soft:** a weekend, a `lib/holidays.ts` date, or the admin "Libur hari ini" switch (`remindMe().holiday`,
  when the reminder service answers) gives the Rest panel, no badge and the rows in the rest tint. The rows still open
  the Masuk and Log harian panels, for a Saturday shift or work on a cuti bersama day. A check-in or a sent log on a
  rest day shows as done.
- **Leave detection:** the leave values that `lib/riwayat.ts` already knows (`leave`, `annual_leave` = cuti;
  `day_off`, `permission`, `sick` = izin) in the today `status`; any other value is a work day. Logbook stays a duty on
  leave days, like the MagangHub log.
- **Next reminder time:** computed in the app from the schedule Phoenix already sends to the extension
  (`remindSchedule`: check-in start and end, check-out start and end) and the fixed Telegram post times. No extension
  or server change. Before Hari ini has loaded in the session, and when the reminder service does not answer, the
  footer shows what it shows today.

## Left to the builder
- File layout (for example `features/today/dayModel.ts`, `Timeline.tsx`, panels) and how the panels split the code of
  `SheliaCard` and `MagangHubCard`.
- How the day model result reaches the shell (a small context set by Hari ini is the expected way).
- The exact icons, the clock update cadence, and the view-transition names.
- The order of build phases (expected: shell, then day model and timeline, then panels, then states and motion).
