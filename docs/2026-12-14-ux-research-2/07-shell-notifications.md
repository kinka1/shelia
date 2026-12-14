# 07 · Shell, navigation and notifications

Scope: rail, header, account menu, titles, keyboard, phone navigation, Chrome notifications, Telegram posts. I read the brief's files and reports 00 to 04. I did not log in or use a browser tool. Mockup: `mock-shell.html`, same folder.

## 1. Current state

H = can cause a missed duty; M = daily cost; L = polish.

| # | Where | Problem | Sev |
|---|---|---|---|
| C1 | `remind.js:7,22,72` | Both alarms fire 15 min early. "Absen pulang mulai 17:00" fires at 16.45, when nobody can act. No alarm before check-out closes. | H |
| C2 | `render.ts:33,47,53` | Pulang is never "belum" (F4). The final post names only missed logs. | H |
| C3 | `render.ts:38` | Line 1 shows the post time (07:45), not the deadline. Line 1 is the phone preview. | M |
| C4 | `render.ts:26-28` | In the pulang table, "Shelia" means "Pulang". Rows keep roster order, so open rows scatter. | M |
| C5 | `schedule.ts:9-12` | Up to 10 posts a day; 07.55 and 08.00 are 5 min apart. Each post notifies all members, also the members who are done. | M |
| C6 | `remind.js:73,82` | Body uses system words ("absen masuk Shelia"). Click opens `/` or `?generate=1`: no camera, no focus. | M |
| C7 | `remind.js:12-14,51-62` | No action button. A done duty keeps its notification. | L |
| C8 | `AppShell.tsx:48-84` | The rail shows no state. Only `Absen.tsx:69-71` knows the open count. | M |
| C9 | `AppShell.tsx:99-111` | Phone navigation hides behind a hamburger, but 3 to 4 destinations fit a bottom bar. | M |
| C10 | `AppShell.tsx:18-33,114-120`; `Absen.tsx:80` | Group titles for single links. Breadcrumb and date chip repeat the h1 and wrap at 375 px. One page has 3 names. | L |
| C11 | `AppShell.tsx:93,141` | "Shelia ✅ · MagangHub –" means "tracked", but reads as "done today". | M |
| C12 | `SheliaCard.tsx:148`, `MagangHubCard.tsx:157`, `LogbookRow.tsx:27`; `AppShell.test.tsx:72-85` | Keluar sits in 3 cards next to frequent buttons. A test forbids Keluar in the menu. | M |
| C13 | `AppShell.tsx:122`; `ThemeToggle.tsx:5-21` | No menu for a MagangHub-only user. The theme button cycles 3 states, so the next click is a guess. | L |
| C14 | `index.html:6`, `AppShell.tsx:154` | Title is always "Phoenix". No focus move on route change. No skip link. | M |
| C15 | `render.ts:57`, `runner.ts:73`, `remind.js:23`; `manifest.json:3` | Holidays come only from the admin switch (F15). Source line "Phoenix MagangHub" on a Shelia reminder. Times use "17:00", not "17.00". | L |

## 2. References

- Hidden navigation is found less and later: https://www.nngroup.com/articles/hamburger-menus/
- Navigation bar holds 3 to 5 destinations and becomes a rail on large screens: https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns
- Titles under 30 characters; tap opens the related screen; buttons do not repeat the tap; remove stale notifications: https://developer.android.com/design/ui/mobile/guides/home-screen/notifications
- Chrome: up to 2 buttons, `onButtonClicked`, `silent`: https://developer.chrome.com/docs/extensions/reference/api/notifications
- Combine bursts; send only relevant content: https://www.nngroup.com/articles/push-notification/
- Time-sensitive means now or within an hour: https://developer.apple.com/design/human-interface-guidelines/managing-notifications
- Route change: focus the h1, update the title: https://bbc.github.io/gel/foundations/routing · heading focus tested best: https://www.gatsbyjs.com/blog/2019-07-11-user-testing-accessible-client-routing
- Single-key shortcuts need a turn-off (WCAG 2.1.4): https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html
- A palette needs "a healthy feature set": https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/
- Telegram `disable_notification`, URL buttons, `<pre>`: https://core.telegram.org/bots/api#sendmessage
- Short, repeated button labels: https://docs.slack.dev/block-kit/designing-with-block-kit/
- React `<ViewTransition>` in declarative mode: https://reactrouter.com/how-to/view-transitions
- Indonesian time uses a period ("pukul 1.35.20"): https://id.wikisource.org/wiki/Halaman:Peraturan_Menteri_Pendidikan_dan_Kebudayaan_Nomor_50_Tahun_2015_tentang_Pedoman_Umum_Ejaan_Bahasa_Indonesia.pdf/29

