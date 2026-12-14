# 01 · Hari ini: every state in the A+ direction

Scope: the Absen page (`pages/Absen.tsx`, `features/shelia/*`, `features/maganghub/*`, `lib/shelia.ts`, `lib/dailyLog.ts`). For the error copy, I also read `lib/logbook.ts`, `lib/extension.ts`, `lib/gitCommits.ts` and `lib/generateLog.ts`. The base is the approved prototype. I did not change the repo. Mockup: `mock-hari-ini.html` (8 frames at 1440 px, 1 phone frame at 390 px).

## 0. Five rules for every state

1. The left timeline shows each duty as label + icon + tint. The right panel shows the one next step.
2. One filled blue button per screen: the action that moves the day forward. A rest day has none.
3. A problem shows where it happens: in its row and in the panel. A toast never carries an error alone.
4. Each error tells what happened, what is safe, and the next action. Raw server text goes into "Detail dari Shelia" or "Detail dari MagangHub".
5. A blocker never hides the draft. It replaces only the part that it blocks. A short field does not disable "Kirim". A click on "Kirim" focuses the first problem ([GOV.UK](https://design-system.service.gov.uk/components/button/): avoid disabled buttons). Exception: offline, where the button is disabled and the reason shows next to it.

## 1. State table

"Today" is what the code does now. M1 to M9 are the motion codes in section 4.

### A. Setup and connections

| # | State (today) | What the user sees, with copy | Primary | Motion |
|---|---|---|---|---|
| A1 | First visit (3 setups at the same time) | Panel "Siapkan Phoenix": Shelia, MagangHub ("Wajib"), Draf otomatis, Logbook ("Opsional"). Only the first open row expands. Rows tell the need: "Perlu login Shelia". Empty month card: "Hari kerja lengkap muncul di sini setelah Shelia terhubung." | Masuk ke Shelia | M2, M4, M1 |
| A2 | Shelia session expired (LoginPage) | Masuk row warn: "Perlu login ulang". Inline login: "Sesi Shelia berakhir. Login lagi, lalu kamera langsung menyala." | Masuk | M3, M1 |
| A3 | MagangHub not connected (form replaced) | Form stays. MagangHub card warn: "Belum terhubung. Token diambil dari situs MagangHub." | Hubungkan | M3 |
| A4 | Extension missing (form replaced) | Card: "Ekstensi Chrome belum terpasang." Steps open in a small dialog. The card changes to "Siap" after the install. | Pasang ekstensi | M3 |
| A4b | Phone (install steps, a dead end) | Log row: "Kirim dari Chrome di komputer. Ekstensi tidak jalan di ponsel." | None | none |
| A5 | Token expired (one silent renew per load) | Renew on focus and before a send. If that fails: "Token habis jam 15.10. Login di tab MagangHub, lalu kembali. Draf tetap aman." | Hubungkan lagi | M3 |
| A6 | Generate not set up (12 px "Belum diatur") | Stage strip: "Phoenix bisa menulis draf dari commit hari ini. Atur sekali: repo, token baca, API key." Fields stay open. | Atur draf otomatis | M4 |
| A7 | Logbook not connected (most interns) | No Logbook row; progress counts 3. Dashed card: "Logbook tidak dipakai. Hubungkan kalau kantor memintanya." Never blue. | None | none |
| A8 | Logbook check failed or PIN changed | Row: "Status belum pasti". "PIN Logbook berubah? Hubungkan lagi dengan PIN baru." Email stays. | Cek lagi | M3 |

### B. Check-in and check-out (inside the camera panel)

| # | State (today) | What the user sees, with copy | Primary | Motion |
|---|---|---|---|---|
| B1 | Outside area, allowed (amber subtitle) | Lokasi tile warn: "Di luar area, 340 m". "Site ini menerima absen dari luar area, tetapi HR ikut memeriksa." | Ambil foto dan check-in | M3 |
| B2 | Outside area, blocked (red note) | Lokasi tile fail, camera off: "Shelia menolak absen dari luar area site ini (1,2 km). Hubungi HR." | Cek lagi | M3 |
| B3 | Late, reason required (error after submit) | Row warn: "Terlambat 12 menit, alasan wajib". "Alasan terlambat" above the camera button, "0 / 10", chips "Terakhir dipakai". | Ambil foto dan check-in (focuses Alasan) | M3, M5 |
| B4 | Face not enrolled (red note) | Camera area: "Foto wajah belum ada di HRIS. Perbarui foto profil di HRIS, lalu kembali ke sini." | Cek lagi | M1 |
| B5 | Face mismatch (text below form) | Oval turns amber: "Wajah belum cocok. Sisa 2 percobaan. Hadapkan wajah ke cahaya." | Ambil foto lagi | M3 |
| B6 | Bypass after 3 fails ("Check-in (HR review)") | "Absen tetap bisa dikirim dengan foto ini. HR memeriksanya nanti. Berlaku sampai 08.23." | Kirim untuk diperiksa HR | M3 |
| B7 | Missed check-out yesterday (raw ISO date) | Warn note: "Jumat, 11 Desember belum check-out dan sudah lewat batas. Ajukan koreksi." The link opens Ubah Absen. Calendar cell "!". | Ambil foto dan check-in | M4 |
| B8 | Several shifts (empty select each day) | Segmented buttons, last shift selected: "Sama dengan kemarin". | Ambil foto dan check-in | none |
| B9 | Camera denied (browser error name) | "Izin kamera ditolak. Klik ikon kamera di address bar, pilih Izinkan, lalu Coba lagi." | Coba lagi | M1 |
| B10 | Check-out not open (server rejects) | Prototype wait panel: "Tinggal pulang", ring, "18 m lagi". | None | ring |
| B11 | Rate limit (plain text) | Button counts down: "Coba lagi dalam 24 dtk". | That button | roll |

### C. Daily log and the two destinations

| # | State (today) | What the user sees, with copy | Primary | Motion |
|---|---|---|---|---|
| C1 | No commits (red line) | Warn strip: "Belum ada commit hari ini di 2 repo. Tulis sendiri, atau buat draf dari commit kemarin." Other authors: "Ada 5 commit hari ini, tetapi bukan dari akun Anda." | Kirim | M4 |
| C2 | AI error (red line) | Fail strip: "DeepSeek sedang sibuk. Teks Anda tidak berubah." Or "Saldo DeepSeek habis." | Coba lagi | M3 |
| C3 | Field under 100 (Kirim disabled) | Muted counter while typing. After blur or a click: amber "84 / 100, kurang 16" and "Belum bisa kirim: Kendala kurang 16 karakter". | Kirim (focuses Kendala) | M5 |
| C4 | Edited drafts (no marker, 4 s undo) | "Draf AI" changes to "Diubah". "Buat ulang" over an edit gives 10 s: "Teks diganti. Batalkan". | Kirim | M3 |
| C5 | Read-back failed | "Belum bisa memastikan log hari ini, jadi Phoenix belum mengirim. Ini mencegah log ganda." | Cek lagi | M3 |
| C6 | MagangHub failed, Logbook sent (in a dialog) | Log row fail, Logbook row done. "MagangHub belum menerima log. Belum ada log hari ini di MagangHub, jadi aman dikirim ulang." Aktivitas tag: "Sudah di Logbook". | Kirim ulang ke MagangHub | M7 |
| C7 | MagangHub sent, Logbook failed (4 s toast) | Sent texts stay, read-only. "Gagal: Logbook terlalu lama menjawab. Teks Aktivitas yang sama dikirim ulang." | Kirim ulang ke Logbook | M7 |
| C8 | Both failed | Each card shows its own reason. One button retries both, Logbook first. | Kirim ulang ke keduanya | M7 |
| C9 | Sent from another device (toast) | Sent view: "Sudah terkirim jam 13.05 dari perangkat lain." If a draft differs: "Draf di browser ini tidak dikirim. Hapus draf". | None | M1, M2 |

### D. Day context and layout

| # | State (today) | What the user sees, with copy | Primary | Motion |
|---|---|---|---|---|
| D1 | Weekend (no state) | Rest panel: "Akhir pekan. Tidak ada absen dan log hari ini." Rows dashed: "Tidak perlu hari ini". Rail: "Pengingat diam". | None | M1 |
| D2 | Public holiday (alarm still fires) | "Libur nasional, Hari Raya Natal". "Senin, 28 Desember: absen masuk dibuka 07.30." Source: MagangHub holidays. | None | M1 |
| D3 | Leave or sick (no state) | Shelia rows: "Cuti, tercatat di Shelia". The log row is an open question (section 7). | None | M1 |
| D4 | Offline (error after an action) | Dark banner: "Tidak ada koneksi internet. Teks Anda tersimpan di browser ini. Absen dan kirim log menunggu koneksi." Retry countdown. Buttons: "Butuh koneksi". | Coba sekarang | M4 |
| D5 | Back online | Green banner: "Terhubung lagi. Status diperbarui." Closes after 4 s. Nothing sends by itself. | None | M3, M8 |
| D6 | Tab open overnight (G1, G2) | "Hari sudah berganti. Halaman diperbarui untuk Selasa, 15 Desember." Old draft: "Log Senin tidak terkirim. MagangHub hanya menerima log hari ini. Salin teks Senin". | Ambil foto dan check-in | M6 |
| D7 | Tab open for hours | Silent reload on focus. Card foot: "Diperbarui 10.42". | unchanged | M8 |
| E1 | Phone 390 px (header overflow) | One column: progress, mini stepper, next-step card, "Nanti hari ini". Sticky 48 px bottom bar with the primary. | Next step | M1 |

## 2. Gaps found in the code

- **G1 (H). An overnight tab can offer yesterday's text as today's log.** `MagangHubCard` keeps `v` after a send. After midnight, the next re-render (for example the `useMhToken` focus re-check) gives a new `date`. Then `check()` finds no log, so `sentAt` becomes null. The form shows yesterday's text with "Kirim log" enabled, and the draft effect saves it under the new date. The read-back stops duplicates, not old content. Write a test first.
- **G2 (M).** `useToday` loads only on mount. After midnight, Shelia still says "Selesai untuk hari ini".
- **G3 (M).** There is no offline state.
- **G4 (M).** There is no weekend, holiday or leave state.
- **G5 (M).** A missing MagangHub token removes the whole form. On a phone, the install steps are a dead end.

## 3. Ranked changes

| Rank | Change | Effort |
|---|---|---|
| 1 | Date rollover: check `todayWIB()` on focus and every 60 s. Reload all statuses, clear the texts in memory, show the banner (G1, G2). | S |
| 2 | Show the result for each destination on the page, not in a dialog. Retry only the failed one. `prog`, `lbNote` and the `LogbookRow` resend exist. | M |
| 3 | Move `MhConnectPanel` into the MagangHub card. Keep the fields open (G5). | M |
| 4 | Offline: `online`/`offline` events plus the `NETWORK` code. Refresh on return. | S |
| 5 | Refresh on focus after 60 s hidden, with the M8 bar. Remove "Muat ulang status" and the 50 % dimming. | S |
| 6 | Rest state: weekend from the date, holiday from MagangHub `/holidays`, leave from the Shelia status (reuse `bucketOf`). | M |
| 7 | Check-in edge states: tiles, reason chips, bypass label, "Ajukan koreksi", last shift. | S each |
| 8 | Error formula and a "Detail dari …" disclosure everywhere. | S |
| 9 | "Kirim" stays enabled, with a blocker list. Counter colour only after blur. | S |
| 10 | First-visit setup checklist. | M |
| 11 | Generate states in the stage strip. | S |
| 12 | Phone: sticky action bar, mini stepper, "Kirim dari komputer". | M |

## 4. Motion spec

| Code | What animates | Duration, easing |
|---|---|---|
| M1 Panel swap | View Transition. Old panel: fade, 6 px up, 3 px blur. New panel: 10 px up. | 220 ms out, 420 ms in, `cubic-bezier(.2,.8,.2,1)` |
| M2 Row tick | Dot pops 0.6 to 1, check draws, ripple. Segment fills, count rolls. | 500 ms spring `(.34,1.56,.64,1)`; draw 450 ms; segment 600 ms, 120 ms stagger |
| M3 Tone shift | Background, border and text colour. Icon 0.9 to 1. | 300 ms ease; icon 200 ms. No shake, no loop. |
| M4 Notice | Height from 0, opacity, 4 px rise. Content below moves down. Nothing covers it. | 240 ms in, 180 ms out |
| M5 Counter | Number rolls. "✓" pops once at 100. | 380 ms; pop 350 ms spring |
| M6 New day | Date rolls, then M1 on both columns, then the now line moves. | 380, 420, 600 ms |
| M7 Destinations | One spinner per card. Result by M3. Logbook shows at least 200 ms before MagangHub. | 700 ms linear; tint 400 ms |
| M8 Refresh | 2 px bar sweeps across the card top. Content stays sharp and active. | 1.2 s loop, after 400 ms |
| M9 Peak | Prototype completion card. | Once a day, only when all duties are done |

Errors use only M3 and M4, so a failure feels calm and fixable. With `prefers-reduced-motion`, the prototype rule turns all motion off. States still change, focus still moves, and spinners change to the text "Mengirim".

## 5. Accessibility notes

- After M1, move focus to the new panel `h2` (`tabindex="-1"`). Do not move focus while the user types.
- Use one polite `sr-only` sentence per change: "Masuk tercatat 08.02. 1 dari 4 selesai." Use `role="alert"` only for an error from the user's own action. Static notices (B7, D2) get no role.
- Link counters with `aria-describedby`. Announce only at 100 and on a send attempt.
- A blocked "Kirim" focuses the field and announces "Kendala kurang 16 karakter". Offline buttons use real `disabled` with visible reason text.
- New tokens: light `--danger-ink #B42318` on `--danger-soft` is 5.9:1. Dark `#FF8A9B` is 7.1:1. `--warning-ink` on `--warning-soft` is 5.0:1.
- Calendar cells add "✓" and "!". Rest days use an outline, not colour only.
- Targets: 32 px minimum on desktop, 48 px for the phone's sticky button.
- Keys: Space takes the photo (camera panel, outside fields). Ctrl+Enter sends. Esc cancels the held send.
- Put times in `<time datetime>`. Keep `lang="id"`.

## 6. References

- Offline: web.dev, "Offline UX design guidelines" (tell the state and what still works; do not show state with grey only). https://web.dev/articles/offline-ux-design-guidelines
- Error recovery: NN/g error-message guidelines and rubric (keep input, give a next step). https://www.nngroup.com/articles/error-message-guidelines/ , https://www.nngroup.com/articles/error-messages-scoring-rubric/
- Inline and toast messages: Carbon notification pattern. https://carbondesignsystem.com/patterns/notification-pattern/
- Empty states: Carbon (what will appear, plus the next step). https://carbondesignsystem.com/patterns/empty-states-pattern/
- Disabled buttons: GOV.UK. https://design-system.service.gov.uk/components/button/
- Multiple destinations: GitHub "Re-run failed jobs", https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs ; Stripe idempotency, https://docs.stripe.com/api/idempotent_requests
- Held send: Gmail Undo Send. https://support.google.com/mail/answer/2645922
- Freshness: MDN Page Visibility API. https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
- Motion: MDN View Transition API. https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API
- Status messages: WCAG 2.2, 4.1.3. https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html

## 7. Open questions for the owner

1. On a leave or sick day, does MagangHub need a log with status Izin or Sakit? Today the status is fixed to "Hadir".
2. Which holiday source wins: MagangHub `/holidays` or the admin switch "Libur hari ini"?
3. On a holiday, should "Buka absen tetap" exist for interns who work that day?
