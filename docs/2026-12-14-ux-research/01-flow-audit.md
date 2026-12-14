# 01 · Flow and heuristics audit: the daily routine

Scope: Absen and all its components, AppShell, Riwayat, `extension/remind.js`, `reminder/`, and mockup revision 8. I did not log in to any site.

Assumptions for the counts (the "happy path"):
- The intern has one shift, so the shift is picked automatically (`SheliaCard.tsx:47-50`).
- The Shelia session, the MagangHub token, the extension and the Generate settings are all valid.
- The intern accepts the AI text with no edits.
- The logbook site does not keep the session. Its date field does not default to today.

## 1. The daily routine today

### 1a. Phoenix (Shelia + MagangHub)

| Step | Clicks | Keys | Decisions | Waits | Switches | Chance to forget |
|---|---|---|---|---|---|---|
| **Morning check-in:** open the Phoenix tab or click the notification, then "Buka kamera", "Ambil foto", "Check-in" | 4 | 0 | 1 (is the photo good?) | 3 (page + `user/today` + shifts; camera start; face verify + check-in + reload, in sequence) | 1 | Low to medium |
| **Evening check-out:** come back, then "Buka kamera", "Ambil foto", "Check-out" | 4 | 0 | 2 (is the window open? is the photo good?) | 3 | 1 | **Medium to high** (see F4, F5) |
| **MagangHub log:** "Generate" (0 if the visit starts from the notification), read 3 texts, check the map, "Kirim log", read the 3 texts again, "Kirim ke MagangHub" | 3 | 0 to 100 (edits) | 5 (3 texts, location, confirm) | 2 (AI 5–20 s; send 3–15 s while the extension loads a MagangHub tab) | 0 | Low (6 Telegram nudges until 23:30) |
| **Phoenix total** | **11** | 0+ | **8** | **8** | **2** | |

### 1b. Logbook (its own site, no Phoenix support)

| Step | Clicks | Keys | Decisions | Waits | Switches |
|---|---|---|---|---|---|
| Open the site (new tab, bookmark) | 1 | 1 | 0 | 1 | 1 |
| Log in: email (autofill or type) + 6-digit PIN + Masuk | 3 | 6 to 31 | 0 | 1 | 0 |
| "Tambah Logbook Baru" | 1 | 0 | 0 | 1 | 0 |
| Date + Start 08:00 + End 17:00 | 4 | 8 | 3 | 0 | 0 |
| Get the Aktivitas text: go back to Phoenix. The Absen page no longer shows the sent text (`MagangHubCard.tsx:132-136`), so open Riwayat, select the text by dragging, copy, go back | 4 | 2 | 0 | 1 | 2 |
| Paste Activities; Status "Done"; Target Status "Achieved"; skip Target Desc and Note | 5 | 2 | 3 | 0 | 0 |
| Evidence: type or paste the repo URL | 1 | 2 to 40 | 0 | 0 | 0 |
| Save | 1 | 0 | 1 | 1 | 0 |
| **Logbook total** | **20** | **21 to 84** | **7** | **5** | **3** |

Chance to forget the logbook: **high**. There is no reminder, no status and no history for it, anywhere.

### 1c. Totals

| | Per day | Per week (5 days) |
|---|---|---|
| Clicks | **31** | **155** |
| Keystrokes | 21 to 84 (plus any edits to the AI text) | 105 to 420 |
| Decisions | 15 | 75 |
| Visible waits | 13 (about 30 to 60 s) | 65 |
| Context switches | 5 | 25 |
| Text read twice (form + dialog) | about 1,000 to 1,500 characters | about 6,000 |
| Sign-ins that can expire | 4 (Shelia, MagangHub, git/DeepSeek keys, logbook PIN) | |

## 2. Friction findings

Severity: H = causes a missed duty or a costly fix; M = costs clicks or attention every day; L = polish.