## 3. Target design

### 3.1 Desktop

```
┌──────────────┬──────────────────────────────────────────────┐
│ ▣ Phoenix    │ Hari ini                Senin 16.52   ◐   (AP)│
│ ● Hari ini  1├──────────────────────────────────────────────┤
│ ○ Riwayat    │ Hari ini  Senin, 14 Desember 2026  3 dari 4 ▬▬▬▭│
│ ○ Log API    │                                              │
│ ADMIN        │                                              │
│ ○ Ubah Absen │  (superadmin only)                           │
│ ● Pengingat aktif                                            │
│ Berikutnya 17.00, absen pulang. Chrome dan Telegram.         │
│ ✈ Channel Telegram                                           │
└──────────────┘
```

- Use a flat list. Rename "Absen" to "Hari ini" everywhere.
- Badge = open duties today. Hide it at 0, on weekends and on holidays.
- Header: page name, clock, theme button (Terang/Gelap, circular reveal), avatar. Remove the breadcrumb and the date chip.
- Data: AppShell holds `open: number | null` in a small context; Absen sets it. (ponytail: no badge until Hari ini loads once today; share `useToday` if users often land on Riwayat first.)

Rail footer:

| State | Dot | Text |
|---|---|---|
| Duty open, both channels | green | Pengingat aktif · Berikutnya 17.00, absen pulang. |
| No extension | amber | Pengingat sebagian · Telegram saja. Pasang ekstensi. |
| All done | grey | Pengingat diam · Semua tugas hari ini selesai. |
| Holiday | grey | Pengingat diam · Libur: Hari Raya Natal. |

### 3.2 Account menu (always present)

```
(AP) Ayu Pratiwi · NIK 2304118 · Surabaya
AKUN TERHUBUNG   ● Shelia     Terhubung       [Keluar]
                 ● MagangHub  Terhubung       [Keluar]
                 ○ Logbook    Belum terhubung [Hubungkan]
PENGINGAT        Chrome ● Aktif, berikutnya 17.00
                 Telegram ● Shelia dan Log
                 ☐ Libur hari ini (admin)   [Buka channel] [Salin link]
TEMA             [Sistem | Terang | Gelap]
```

- Each Keluar is a `menuitem` named "Keluar dari Shelia" (and so on), with a toast after. Remove the card buttons; flip the test.
- Use words, not emoji marks. Use a radio group for Tema.

### 3.3 Phone, 390 px

- Replace the hamburger with a bottom bar in rail colour #1E1E2D. The rail turns sideways.
- Show 3 items with icon and label; superadmin gets 4. Height 64 px plus `env(safe-area-inset-bottom)`.
- Active item: 60 × 30 px pill, white label, blue icon. The badge sits on the Hari ini icon.
- Header 52 px: mark, "Phoenix", avatar. No clock: the status bar shows it.
- The avatar opens the menu as a bottom sheet (existing `Sheet side="bottom"`). Rows are 48 px.

### 3.4 Titles, focus, keyboard

