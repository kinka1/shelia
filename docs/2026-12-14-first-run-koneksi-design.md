# First run + Koneksi — design

## Intent
New interns are joining. Today a new intern must find five places to set Phoenix up (the Shelia card, the MagangHub
card, the extension zip, the Generate gear, the Telegram link) with no order, no progress and no word on what is
optional. This step turns setup into one guided flow and adds one page that shows the health of every connection.

Success: a new intern opens Phoenix, logs in on a full page, follows "Siapkan Phoenix" through three required steps
(Shelia, Chrome extension, MagangHub) and three optional ones (Telegram, Generate, Logbook), sees each step confirmed
by a real check, and lands on Hari ini. Later, "Koneksi" shows what is healthy and offers one fix for what is not.

## Decisions by the owner
- Priority: new interns joining, so the guided first run comes first; Koneksi supports it.
- Scope as played back: full-page login, `/siapkan` checklist, extension step that survives Chrome's reload, Koneksi page.
- Generate checks: a simple "Cek" on save (does the token read the repo, does the key work). Expiry and balance
  warnings come later.
- Approach: one setup model, two pages that read it (below).

## Sources
`docs/2026-12-14-ux-research-2/05-first-run.md` (structure, screens, copy, health states, motion, accessibility) and
`mock-first-run.html`. The shell, Hari ini, the day model pattern, Timeline and PanelHost on main. Where this document
and the report differ, this document wins.

## Goals

### Setup model
1. A pure function turns real checks into six steps, each with a status and a detail, plus counts and the next step:
   | # | Step | Kind | Done when |
   |---|---|---|---|
   | 1 | Masuk ke Shelia | Wajib | a Shelia session exists |
   | 2 | Ekstensi Chrome | Wajib | the extension answers `hello` |
   | 3 | MagangHub | Wajib | a MagangHub token exists and has not expired or been rejected |
   | 4 | Channel Telegram | Disarankan | the intern answered "Sudah gabung" (Phoenix cannot see channel members) |
   | 5 | Generate dari commit | Disarankan | Generate settings are saved (repos and key) |
   | 6 | Logbook | Opsional | connected, or "Tidak pakai" chosen |
   A skipped optional step counts as settled. Phoenix stores only the skips and the Telegram answer (one localStorage
   key); everything else is read from the real state each time.
2. Health per connection (used by Koneksi): Terhubung (green check), Segera berakhir (amber clock: MagangHub token
   expires within 60 minutes), Perlu tindakan (red alert: Shelia session expired, MagangHub rejected or expired,
   Logbook check failed with a PIN error, the extension stopped answering after it worked in this session), Belum
   diatur (grey dashed). A network failure is never red: "Belum bisa dicek · Cek lagi" in amber.

### Login (`/masuk`)
3. A full page (no rail) for anyone without a Shelia session on first open: a short panel saying what Phoenix does
   and "Langkah 1 dari 3 yang wajib", then NIK (`inputmode="numeric"`, `autocomplete="username"`) and password
   (`current-password`, a Tampilkan toggle), "Masuk dan lanjutkan", and the trust line "Password hanya dipakai untuk
   masuk. Phoenix menyimpan sesi Shelia di browser ini, bukan password Anda."
4. States: field errors under the field; a wrong password says so under the password; "Coba lagi dalam N dtk"
   counting down from `retryAfter`; session expired keeps the NIK filled. After login: `/siapkan` while a required
   step is open, otherwise where the user was going.
