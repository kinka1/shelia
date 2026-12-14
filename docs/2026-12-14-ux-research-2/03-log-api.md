# 03 · Log API page

Scope: `web-app/src/pages/LogApi.tsx`, `features/log/*`, `lib/apiLog.ts`, `lib/redact.ts`. Mockup: `mock-log-api.html`. Severity: **H** blocks the intern, **M** friction or risk, **L** polish.

## 1. Current state

| # | Where | Problem | Sev |
|---|---|---|---|
| 1 | `LogApi.tsx:8`, `LogList.tsx:23` | "Failed" means HTTP ≥ 400 only. Shelia and the Logbook can answer HTTP 200 with `status: "error"` (`shelia.ts:82`, `apiLog.ts:102`). The list shows a green "200", and the count (`:32,44`) misses it. The detail says "Gagal". | H |
| 2 | `LogApi.tsx:58` | Below `lg`, the detail sits under the full list. On a phone, a tap changes a panel far below the screen. | H |
| 3 | `apiLog.ts:98-109` | `explain()` gives one text per status. 401 always says "Masuk lagi", which is wrong for MagangHub (the fix is "Perbarui token") and for the Logbook. No effect ("absen belum tercatat"), no next step, no button. | H |
| 4 | `LogApi.tsx:37` | `?? shown[0]`: with no pick, the detail follows the newest entry. A background call replaces the detail while the user reads it. | M |
| 5 | `LogDetail.tsx:19-33` | The status shows twice (pill "422", title "Gagal (422)"). Four large tiles hold data that fits on one line. | M |
| 6 | `LogDetail.tsx:34` | Tabs open on Request. For a failure, the answer is in the Response. Tab names are English. | M |
| 7 | `LogDetail.tsx:49`, `JsonView.tsx:8` | Redaction shows only as a chip and one general sentence. The user cannot see which values are hidden. | M |
| 8 | `JsonView.tsx:31` | "Salin" copies one body. The copy keeps personal data: NIK as `username` (`SessionProvider.tsx:54`), `email` in Logbook calls, `lat`/`lng`, and the Logbook script ID in the path (`apiLog.ts:58`). | M |
| 9 | `redact.ts:3,19`; `apiLog.ts:49` | The key list misses `auth`, `bearer`, `credential`, `private_key`, `passwd`. Only the `Authorization` header is hidden. Non-JSON bodies (2000 chars) are not redacted. | M |
| 10 | `apiLog.ts:62-83` | The entry is written in `finally`, after the response. A call in progress is invisible. The Logbook can wait 20 s (`logbook.ts:8,41`). | M |
| 11 | `apiLog.ts:86-96` | Groups join neighbours with the same label. Two check-in tries merge. Parallel page-load calls split into many one-call groups. | M |
| 12 | `LogList.tsx:18-28` | The group header does not say if the action worked. Each row is its own card, so 200 entries make 200 cards. | M |
| 13 | `LogList.tsx:5-8` | GET is green. Green already means success. | L |
| 14 | `LogList.tsx:33` | `break-all` path. The 70-character Logbook script URL wraps to 3 lines and tells nothing. | L |
| 15 | `LogApi.tsx:36,54` | Search reads path and title only ("401", "ERR-HR-028", "wajah" find nothing). "Gagal (n)" ignores the source filter. | L |
| 16 | `LogApi.tsx:46,48,62` | "Bersihkan" has no undo. Both empty states are one grey line with no next step. | L |
| 17 | `LogList.tsx:27`, `JsonView.tsx:43` | Selected row uses `aria-pressed` (toggle meaning). `<pre>` scrolls but cannot get focus. No focus style (see 04-a11y A5). | M |
| 18 | `SheliaCard.tsx:113` | The check-in error on the main page has no link to its log entry. | M |

## 2. References