| Item | Rule |
|---|---|
| Tab title | `(1) Hari ini · Phoenix` on every page, so a background tab shows open work. |
| Route change | Scroll to top, focus `main h1` (`tabIndex={-1}`). Skip on first load. |
| `?do=` link | Focus the primary control instead. |
| Skip link | First Tab stop: "Lompat ke isi utama". Add `scroll-padding-top: 72px`. |
| Keys | `Ctrl/⌘+Enter` sends. `Enter`/`Space` press the focused camera button. `Esc` closes menus. |
| Not added | Letter shortcuts, "?" overlay, command menu: 3 destinations do not need them. |

## 4. Chrome notifications

Phoenix also sends `check_in_start` and `check_out_end` (`lib/extension.ts:46-48`).

| Event | Time, before → after | Title | Body | Button |
|---|---|---|---|---|
| Install | same | Pengingat Phoenix aktif | Berikutnya Selasa 07.45: absen masuk ditutup 08.00. | none |
| Masuk opens | none → `check_in_start` | Absen masuk sudah dibuka | Ditutup 08.00. Klik untuk membuka kamera. | Ingatkan 10 menit lagi |
| Masuk closes | 07.45 (unchanged) | Absen masuk ditutup 08.00 | 15 menit lagi. Setelah itu tercatat terlambat. Klik untuk membuka kamera. | Ingatkan 5 menit lagi |
| Pulang opens | 16.45 → 17.00 | Absen pulang sudah dibuka | Belum: absen pulang dan log harian. Klik untuk membuka kamera. | Ingatkan 30 menit lagi |
| Only log open | merged → own | Log harian belum terkirim | Untuk MagangHub dan Logbook. Klik untuk memeriksa draf. | Ingatkan 30 menit lagi |
| Pulang closes | none → end − 15 | Absen pulang ditutup 18.00 | 15 menit lagi. Setelah itu harus ajukan koreksi. | none |

Before: "Absen masuk sebelum 08:00 · Belum: absen masuk Shelia." and "Absen pulang mulai 17:00 · Belum: absen pulang Shelia, kirim log MagangHub."

- Fire only for open duties. Skip weekends and holiday dates from Phoenix.
- Clear a notification when its duty is reported done.
- The button only snoozes; it never repeats the body click.
- Rename the extension "Phoenix" (the key keeps the ID).

Deep links (Chrome click and Telegram buttons):

| Link | Opens | Focus |
|---|---|---|
| `/?do=masuk` / `pulang` | Check-in or check-out panel, camera on (permission is kept per site) | "Ambil foto dan check-in/out" |
| `/?do=log` | Log panel; draft starts if empty. `?generate=1` still works. | Aktivitas |
| Duty done | Toast "Masuk sudah tercatat 07.41" | h1 |

Remove the parameter with `history.replaceState`, as `GenerateLog.tsx:63-67` does.

## 5. Telegram

| Before | After | Sound |
|---|---|---|
| 07.45 masuk table | same, live | yes |
| 07.55 + 08.00 nudges | 07.55 only | yes |
| 16.45 pulang table | 17.00, when check-out opens | yes |
| 17.30, 20.00, 22.00 | same; Pulang added at 17.30 | yes |
| 23.00 (sound), 23.30 | 23.00 silent; 23.30 removed | no |
| 23.59 final | same | no |
| Holiday: admin switch | 07.45 holiday post | no |

Each nudge replies to its table and deletes the previous nudge (bot needs "Delete messages").