5. A MagangHub-only user (no Shelia) can still reach the app: "Lewati, saya hanya pakai MagangHub" goes to `/siapkan`
   with step 1 skipped. (Builder's call; the shell already supports a user without Shelia.)

### Siapkan Phoenix (`/siapkan`)
6. Layout like Hari ini: header "Siapkan Phoenix", "N dari 3 wajib" with a segmented bar; the step list on the left
   (done rows show the time and the result as proof, for example "09.02 · Ayu Pratiwi"); one step panel on the right.
   On a phone: the list, then the panel.
7. Step panels reuse existing code, moved, not rewritten:
   - Shelia: the login form (for a session that expired after first run).
   - Extension: the three install cards (Unduh dan ekstrak, Buka `chrome://extensions` [Salin], Developer mode lalu
     Load unpacked), the notes "Simpan foldernya, jangan dihapus" and "Developer mode harus tetap menyala", and a
     detector "Menunggu ekstensi terpasang" (polling `hello`, two rings, a hint after 90 s). Before the download link,
     Phoenix writes `sessionStorage['setup.resume'] = 'ext'`; after Chrome reloads the tab, the page reopens on this
     step, shows "Terdeteksi", and the MagangHub step starts by itself (`extToken(false)`, then `extToken(true)` only
     if that fails). On a phone or a browser that is not Chrome: "Pasang dari Chrome di laptop" with "Salin link".
   - MagangHub: today's connect step (`MhConnect`), automatic after the extension is detected.
   - Telegram: the reason line, "Buka di Telegram" and "Salin link" (from `remindMe().invite`), then, when the tab is
     visible again, "Sudah gabung?" [Ya, sudah] [Nanti]. Without an invite: the step is hidden.
   - Generate: today's Generate settings form, with "Cek" on save (the repo token can read the repo; the DeepSeek key
     answers). "Lewati".
   - Logbook: the connect form as one dialog-free panel: email, a 6-digit PIN as one input (`maxlength=6`,
     `inputmode="numeric"`, `current-password`, Tampilkan PIN), the check runs by itself after the 6th digit,
     "Hubungkan Logbook", and "Saya tidak pakai Logbook". Trust line: "Disimpan hanya di browser ini. Dikirim langsung
     ke situs Logbook."
8. After the three required steps: a calm banner "Yang wajib sudah lengkap · Buka Hari ini" (one sheen on the
   button, no confetti). The optional steps stay available.
9. Rail item "Siapkan Phoenix" with a count of open steps, above "Hari ini", shown until every step is done or
   skipped. While a required step is open, Hari ini shows one card in place of its panels: "Siapkan Phoenix dulu ·
   N dari 3 wajib · Lanjutkan" (the timeline stays visible).