| # | Where | What the user experiences | Heuristic / law | Sev | Fix |
|---|---|---|---|---|---|
| F1 | `Absen.tsx:60-75`, `reminder/render.ts:22-33`, `extension/remind.js:28-32` | The logbook does not exist in Phoenix. The user must remember a fourth duty with no status, no reminder and no history. | Visibility of system status; Zeigarnik; Recognition over recall | H | Add "Logbook" as a checklist item, a Telegram column and an extension alarm item. |
| F2 | `MagangHubCard.tsx:132-136`, `Riwayat.tsx:211-218` | After the send, the three texts disappear. Only "Terkirim 16:52" stays. To reuse Aktivitas in the logbook, the user must find it in Riwayat and drag-select it. There is no copy button. | Flexibility and efficiency; Recognition over recall | H | Write once, send to both systems (see section 3). Until then, keep the sent texts on Absen with a "Salin" button per text. |
| F3 | `Absen.tsx:61,74`; `SheliaCard.tsx:24-25` | Shelia counts as one item, but it is two actions. After check-in the card still says "0 dari 2". Progress looks smaller than it is. | Goal-gradient; Visibility of status | M | Count four steps: Masuk, Pulang, MagangHub, Logbook ("1 dari 4"). |
| F4 | `reminder/render.ts:32-33,43-48`; `schedule.ts:10-12` | Telegram never nudges for check-out. After 16:45 it nudges only for the MagangHub log. A missed check-out shows up the next day as "Ajukan koreksi absen" (`SheliaCard.tsx:172-176`). | Error prevention; Zeigarnik | H | Add `pulang` to `missing()` and to the nudge text. |
| F5 | `extension/remind.js:7,17-25`; `lib/extension.ts:46-48` | The check-out alarm fires 15 minutes *before* check-out opens ("Absen pulang mulai 17:00" at 16:45). The check-in alarm fires 15 minutes before check-in *closes*, which leaves the user close to "Terlambat". | Zeigarnik (an open loop is created); Doherty | M | Fire the pulang alarm at `check_out_start`. Fire the masuk alarm at `check_in_start`, and repeat it at end − 15 min. Add "Ingatkan jam 17:00" to the notification. |
| F6 | `SheliaCard.tsx:215-219`; `Sessions.tsx:29-37` | Before the window opens, the check-out form is fully active. The user can take a photo and press Check-out, and then gets a server error. | Error prevention | M | Disable the button with "Check-out mulai 17:00" and a countdown. Open the camera only when the window opens. |
| F7 | `CameraCapture.tsx:93-95`; `SheliaCard.tsx:215` | Each Shelia action takes 3 clicks in 3 places: "Buka kamera" (right), "Ambil foto" (right), then a new full-width "Check-in" button appears lower down. | Fitts; Hick; Flexibility and efficiency | M | Open the camera from the status-card CTA or the notification link. Use one button, "Ambil foto & check-in", that stays in one place. The live preview is the review. |
| F8 | `Absen.tsx:27-32` | "Check-in sekarang" and "Isi log" move focus to the first button in the card. That button is "Muat ulang status" (`SheliaCard.tsx:145`) or "Perbarui token" (`MhConnect.tsx:51`). While the card loads, focus goes to "Keluar" (`SheliaCard.tsx:148`). If the user then presses Enter, Phoenix reloads, refreshes the token or logs out. | Consistency; Error prevention; Fitts (keyboard) | M | Focus a marked primary control (`[data-primary]`): the camera button or the first textarea. |
| F9 | `useToday.ts:37`; `MagangHubCard.tsx:82` | The status loads only when the page loads. In a tab left open, the status is from the morning, or from yesterday. A check-in made in Shelia's own app does not show. The "Muat ulang status" button moves this work to the user. | Visibility of status; Tesler | M | Load again on `visibilitychange`/focus and when the date changes. Remove the manual button. |
| F10 | `GenerateLog.tsx:63-70`; `MagangHubCard.tsx:163-166` | AI drafting starts only after a click (or from the notification link). The user then waits 5–20 s with the fields locked. | Doherty threshold (400 ms) | M | Start the draft in the background when the page opens on a workday afternoon. |
| F11 | `MagangHubCard.tsx:186-211` | To send, the user clicks twice and reads the same ~600 characters twice (form, then dialog). | Flexibility and efficiency vs Error prevention | M | Keep one review: the form itself. Replace the dialog with a held send: "Mengirim dalam 10 detik · Batalkan". Phoenix holds the request, so the undo is real. |
| F12 | `MagangHubCard.tsx:146-156`; `LocationPicker.tsx:78-106`; `GenerateLog.tsx:142-155` | Every day the user sees 2 read-only fields (Tanggal, Status), a 180px map, 2 read-only lat/lng fields, and 4 Generate controls (Generate, Pilih tanggal, Rentang commit, settings). | Aesthetic and minimalist design; Hick | L | Show one line: "Hari ini · Hadir · Kantor Surabaya · Ubah". Move the date and commit-range modes into a "Lainnya" menu. |
| F13 | `useMhToken.ts:45-52`; `MagangHubCard.tsx:94,139-140` | The silent token renewal runs only once per page load. A token that expires during the day replaces the form with "Token MagangHub kedaluwarsa". The user must click "Hubungkan MagangHub". | Tesler; User control | M | Renew silently on expiry, on focus and right before a send. Show the panel only when a MagangHub login is truly needed. |
| F14 | `SheliaCard.tsx:39,47-50` | With more than one shift, the user picks the shift again every day. The choice is not saved. | Recognition over recall; Postel | L | Pre-select yesterday's shift. |
| F15 | `remind.js:23`; `AppShell.tsx:143-147`; `runner.ts:75` | Reminders know weekends only. On a public holiday, the extension still alarms, and Telegram waits for an admin to switch "Libur hari ini" on. | Match with the real world; Error prevention | L | Use MagangHub's `/holidays` (already proxied) for all reminders and for the logbook lock. |
| F16 | `SheliaCard.tsx:148`; `MagangHubCard.tsx:126-128` | A "Keluar" button sits next to buttons the user clicks often ("Muat ulang status", "Perbarui token"), in each card. | Fitts (destructive target near a frequent one) | L | Move both "Keluar" buttons into the account menu. |
| F17 | `SheliaCard.tsx:152-157`; `MagangHubCard.tsx:132-136` | The day ends with a short toast and a 13px "Terkirim" line. Nothing tells the user "all duties are done". | Peak-end rule | L | When all four steps are done, collapse the cards to one calm "Semua selesai hari ini" summary with the times. |