| Post | Before | After |
|---|---|---|
| Masuk table | `⏰ Absen masuk · Senin 14 Des · 07:45` … `Belum: Budi (Shelia)` | `⏰ Absen masuk ditutup 08.00` / `Senin, 14 Des · 3 dari 5 sudah masuk` / table / `📷 Absen masuk`. When all are done, line 1 becomes `✅ Semua sudah absen masuk`. |
| Masuk nudge | `Masih belum absen masuk Shelia: Budi, Sari` | `⏳ Absen masuk ditutup 5 menit lagi` / `Belum: Budi, Sari` |
| Pulang table | `⏰ Absen pulang · … · 16:45`, `Shelia  Log` | `🏠 Absen pulang dibuka 17.00` / `2 dari 5 lengkap` / `Pulang  Log` / `Log: MagangHub dan Logbook. Kosong: tidak dipakai.` / `📷 Absen pulang` `📝 Isi log` |
| Evening nudge | `Masih belum kirim log: Ayu, Budi` | `⏳ Belum lengkap · 17.30` / `Belum pulang: Budi, Sari` / `Belum kirim log: Budi, Ayu` |
| Final | `Tidak kirim log: …` | `🏁 Hasil Kamis, 24 Des · 3 dari 5 lengkap` / table `Masuk Pulang Log` / `Tidak lengkap: Budi (pulang, log), Ayu (log).` / `Lupa pulang? Ajukan koreksi absen dari Phoenix.` |
| Holiday | `🏖️ Libur hari ini · …` (edits tables) | `🏖️ Libur: Hari Raya Natal` / `Jumat, 25 Des · tidak ada pengingat hari ini.` / `Lanjut Senin, 28 Des. Masuk ditutup 08.00.` |
| Eve of holiday | none | Final adds `Besok libur: Hari Raya Natal. Pengingat lanjut Senin, 28 Des.` |

Table rules:
- Line 1 is the summary.
- Sort open rows first.
- Leave "not used" cells empty, with no "–".
- The widest line is 26 characters, so it fits 390 px.
- ✅ ⏳ ❌ have different shapes, so colour is not the only cue.

## 6. Motion

| Element | Motion | Time |
|---|---|---|
| Route change | New page fades in, rises 6 px; no exit; rail and header still. React `<ViewTransition>`, or `key={pathname}` with tailwindcss-animate `fade-in slide-in-from-bottom-1`. | 180 ms, `cubic-bezier(.2,.8,.2,1)` |
| Rail active item | Background and dot colour | 150 ms |
| Phone pill | Grows from 40 % width | 220 ms |
| Badge change | Number rolls (prototype `.roll`), one pop to 1.15 | 380 ms, pop 300 ms spring |
| Badge to 0 | Fade, scale to 0.4, leave DOM | 300 ms |
| Menu / sheet | Scale from 0.96 / slide up 40 px | 160 / 280 ms |
| Theme | Circular reveal (prototype) | 550 ms |
| First paint | No badge or clock motion | |
| Reduced motion | `index.css:149-156` already covers it | |

## 7. Accessibility

- Badge is `aria-hidden`; the link name is "Hari ini, 1 tugas belum selesai". Not a live region.
- Only one `nav` "Menu utama" renders at a time (`display: none` on the other).
- Phone targets 48 px. Keluar sits inside a menu, far from daily buttons.
- Avatar name "Menu akun, Ayu Pratiwi" with `aria-expanded`. The clock is `<time>`, not live.
- Notification titles start with the deadline, not an emoji.
- Telegram posts name open people in text, not only in the table.

## 8. Ranked changes

| # | Change | Effort |
|---|---|---|
| 1 | Check-out gap: Pulang in `missing()`, nudge and final; pulang alarm at `check_out_start`; alarm before check-out closes (`render.ts`, `remind.js`) | S |
| 2 | Copy from sections 4 and 5; period in times; extension name "Phoenix" | S |
| 3 | Deep links `?do=` with camera on and focus; Chrome click and Telegram URL buttons | M |
| 4 | Title, h1 focus, skip link, scroll padding (`AppShell.tsx`) | S |
| 5 | Account menu: Keluar per system, words, Tema radio; remove card Keluar | S |
| 6 | Flat rail, "Hari ini", header clock | S |
| 7 | Clear done notifications; snooze button | S |
| 8 | Rail badge, tab count, footer states | M |
| 9 | Phone bottom bar and account sheet | M |
| 10 | Schedule changes, nudge replies, delete old nudge | M |
| 11 | Holidays from `/holidays` for both channels | M |
| 12 | Route and badge motion | S |
| 13 | Later: personal Telegram message only to people with an open duty | L |
