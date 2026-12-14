# Log API redesign — design

## Intent
Log API lists every call Phoenix makes to Shelia, MagangHub and the Logbook in this tab. Its main reader is the owner,
debugging a failure or helping an intern. Today failures are hard to find among up to 200 cards, a running call is
invisible, the detail can change while it is read, redaction is not visible, and "Salin" copies personal data.
Success: the owner finds the failed call at once, reads its cause, the calls before it and the JSON, and copies a safe
report to paste anywhere.

## Decisions by the owner
- Main reader: the owner, when debugging. Short explanations; the trail, the JSON and a safe report lead.
- Scope as played back ("nothing, go ahead"): action cards, detail, visible redaction, safe report, search and
  "Hanya gagal", live calls without jumps, phone detail view, undo for Bersihkan, useful empty states.
- Out: the long cause/effect/steps/button table and links from Hari ini to an entry (intern-facing).
- Approach: rebuild the page on the existing in-memory call log (`lib/apiLog.ts`), extended with pending entries.

## Sources
`docs/2026-12-14-ux-research-2/03-log-api.md`, `mock-log-api.html`; the design system on main. This document wins.

## Goals
1. **Pending entries:** `loggedFetch` writes the entry when the call starts (`status: 'pending'`) and updates the same
   id when it ends; the row shows "Menunggu" and the time so far. Nothing else about the store's callers changes.
2. **Action cards:** consecutive calls with the same action and started within 10 s of each other form one card
   (so two check-in tries a minute apart are two cards, and parallel page-load calls of one action stay together).
   The card header: outcome icon (failed if any call failed, running if any is pending), action, "n panggilan",
   total time, start time. Failed or running cards and the newest card are open; the rest fold to one line.
3. **Row:** title, status pill (icon + label + tint: OK, the HTTP code, "Gagal", "Menunggu"), duration; a failed row adds
   its one-line cause; then source, method (no colour) and a short path. Logbook rows show `Logbook · POST <action>`
   instead of the script URL; the detail shortens the script id to its first and last 4 characters.
4. **Detail:** the title, source and status; a one-line cause with the code (`explain()` keeps its rules, adds
   source-correct wording: MagangHub 401/403 "Token MagangHub tidak berlaku", Shelia 401 "Sesi Shelia berakhir",
   Logbook error "Logbook menolak: <message>", 429 "Terlalu banyak percobaan, tunggu N detik", 5xx "Server <sumber>
   bermasalah", no response "Tidak terhubung; belum pasti terkirim" for a POST); method, path, status, duration;
   "Sebelum panggilan ini" (the previous 3 calls with their gap in time); tabs Respons, Permintaan, Header (Respons
   first for a failure); the JSON; "Salin" (the shown body) and "Salin laporan".
5. **Default pick:** on open, the newest failed call in the newest action, else the newest call. After that the pick
   never changes by itself.
6. **Redaction:** the secret key list widens (add auth, bearer, credential, credentials, private_key, passwd,
   api_key, apikey, secret, session) and applies to header names too; text bodies are redacted by value pattern
   (`Bearer <token>`, JWT `eyJ…`). Each tab shows a lock count; above the JSON: "N nilai disembunyikan: <keys>.
   Phoenix menghapus nilai asli sebelum log disimpan."
7. **Salin laporan:** plain text (action, time, result, cause, method, path, status, duration, request, response) with
   a second masking pass: email `a•••@domain`, NIK to its last 4 digits, `lat`/`lng`/`latitude`/`longitude` to 2
   decimals, the script id shortened, `nama`/`full_name`/`Nama_Peserta` to initials. Toast "Laporan tersalin. PIN,
   token, email dan lokasi sudah disamarkan."
8. **Filters:** search over action, title, path, status, error code and message; `/` focuses it. Source segmented
   control (Semua, Shelia, MagangHub, Logbook). "Hanya gagal N" toggle whose count follows the source filter; with it on,
   a card shows only its failed rows. With any filter on: "N dari M panggilan · Hapus filter" in a polite live region.
9. **Live arrival:** at the top of the list, a new card appears in place; scrolled down or with a detail open, nothing
   moves and a "N panggilan baru" pill appears at the top of the list (a click scrolls up). The open detail never
   changes by itself.
10. **Phone (below 768 px):** the list only; a tap opens the detail as its own view with "Kembali ke daftar".
11. **Bersihkan:** clears with a 10 s undo toast. Empty states: no calls yet ("Belum ada panggilan di tab ini. Buka
    Hari ini, lalu kembali ke sini."), no match ("Tidak ada yang cocok. Hapus filter").
12. **A11y:** the selected row uses `aria-current`, not `aria-pressed`; the JSON `<pre>` is focusable for keyboard
    scrolling; one polite status line for filter results.

## Non-goals
The intern-facing explanation table with steps and buttons; links from Hari ini; persistence across tabs or reloads
(the log stays in memory); export formats beyond plain text.

## Anti-goals
A secret or personal value in "Salin laporan"; the detail or the scroll changing under the reader; a running call that
looks like a success.

## Approaches
1. **Rebuild on the existing store (chosen).** Every caller keeps `loggedFetch`; only the page and the store grow.
2. A new store and a new fetch wrapper — rejected: every caller changes.
3. Restyle only — rejected: pending calls, grouping and safe copy need store changes.

## Constraints
No new dependencies; Indonesian copy, no dashes, `HH.MM.SS` times in the list; existing tests keep passing (update
only tests that pin the replaced layout); verification by unit tests (store, grouping, redaction, report masking,
explain) and page tests (pick, filters, live pill, phone view, undo), plus Playwright mock screenshots.

## Builder's calls (settled after the builder check; the owner can override)
- **Open state is fixed per card:** set when a card first appears (failed, running or newest at that moment) and kept;
  a click on a card header toggles it and that choice stays. A running card that ends in a failure stays open; nothing
  folds by itself when a newer card arrives.
- **Grouping:** a call joins the card of the same action whose latest call started within 10 s before it (a chain),
  without needing to be next in the list, so interleaved page-load calls of one action stay in one card.
- **Secret keys:** the existing part-match rules stay; the new short words match the whole key only (auth, bearer,
  credential, credentials, private_key, passwd, api_key, apikey, secret, session), so `sessions` and `author` stay
  visible.
- **Masking for copies:** by key name (email, username, nik, nama, full_name, Nama_Peserta, lat, lng, latitude,
  longitude) and by value pattern (email shape, 16-digit NIK). Both "Salin" and "Salin laporan" copy masked text; the
  screen shows the stored (secret-redacted) JSON.
- **Pending calls:** after 30 s without an answer the row reads "Tidak ada jawaban" (status stays unknown; the cause
  says "belum pasti terkirim" for a POST). A call that ends after Bersihkan is dropped. Undo puts the cleared calls
  back, merged with newer ones by time, within the 200 cap.
- **A picked call that left the list** (filter, Bersihkan, cap): the detail says "Panggilan ini tidak ada di daftar"
  with "Pilih yang terbaru". When the page opens empty, the first call to arrive becomes the pick.
- **Phone detail view:** page state only (no URL); "Kembali ke daftar" restores the list scroll position.
- **explain():** a new `cause` field carries the source-correct one-liner; the existing `title`/`text` stay for current
  uses and tests. Cases outside the list fall back to the server message with the status ("Ditolak (401): <pesan>").

## Left to the builder
File layout; the exact pill colours; the pending timer cadence; how the "new calls" pill detects "at the top".