## 3. Ideal daily flow (with the logbook)

Rules: the user approves every text sent; the face photo stays; two irreversible actions never share one click.

Design:
1. **One checklist, four steps** on Absen and in both reminder channels: Masuk, Pulang, MagangHub, Logbook.
2. **Deep links from reminders.** A notification click opens Phoenix with the camera already live (the permission is kept per site). `?do=masuk` and `?do=pulang` replace the plain link.
3. **One "Laporan hari ini" composer.** The AI drafts the three MagangHub texts in the background. The logbook row is filled automatically:
   - Date = today; Start/End = the shift times (08:00–17:00).
   - Activities = Aktivitas; Status = Done; Target Status = Achieved (last used values are kept).
   - Evidence = the first repo URL from the Generate settings (`GenerateLog.tsx:18-27`).
   - Note = Kendala (if the owner agrees). Target Desc stays blank.
4. **One send, two destinations.** "Kirim ke MagangHub dan Logbook" starts a 10-second held send with "Batalkan". The extension sends the logbook row from the user's own logbook tab, like MagangHub today, so Phoenix never stores the PIN (to confirm with the integration research).
5. **Sign-ins renew in the background.** A sign-in screen shows only when a person must type a password or a PIN.

| Moment | Ideal actions | Clicks |
|---|---|---|
| Morning | Click the notification → camera is live → "Ambil foto & check-in" | 2 |
| Evening | Click the notification at check-out time → camera is live, report already drafted → "Ambil foto & check-out" → read the report → "Kirim ke MagangHub dan Logbook" | 3 |

### Before and after

| Per day | Today | Ideal | Change |
|---|---|---|---|
| Clicks | 31 | **5** | −84 % |
| Keystrokes | 21 to 84 | **0** (edits optional) | −100 % |
| Decisions | 15 | **3** (2 photos, 1 report) | −80 % |
| Visible waits | 13 | **2** (face verify ×2; the AI and the sends run in the background) | −85 % |
| Context switches | 5 | **2** (both from notifications) | −60 % |
| Places to remember | 3 sites, 2 reminder channels | 1 checklist | |
| Per week: clicks | 155 | **25** | |

One "Check-out & kirim laporan" button would give 4 clicks. I do not recommend it: after a partial failure the user cannot tell what happened.

## 4. Top priorities

1. Add the logbook as the fourth step, with a write-once, send-to-both composer (F1, F2, F3).
2. Close the check-out gap: a Telegram nudge, correct alarm times and a guarded button (F4, F5, F6).
3. Remove the waits and double steps: a background AI draft, a one-button camera, and a held send instead of the dialog (F7, F10, F11).