| Product | Pattern | What Phoenix takes |
|---|---|---|
| Chrome DevTools Network ([ref](https://developer.chrome.com/docs/devtools/network/reference)) | HAR export "sanitized" by default (no `Cookie`, `Authorization`) | Safe by default when content leaves the page |
| Stripe Workbench ([guides](https://docs.stripe.com/workbench/guides), [request logs](https://docs.stripe.com/development/dashboard/request-logs)) | Status filter "Succeeded / Failed"; "the request payload that failed and the reason" | One failure toggle; reason next to payload |
| Stripe error codes ([codes](https://docs.stripe.com/error-codes)) | Each code has a cause and a next step, e.g. `token_already_used`: "create a new token before you can retry" | Cause plus fix per code (Shelia face token is the same case) |
| Sentry breadcrumbs ([docs](https://docs.sentry.io/product/issues/issue-details/breadcrumbs/)) | Trail of events before an error; time relative to the first one | "Sebelum panggilan ini" with time gaps |
| Sentry scrubbing ([docs](https://docs.sentry.io/security-legal-pii/scrubbing/server-side-scrubbing/)) | Default keys: password, secret, passwd, api_key, auth, credentials, private_key, token, bearer | Wider key list |
| GitHub Actions logs ([logs](https://docs.github.com/en/actions/how-tos/monitor-workflows/use-workflow-run-logs), [secrets](https://docs.github.com/en/actions/concepts/security/secrets)) | "Failed steps are automatically expanded"; secret redaction "is not guaranteed" | Failed groups open, OK groups folded; say what was hidden |
| Vercel runtime logs ([docs](https://vercel.com/docs/logs/runtime)) | Live mode; "Show New Logs" button; share by URL | Live arrival without a jump; deep link to one entry |
| NN/g ([errors](https://www.nngroup.com/articles/error-message-guidelines/)) | Plain cause, constructive advice, codes "only for diagnostic purposes" | Code goes under the plain text |
| Android list-detail ([docs](https://developer.android.com/develop/ui/compose/layouts/adaptive/list-detail)) | Small windows show one pane at a time | Phone has no side panel |
| MDN `role="log"` ([docs](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/log_role)) | Polite live region; new items "only added to the end" | Our list adds on top, so use one `role="status"` instead |

## 3. Target design

Two readers, one page:
- **Intern:** "Why did it fail, and what do I do now?" The answer is in the list row and at the top of the detail. The intern never needs the JSON.
- **Owner:** path, status, timing, trail, JSON and a safe report. All of it sits below the answer.

### 3.1 Desktop (frames 1 and 2)

```
Log API  38 panggilan di tab ini, 3 gagal                   ● Merekam   Bersihkan
[⌕ Cari aksi, kode atau pesan  /] [Semua|Shelia|MagangHub|Logbook] [✕ Hanya gagal 3]
┌ List 480 px ─────────────────────┐ ┌ Detail (sticky) ──────────────────────────┐
│ ◌ Muat status hari ini     08.03 │ │ Absen masuk · Shelia         [Salin laporan]│
│   Cek status hari ini  ◌ Menunggu│ │ Kirim absen masuk   ✕ Gagal 422            │
│ ✕ Absen masuk  Gagal       08.02 │ │ ┌ Kenapa gagal ──────────────────────────┐ │
│ ▌ Kirim absen masuk       ✕ 422  │ │ │ Verifikasi wajah sudah kedaluwarsa     │ │
│   Verifikasi wajah sudah kedalu… │ │ │ … Absen masuk kamu belum tercatat.     │ │
│   Shelia · POST …/check-in 1.284 │ │ │ Yang perlu dilakukan  1. …  2. …       │ │
│ ✓ Verifikasi wajah  1 pgl  07.59›│ │ │ [Ulangi absen masuk →]  Dibuka s.d. 08.15│
│ ✓ Masuk ke akun     3 pgl  07.57›│ │ │ Pesan asli Shelia: "…"  ERR-HR-028     │ │
│ ✕ Cek log hari ini         07.57 │ │ Sebelum panggilan ini: ✓ 07.59.48 Verifikasi │
└──────────────────────────────────┘ │   wajah · 2 menit 53 detik kemudian · ✕ …  │
                                      │ POST /api/v2/attendance/check-in · 422 · …  │
                                      │ Respons | Permintaan [gembok 1] | Header    │
                                      │ { JSON, wrapped, folded below level 3 }     │
```

- **Group card = one user action.** Its header shows outcome icon, action name, "n panggilan", total time and start time. A group is open when it failed, is pending or is the newest. All other groups fold to one line (GitHub pattern). 200 entries become about 60 lines.
- **Row:** title + status pill (icon + label + tint); a failed row adds a cause line in danger ink; then source, method and path in mono, plus duration. Method has no colour.
- **Logbook path:** show `Logbook · POST login` (the body `action`). In the detail, shorten the script ID to `AKfy…x9Q`.
- **Default pick:** on open, select the newest failure from the last action; else the newest entry. After that, the pick never changes by itself.

### 3.2 The explanation: cause, effect, steps, one button

`explain()` becomes one data table, keyed by source and code or status. Fallback: the server message, plus "Salin laporan, lalu kirim ke admin."

| Signal | Cause (title) | Effect | Steps | Button |
|---|---|---|---|---|
| Shelia `ERR-HR-028` | Verifikasi wajah sudah kedaluwarsa | Absen belum tercatat | Ambil foto lagi. Kirim langsung. | Ulangi absen masuk |
| Shelia 401 | Sesi Shelia berakhir | Phoenix keluar dari akun | Masuk lagi. | Masuk lagi |
| MagangHub 401 | Token MagangHub kedaluwarsa | Log harian tidak bisa dicek | Perbarui token dengan bookmark. | Perbarui token |
| Logbook `status:error` on login | PIN Logbook tidak cocok | Logbook belum bisa dikirim | Hubungkan ulang dengan PIN baru. | Hubungkan ulang Logbook |
| 422 with `errors` | Data ditolak: list of fields | Tidak ada yang tersimpan | One line per field | Buka formulir |
| 429 | Terlalu banyak percobaan | none | Tunggu `Retry-After` detik. | none (countdown) |
| 5xx | Server {sumber} sedang bermasalah | Bukan kesalahan kamu | Coba lagi beberapa menit lagi. | Coba lagi |
| No response, POST | Tidak terhubung ke {sumber} | Belum pasti terkirim | Cek status dulu, lalu kirim ulang. | Cek status hari ini |

Rule: always say the effect on the duty ("belum tercatat", "belum bisa dikirim"). After a network failure on a POST, never say "not sent". The send state is not known.

### 3.3 Redaction and safe copy

- Each tab shows a lock count: `Permintaan [gembok 1]`.
- Above the JSON: "1 nilai disembunyikan: pin. Phoenix menghapus nilai asli sebelum log disimpan."
- The chip says "disembunyikan" with a lock icon and a tooltip.
- **Salin laporan** copies plain text: action, time, result, cause, method, path, status, duration, request, response. A second pass masks personal data: email `m•••@contoh.id`, NIK last 4 digits, `lat`/`lng` to 2 decimals, the script ID, names to initials.
- Toast: "Laporan tersalin. PIN, token, email dan lokasi sudah disamarkan." The button shows "Tersalin" for 1.5 s.
- Widen `SECRET` to the Sentry list. Apply it to header names, and redact non-JSON bodies with a value pattern (`Bearer \S+`, `eyJ…` JWT).

### 3.4 Filters

- Search covers action, title, path, status, error code and message. `/` puts focus in it.
- Source: segmented control, unchanged, with Logbook.
- "Hanya gagal n": one toggle. The count follows the source filter.
- With a filter on: "3 dari 38 panggilan · Hapus filter", in a polite live region.
- With "Hanya gagal" on, a group shows only its failed rows.

### 3.5 Live arrival

- Write the entry when the call starts (`status: 'pending'`), then update the same id. The pill shows "Menunggu" and the time so far.
- User at the top of the list: the new card slides in and glows once.
- User scrolled down or reading a detail: nothing moves. Native scroll anchoring holds the view. A pill "2 panggilan baru" appears at the top of the list. A click scrolls up.
- The open detail never changes by itself.

### 3.6 Phone, 390 px (frame 3)

```
Log API                        ● Merekam
38 panggilan di tab ini, 3 gagal
[⌕ Cari aksi, kode atau pesan          ]
(✕ Gagal 3) (Semua) (Shelia) (MagangHub) →
┌ ✕ Absen masuk   1 panggilan    08.02 ▾┐
│ Kirim absen masuk              ✕ 422   │
│ ┌ Kenapa gagal ─────────────────────┐  │
│ │ Verifikasi wajah sudah kedaluwarsa│  │
│ │ … belum tercatat. 1. …  2. …      │  │
│ └───────────────────────────────────┘  │
│ [      Ulangi absen masuk  →      ]    │
│ [Salin laporan]   [Data teknis  ›]     │
└────────────────────────────────────────┘
 ✓ Verifikasi wajah          07.59 ›
```

- No side panel. A tap opens the answer in place (disclosure).
- "Data teknis" opens a full screen sheet with meta, trail, tabs and JSON. Back returns focus to the row.
- Filters become chips that scroll sideways. "Gagal" comes first. Controls are 36 px or more; the primary button is 44 px.

## 4. States

| State | Display |
|---|---|
| No calls yet | "Belum ada panggilan di tab ini. Log mulai merekam saat kamu memakai Hari ini atau Riwayat." [Buka Hari ini] |
| No match | "Tidak ada panggilan yang cocok dengan “wajah” di Logbook." [Hapus filter] |
| No failures (toggle on) | ✓ "Tidak ada panggilan gagal di tab ini." (success tone) |
| Pending | Spinner + "Menunggu" + time so far; after 20 s: "Masih menunggu jawaban" |
| 200 reached | List foot: "Hanya 200 panggilan terbaru disimpan. 37 yang lama sudah dihapus." |
| After Bersihkan | Toast "Log dibersihkan" + Batalkan, 8 s |
| Success entry | Green pill; a quiet one-line summary instead of the red card |

## 5. Motion

| Event | Motion | Time, easing |
|---|---|---|
| New entry, user at top | Card fades in from −10 px; row glow fades out | 360 ms `--ease`; glow 1.8 s |
| New entry, user away | "n panggilan baru" pill rises in; nothing else moves | `toastIn` 450 ms `--spring` |
| Pending ends | Pill label rolls (prototype `.roll`); tint cross-fades | 380 ms; 300 ms |
| Select row (desktop) | View transition on the panel (`pOut`/`pIn`), shorter than the prototype | 160 ms out, 240 ms in |
| Arrow keys in the list | Swap at once, no transition | 0 |
| Open group or row | Height 0fr→1fr; chevron turns 90° | 220 ms; 200 ms |
| Phone sheet | Slides in from the right; back reverses | 280 ms in, 200 ms out |
| Filter change | List cross-fades with 4 px rise; result count rolls | 180 ms |
| Copy | Check pops on the button | `pop` 350 ms `--spring` |

Reduced motion: keep the prototype rule. It stops all animation and transitions. JS skips view transitions, as `vt()` does. No shake and no looping motion, except the "Merekam" dot and the spinner.

## 6. Accessibility

- One hidden `role="status"` announces finished failures only: "Absen masuk gagal. Verifikasi wajah sudah kedaluwarsa." Do not use `role="log"`: new items go on top.
- Selected row: `aria-current="true"`, not `aria-pressed`. Name: title, result, cause, time.
- Group header and phone row: buttons with `aria-expanded`.
- Status is never colour only: icon + label ("Gagal 422", "Ditolak", "Menunggu").
- `<pre tabindex="0" aria-label="Respons JSON">`, wrapped lines, so no sideways scroll.
- Focus: 2 px ring from the prototype. The sheet moves focus to its heading. Esc and Back return focus to the row.
- Contrast: danger ink `#C60633` on its tint is about 5.3:1 (light); `#FA577D` on dark is about 5.4:1.

## 7. Ranked changes

| # | Change | Effort |
|---|---|---|
| 1 | One failure rule: `isBad = explain(e).bad`, used by list, filter and count | S |
| 2 | Explanation table (cause, effect, steps, button) per source and code | M |
| 3 | Phone: answer in place, "Data teknis" sheet | M |
| 4 | Error on Hari ini links to its entry (`/log-api?id=`), entry opens selected | M |
| 5 | Pin the selection; open on the newest failure | S |
| 6 | Group cards with outcome; fold OK groups; cause line; neutral method; short Logbook path | S |
| 7 | Detail order: answer, trail, one meta line, Respons first, Indonesian tabs | S |
| 8 | Lock counts, wider key list, header names, non-JSON value pattern | S |
| 9 | "Salin laporan" with personal-data mask (+ one test) | M |
| 10 | Pending entries, arrival motion, "n baru" pill, status announcements | M |
| 11 | Filters: toggle with source count, wider search, Hapus filter, empty states, undo | S |
| 12 | Groups: same label within 30 s, no adjacency needed | S |
| 13 | View transitions for select and filter | S |
| 14 | `aria-current`, ↑/↓ in list, `/` for search, focusable `<pre>` | S |

Item 12 is the lazy version. Its limit: a retry within 30 s merges. Add a run id per click if that happens.

## 8. Skipped on purpose

- Virtual list: 200 rows render fast.
- Density setting, pause button, copy as cURL, HAR export: no need for one owner and a few calls per minute.
- Logs kept after the tab closes: they would store personal data.
- Failure badge on the rail: the error already shows where it happens.
