# 05 · First run, login and connections

Scope: a new intern from zero to fully set up, plus every connect, fix and disconnect moment. I read the code and reports 00 to 04. I did not log in anywhere. Mockup: `mock-first-run.html` (5 frames and state strips).

## 1. Current state

A new intern must find **5 places**: the Shelia card, the MagangHub card, the extension zip, a 24 px gear icon and a 13 px rail link. Nothing shows the order, the progress or what is optional. My estimate is 25 clicks, plus a web search for a DeepSeek key.

| # | Where | Problem | Sev |
|---|---|---|---|
| C1 | `Absen.tsx:126-129` | The first screen shows 3 problems at the same time: "Belum login", the login form and "Pasang ekstensi dulu". Nothing says what to do first. | H |
| C2 | `maganghub.ts:14-18`, `MagangHubCard.tsx:157` | MagangHub "Keluar" also deletes all repo tokens, the DeepSeek key and the draft. There is no confirm and no undo. The Logbook evidence link then becomes empty (`logbook.ts:100-107`). | H |
| C3 | `GenerateLog.tsx:246` | "Hapus semua" sits next to "Simpan", with no confirm and no undo. | H |
| C4 | `MhConnect.tsx:25-41`, `background.js:108-116` | After the install, Chrome reloads the tab. The dialog closes, and the intern sees no "terpasang" moment. While Phoenix waits, nothing moves. | M |
| C5 | `MhConnect.tsx:27-35` | No warning to keep the folder or to keep Developer mode on (from Chrome 133, Chrome disables the extension when it is off). Nothing says that a phone cannot install it. | M |
| C6 | `LoginPage.tsx:20,34-48`; `shelia.ts:43-46` | Login is a small card. One generic error sits above the form. Nothing says what Phoenix keeps. When the session expires, Phoenix deletes the NIK (WCAG 3.3.7). | M |
| C7 | `GenerateLog.tsx:117,150,240-242` | The entry point is a gear icon. "Simpan" checks only that fields are not empty, so a bad token fails later. One checkbox shows all secrets. There is no DeepSeek key link. Line 222 has an em dash. | M |
| C8 | `LogbookRow.tsx:31-47,105-115`; `MagangHubCard.tsx:169,207` | Logbook connect shows only inside the MagangHub form. The PIN field blocks password managers (`autoComplete="off"`) and has no 6-digit check. The button says "Masuk", like check-in. After a PIN change, the row shows a raw error and 3 buttons. | M |
| C9 | `TelegramFooter.tsx:12-21` | The Telegram invite is a small rail link with no reason and no state. On a phone, it is hidden in the menu. | M |
| C10 | `SheliaCard.tsx:148`, `MagangHubCard.tsx:157`, `LogbookRow.tsx:27`; `SessionProvider.tsx:65-74` | There are 3 Keluar buttons, each 8 px from a frequent button. Shelia Keluar keeps the PIN and the keys, so it is not a real exit. | M |
| C11 | `AppShell.tsx:93,129-151` | The menu shows "MagangHub" with a dash for "not done", and no Logbook column. It has no Keluar and no connections link. | L |

## 2. References