### Koneksi (`/koneksi`)
10. One row per connection in a fixed order (Shelia, Ekstensi Chrome, MagangHub, Telegram, Generate, Logbook): a
    tile, the purpose in one line, a health pill (label, icon, tint), a detail line (who, until when, last check) and
    one fix button (Masuk lagi, Pasang ekstensi, Sambungkan lagi, Buka channel, Atur, Hubungkan / PIN baru). Header:
    "N dari 6 sehat" and a button for the first broken item. A side card "Disimpan di mana?" with the trust copy
    from report 05 §3.4 ("hanya di browser ini", what goes to the AI, "Tidak dienkripsi. Pakai Phoenix di laptop
    sendiri.").
11. Each row's "⋯" menu has "Putuskan" (the same per-system sign-out as the account menu) with a 10 s undo toast
    (the value is kept in memory and restored on Batalkan). "Keluar dan hapus semua" at the page end is the only
    confirm dialog: it lists what it deletes, says the accounts themselves do not change, and starts focus on "Batal".
12. The account menu gets a "Koneksi" link and a red dot on the avatar while any connection needs action.

### Motion and accessibility
13. Step done: dot pop, check draw, segment fill, count roll (the M2 pattern). Next step: the panel view transition
    with focus on its heading. Waiting: two rings, 1.2 s apart. Found: the tile turns green with a pop; the MagangHub
    step starts 400 ms later. Health change: the pill cross-fades; rows never move. Reduced motion: end states.
14. The checklist is an `<ol>`; statuses are words, not only colour; one polite live sentence ("Ekstensi
    terpasang") once, not on every poll. Focus goes to the Siapkan h1 after login and to the next step's heading
    after a step. Fields use `aria-invalid` / `aria-describedby`; paste works everywhere.

## Non-goals
- Repo token expiry and DeepSeek balance warnings (Segera berakhir for repos, "Saldo habis"): later.
- Moving secrets into the extension's storage; encryption.
- A Shelia reset-password link (no known route).
- Filling the Logbook email from the Cloudflare Access email (not known to be the same).
- Changes to the extension, the reminder service or Telegram copy.

## Anti-goals
- A step marked done without a real check behind it.
- A wizard or dialog that blocks the app.
- Losing a draft, a token or a setting through setup, Putuskan or a reload.
- Two filled primary buttons on one screen.

## Approaches
1. **One setup model, two pages that read it (chosen).** Same pattern as the Hari ini day model; Koneksi gets health
   from the same function; step panels reuse existing connect code.
2. Setup rows inside the Hari ini timeline — rejected: mixes one-time setup with daily duties and leaves no place for
   connection health.
3. A wizard dialog — rejected: blocks the app, people skip tours, and it cannot survive the Chrome reload during the
   extension install.

## Constraints
- No new dependencies. Copy in Indonesian, no dashes in UI text, `HH.MM` times.
- Each Keluar or Putuskan removes only its own data (existing rule).
- Existing tests keep passing; tests that assert moved parts change to the new structure, not weaker.
- Verification: unit tests for the setup model (every step state and health state), component tests for the pages,
  the resume after reload, Putuskan undo and the confirm dialog; Playwright mock screenshots at 1440 and 390 px.

## Builder's calls (settled after the builder check; the owner can override)
- **The setup gate is for the first run only.** A flag `setup.done` is stored once the three required steps have
  been done in this browser. Before that: `/masuk` for no Shelia session, the "Siapkan Phoenix" rail count, and the
  Hari ini setup card. After that, a later break (an expired Shelia session or MagangHub token, the extension
  stopped) never brings the gate back: Hari ini handles it inline as today (login panel, connect step in the log
  panel), Koneksi shows it as "Perlu tindakan", and the avatar gets the red dot. The rail item stays only while an
  optional step is neither done nor skipped, and then becomes "Koneksi" in the rail footer area.
- **Phone or a browser that is not Chrome:** the extension and MagangHub steps show "Di laptop" and count as settled
  for that device, so phone check-in is never blocked. The Hari ini setup card replaces only the panels that depend
  on an open step (the Shelia panel stays usable when only the extension or MagangHub is open).
- **No skip for MagangHub.** The daily log is part of every intern's duty; only Shelia can be skipped (goal 5).
- **The connect controls stay on Hari ini.** Siapkan and Koneksi reuse the same components (`LoginPage`,
  `MhConnectPanel`, the Logbook connect form, the Generate settings form); nothing is removed from Hari ini. The
  Logbook form becomes a shared component with the 6-digit PIN rules (goal 7), used by the Hari ini dialog too.
- **Putuskan per row:** MagangHub and Logbook: removes the value, keeps it in memory 10 s, "Batalkan" restores it
  (and tells the reminder service again for MagangHub). Shelia: "Keluar dari Shelia" with no undo, because the
  server session ends (as in the account menu). Generate: "Hapus pengaturan" with a 10 s undo. Telegram: "Tandai
  belum gabung". The extension row has no Putuskan (it is removed in Chrome); its fix explains how.
- **Generate "Cek":** the settings save either way. A failed check (the token cannot read the repo, the key is
  rejected) keeps the step open and shows "Perlu tindakan" with the reason. A network failure saves and marks the
  step done with "Belum bisa dicek · Cek lagi".
- **"N dari M sehat":** M counts only the rows that apply: a hidden Telegram row (no invite) and an optional step
  marked "Tidak pakai" are left out. "Belum bisa dicek" is not counted as healthy. The header button opens the first
  row that needs action, in the fixed row order.
- **Smaller:** every Logbook `status: 'error'` reply on connect counts as a wrong PIN. Koneksi checks the extension
  with its own `hello` when the page opens and on "Cek lagi"; a missing answer after it worked earlier in the session
  is "Perlu tindakan", and this never reopens the setup gate.

## Left to the builder
- File layout (expected `features/setup/`), how the step panels split existing code.
- How the rail count and the red dot get the model (the day context pattern is expected).
- The exact "Cek" calls for a repo token (GitLab and GitHub read endpoints already used by `gitCommits.ts`) and the
  DeepSeek key (a cheap call; `/user/balance` is free).
- Icons and the detector animation details.