| Source | Lesson → applied as |
|---|---|
| [GOV.UK task list](https://design-system.service.gov.uk/components/task-list/), [multiple tasks](https://design-system.service.gov.uk/patterns/complete-multiple-tasks/) | A status label per task and a summary above the list → "3 dari 6 siap" |
| [Nunes and Drèze 2006](https://ideas.repec.org/a/oup/jconrs/v32y2006i4p504-512.html) | 2 free stamps: 34 % finished the card, against 19 % with none → login is step 1, so the list opens at "1 dari 6" |
| [Appcues checklists](https://docs.appcues.com/checklist-best-practices), [NN/g tutorials](https://www.nngroup.com/articles/onboarding-tutorials/) | Early momentum and value per item. Users skip tours → no tour, help inside each step |
| [Chrome externally_connectable](https://developer.chrome.com/docs/extensions/reference/manifest/externally-connectable), [MDN](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/externally_connectable) | A reply to a message is the only proof that the extension is installed → detect with `hello` |
| [Chrome Load unpacked](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world), [Developer mode note](https://groups.google.com/a/chromium.org/g/chromium-extensions/c/cTdMVtxxooY) | Unpacked extensions stop when Developer mode is off → illustrated steps and a "keep it on" note |
| [Extension Workshop](https://extensionworkshop.com/documentation/develop/onboard-upboard-offboard-users) | Start onboarding from the install event → the reload continues the step |
| [web.dev sign-in](https://web.dev/articles/sign-in-form-best-practices), [WCAG 3.3.8](https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html) | Autocomplete tokens, a show toggle, paste and password managers allowed |
| [Cloud Four codes](https://cloudfour.com/thinks/simple-one-time-passcode-inputs/) | One real input is the most robust → the PIN cells are CSS only |
| [NN/g masking](https://www.nngroup.com/articles/stop-password-masking/), [CCS 2024 study](https://authenticationresearch.cc.gatech.edu/masking.html) | Masking did not change typo rates → masked, with a toggle per field |
| [Stripe keys](https://docs.stripe.com/keys), [GitLab prefill](https://docs.gitlab.com/user/profile/personal_access_tokens/) | Paste the key when it is shown; prefill the token form → "langsung tempel"; keep the existing prefill |
| [DeepSeek balance](https://api-docs.deepseek.com/api/get-user-balance), [errors](https://api-docs.deepseek.com/quick_start/error_codes) | `/user/balance` checks a key at no cost; error 402 means no balance → check on paste, "Saldo habis" state |
| [Zapier connections](https://help.zapier.com/hc/en-us/articles/8496290788109), [Plaid update mode](https://plaid.com/docs/link/update-mode/) | Put "Expired" next to Reconnect and ask before the break → one fix per Koneksi row |
| [NN/g confirm](https://www.nngroup.com/articles/confirmation-dialog/), [Smashing](https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces/) | Confirm only what you cannot undo, with specific labels → undo for Putuskan, one dialog for Keluar semua |

## 3. Target design

### 3.1 Structure
- First run: full-page login (`/masuk`), then `/siapkan`, then Hari ini.
- A rail item, "Siapkan Phoenix", shows a count until each step is done or skipped. "Koneksi" stays after that.
- While a required step is open, Hari ini shows one card: "Siapkan Phoenix dulu · 1 dari 3 wajib · Lanjutkan".
- To resume, the intern opens the page. Each status comes from a real check: a token exists, `hello` answers, the MagangHub token is valid. Phoenix stores only `setup.skip` and the Telegram answer.

| # | Step | Type | Done when |
|---|---|---|---|
| 1 | Masuk ke Shelia | Wajib | token saved (20 s) |
| 2 | Ekstensi Chrome | Wajib | `hello` answers (2 min) |
| 3 | MagangHub | Wajib | token valid, automatic (0 to 1 min) |
| 4 | Channel Telegram | Disarankan | the intern answers "Sudah gabung". Phoenix cannot see members (30 s) |
| 5 | Generate dari commit | Disarankan | saved and checked (3 min) |
| 6 | Logbook | Opsional | connected, or "Tidak pakai" (1 min) |

Telegram comes before Generate because it takes one tap. The Logbook comes last because only some interns use it, and it uses the Generate repo link. On a phone, Telegram moves up and the extension step shows "Di laptop". Result: 1 place instead of 5, and about 19 clicks, most of them in Chrome's own install.

### 3.2 Screens (see the mockup)

**Login (frame 1).** A dark panel says what Phoenix does and shows "Langkah 1 dari 3 yang wajib".
```
[✓ Akses kantor terverifikasi]   Selamat datang di Phoenix
NIK        [2024110012          ]   inputmode=numeric, autocomplete=username
Password   [••••••••••  Tampilkan]  autocomplete=current-password
[      Masuk dan lanjutkan       ]
Password hanya dipakai untuk masuk. Phoenix menyimpan sesi Shelia di browser ini, bukan password Anda.
```
Other states: session expired (NIK kept); wrong password (error under the field); "Coba lagi dalam 42 dtk" (from `retryAfter`); "Selamat datang lagi, Ayu" for a known user in a new browser (from `/remind-api/me`).

**Siapkan (frame 2).** The "Hari ini" grid: the list on the left, the active step on the right. Done rows show the time and the result as proof. After the 3 required steps, a calm banner appears: "Yang wajib sudah lengkap · Buka Hari ini".

**Extension (frame 3).** Three illustrated cards: Unduh dan ekstrak, Buka halaman ekstensi [Salin alamat], Developer mode lalu Load unpacked. A detector shows "Menunggu ekstensi terpasang". Before the download, Phoenix writes `sessionStorage['setup.resume']='ext'`. After Chrome reloads the tab, Phoenix shows "Terdeteksi" and calls `extToken(false)`. It calls `extToken(true)` only if that call fails. A phone or a browser that is not Chrome gets "Bagikan link" (`navigator.share`) at once.

**Logbook** (a dialog on the laptop, a bottom sheet on the phone):
```
Hubungkan Logbook · Hanya kalau mentor memakai Logbook.
Email [ayu@contoh.id]          PIN [• • • • _ _]  Tampilkan PIN
Disimpan hanya di browser ini. Dikirim langsung ke situs Logbook.
[Hubungkan Logbook]  [Saya tidak pakai Logbook]
```
The PIN is one input (maxlength 6, `current-password`). After the 6th digit, Phoenix checks the PIN by itself.

**Generate (frame 2).** On blur, each token gets one check ("Bisa membaca repo · berlaku sampai 14 Des 2027"). The key gets a `/user/balance` check. Each field has its own Tampilkan button. After save, a value shows only its last 4 characters. A link opens "Buat key di DeepSeek".

**Telegram** (inline in the row):
```
Tabel absen jam 07.45 dan 16.45, dan pengingat kalau ada yang belum.
[Buka di Telegram ↗] [Salin link]  →  (tab visible again) Sudah gabung? [Ya, sudah] [Nanti]
```

**Koneksi (frame 4).** Each row has a tile, a purpose, a health pill (label, icon, tint), a detail line, one fix and a "⋯" menu. The rows stay in a fixed order. The header shows "5 dari 6 sehat" and a button for the broken item. A side card shows "Disimpan di mana?".

### 3.3 Health states

| Pill | Triggers | Fix |
|---|---|---|
| Terhubung, green ✓ | the last check passed | (none) |
| Segera berakhir, amber clock | MagangHub `exp` in less than 60 min; repo token expires in less than 14 days (GitLab `personal_access_tokens/self`, GitHub expiry header); a new extension version | Perbarui sekarang / Buat token baru / Unduh versi baru |
| Perlu tindakan, red alert | Shelia 401; MagangHub rejects the token; Logbook rejects the PIN; repo 401; DeepSeek 402; `hello` stops after it worked | Masuk lagi / Sambungkan lagi / PIN baru inline / Isi saldo / Cara menyalakan |
| Belum diatur, grey dashed | never set, or disconnected | Hubungkan |

A network failure is not red. It shows "Belum bisa dicek · Cek lagi" in amber.

### 3.4 Disconnect, Keluar, trust
- **Putuskan** (row menu): no dialog. A toast, "MagangHub diputus · Batalkan", stays 10 s while Phoenix keeps the value in memory. Each disconnect removes only its own keys.
- **Keluar dan hapus semua**: the only confirm dialog. It lists each item it deletes and says that the accounts do not change. Focus starts on "Batal".
- **Trust copy:** say where ("hanya di browser ini") and the route ("langsung ke situs Logbook", or "lewat server Phoenix, tidak disimpan"; the API log is in memory and redacted). Say what goes to the AI ("pesan commit dan nama file, bukan kode"). Say the limit: "Tidak dienkripsi. Pakai Phoenix di laptop sendiri."

## 4. Motion (prototype tokens `--ease`, `--spring`)

| Moment | Motion | Time |
|---|---|---|
| Step done | Dot pop, check draw, ripple; segment fill with 120 ms stagger; count roll | .5 / .45 / .7 / .6 s |
| Next step | Panel view transition; focus moves to its heading | .22 + .42 s |
| Waiting | Two rings, 1.2 s apart; a hint opens after 90 s | 2.4 s loop |
| Found | Tile turns green with pop and ripple; the MagangHub spinner starts 400 ms later, and a second tick follows with no click | .5 + .8 s |
| Required done | Banner rises; one sheen on "Buka Hari ini"; no confetti | .5 / 1.1 s |
| Health change | Pill cross fade; rows never move | .3 s |
| Reduced motion | All off; text carries the meaning | 0 |

## 5. Accessibility
- The checklist is an `<ol>`. Each status is text, not only colour. The segment bar is `aria-hidden`.
- One polite live region announces "Ekstensi terpasang" once, not on every poll.
- Focus goes to the Siapkan `h1` after login and to the next heading after a step. It returns to the trigger after a dialog. It never drops to `body`.
- Fields use `aria-invalid` and `aria-describedby`, and paste works everywhere. Toggles use `aria-pressed`.
- Targets: 32 px or more on the laptop, 44 px on the phone, 48 px for the sheet button.
- New red token `#C0123F` on its tint: about 5.5:1. The dark value `#FF8FA5`: about 7:1.

## 6. Ranked changes

| # | Change | Fixes | Effort |
|---|---|---|---|
| 1 | Each disconnect removes only its own keys. Add undo to "Hapus semua". | C2, C3 | S |
| 2 | The extension step survives the reload and continues by itself. Add the device check and the 2 notes. | C4, C5 | S |
| 3 | "Siapkan Phoenix" page, rail item and the Hari ini setup card | C1, C9 | M |
| 4 | First-run login: field errors, NIK kept, autocomplete, countdown, trust line | C6 | S |
| 5 | Koneksi page with health, one fix per row, undo and "Keluar dan hapus semua". Remove the card Keluar buttons. | C8, C10 | M |
| 6 | Logbook: one numeric input, autofill, check at 6 digits, "Hubungkan", inline PIN fix. Open it without MagangHub. | C8 | S |
| 7 | Generate: check on blur, balance, toggle per field, last-4 mask, key link, expiry | C7 | M |
| 8 | Telegram step. Menu: Logbook column, "ya/belum", Koneksi link, Keluar | C9, C11 | S |
| 9 | Red dot on the avatar and a Koneksi badge while a connection is broken; a version file next to the zip | (new) | S |

## 7. Open questions
- Does Shelia have a reset-password route? The mockup line needs a check.
- Is the Logbook email the same as the Access email? If yes, Phoenix can fill it in.
- Should secrets move into the extension's `chrome.storage`? It is L effort, and Generate on the phone would stop working. I do not recommend it now.
