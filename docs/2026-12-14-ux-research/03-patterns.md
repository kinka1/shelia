# 03 — Best-in-class patterns for the "Absen" page

Scope: daily-routine patterns the Absen page can copy. Daily steps: check-in, daily log (irreversible), logbook row (soon), check-out.

## 1. Product patterns

### 1.1 GOV.UK "Complete multiple tasks" (task list) — Fit: high
- **Pattern:** One list shows every task and its status.
- **How:** Each row has a task name and a status tag. "Completed" is plain text with no tag, so open tasks stand out. "Cannot start yet" is grey and not a link. The guide says: use the fewest statuses that work.
- **Why:** The user sees what is done and what is next in one look. Return visits start from the same page.
- **Absen sketch:** `Check-in ✓ 08.02` / `Log harian — Belum dikirim [Kirim]` / `Logbook — Belum diisi` / `Check-out — mulai 17.00` (grey).
- **Source:** https://design-system.service.gov.uk/patterns/complete-multiple-tasks

### 1.2 GOV.UK "Check answers" — Fit: high
- **Pattern:** A summary page before an irreversible submit.
- **How:** A summary list shows each answer with a "Change" link. The submit button is on this page only.
- **Why:** The user checks all data in one place. Errors stop before the final step.
- **Absen sketch:** "Kirim" opens a dialog with the three texts (short preview, character count), the date, and `Kirim permanen`. Each block has `Ubah`.
- **Source:** https://design-system.service.gov.uk/patterns/check-answers

### 1.3 Gmail Undo Send — Fit: high
- **Pattern:** Delay an irreversible action for a few seconds, with a cancel.
- **How:** Gmail holds the message for 5–30 seconds and shows "Undo". After the window, the message goes.
- **Why:** Users often see a mistake just after the click. The delay gives them a last exit.
- **Absen sketch:** After `Kirim permanen`, a toast shows `Mengirim dalam 10 dtk · Batalkan`. The hub calls the external site only after the countdown. If the tab closes first, nothing goes and the row stays "Belum dikirim" (safe default).
- **Source:** https://support.google.com/mail/answer/2645922

### 1.4 Toggl Track "My Activity" and Timing — Fit: high
- **Pattern:** The tool drafts the day; the user only reviews.
- **How:** A timeline shows apps and calls. "Auto-log day" drafts entries for the whole day. Timing has a "Review" screen for unassigned time.
- **Why:** Toggl's own words: "logging becomes a quick review instead of rebuilding your day from memory."
- **Absen sketch:** The existing `Generate` becomes the default first step, not an extra button: `Buat draf dari 7 commit hari ini`. All fields fill at once. The user edits, then sends.
- **Sources:** https://toggl.com/product/my-activity , https://tidbits.com/2020/04/08/timing-2-helps-track-and-manage-your-working-hours/

### 1.5 Notion AI, Gmail "Help me write", Copilot PR summary — Fit: high
- **Pattern:** AI output is a draft with explicit accept, retry, or discard.
- **How:** Notion offers accept, discard, or try again. Gmail offers "Insert" or "Close", plus refine (Shorten, Elaborate). Copilot says: review the summary before you save; it does not update on later pushes.
- **Why:** The user stays the author. Retry is cheap, so a bad draft costs one click.
- **Absen sketch:** Each text field shows a small `Draf AI` badge until the user edits it. Per field: `Buat ulang` and a live counter `142/100 ✓`. A note: `Commit baru setelah draf tidak masuk — Buat ulang`.
- **Sources:** https://www.notion.com/help/notion-ai-faqs , https://support.google.com/mail/answer/13955415 , https://docs.github.com/en/copilot/how-tos/copilot-on-github/copilot-for-github-tasks/create-a-pr-summary

### 1.6 Buffer composer — Fit: high
- **Pattern:** Write once, customize per destination, preview per destination.
- **How:** The user writes one base post and selects channels. "Customize for each network" opens one box per network. A preview shows each result.
- **Why:** Shared content is typed once. Destination rules (limits, extra fields) stay visible.
- **Absen sketch:** The three texts are shared. Below them, a `Logbook` section shows only its extra fields (start, end, status, target, note, evidence link). The activities text is reused, with an `Ubah khusus logbook` toggle.
- **Source:** https://support.buffer.com/articles/how-do-i-schedule-posts-for-multiple-social-channels-at-the-same-time-XNPoSegb1W

### 1.7 GitHub Actions run view — Fit: high
- **Pattern:** Per-step status, and re-run of failed steps only.
- **How:** Each job shows its own status. "Re-run failed jobs" repeats only the failures. Earlier attempts stay visible.
- **Why:** One failure does not force the user to repeat the successes. For an irreversible destination, this is essential.
- **Absen sketch:** After send: `Situs magang — Terkirim 16.42 ✓` / `Logbook — Gagal (timeout) · Coba lagi`. A "Terkirim" row never shows a send button again.
- **Source:** https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs

### 1.8 Harvest "copy previous timesheet" and Range suggested items — Fit: high
- **Pattern:** Prefill today from yesterday, with a one-click clear.
- **How:** Harvest copies rows from the last timesheet, with a link to clear them. Range shows items from connected tools in a side panel to drag into the check-in.
- **Why:** Most daily rows repeat. Typing becomes checking.
- **Absen sketch:** Logbook row opens with `08.00–17.00`, status and target from the last row, and a line `Disalin dari kemarin · Kosongkan`. Commits show as chips the user can add to the text.
- **Sources:** https://www.getharvest.com/blog/2009/12/new-feature-duplicate-timesheet , https://www.range.co/help/article/how-to-write-your-first-check-in

### 1.9 Apple Pay sheet and Stripe Link — Fit: high (check-in)
- **Pattern:** One tap opens one sheet with prefilled data; one confirm.
- **How:** Apple's guideline: the button opens the sheet at once, with no intermediate screens, and the sheet shows essential data only. Stripe Link fills saved details after one field.
- **Why:** No navigation and no typing. The confirm is the only decision.
- **Absen sketch:** `Check-in` opens a dialog with the camera preview already live, the current time, and one button `Ambil foto & check-in`. Errors show inside the same dialog.
- **Sources:** https://developer.apple.com/design/human-interface-guidelines/apple-pay , https://stripe.com/payments/link

### 1.10 Geekbot and Basecamp automatic check-ins — Fit: medium
- **Pattern:** A scheduled question; reminders stop when you answer.
- **How:** The bot asks at a set time. It reminds a few times if there is no answer, then posts the answers to a channel.
- **Why:** Reminders know the state, so they do not nag.
- **Absen sketch:** Telegram and extension reminders deep-link to the open task (`/absen#log`). They stop for a step once its status is done.
- **Sources:** https://zapier.com/blog/asynchronous-standups-geekbot/ , https://basecamp.com/learn/beyond-the-basics/automatic-check-ins

### 1.11 Superhuman "Inbox Zero" and Linear — Fit: medium
- **Pattern:** A calm, earned end state (Superhuman). Instant feedback and keyboard-first work (Linear).
- **How:** At zero, Superhuman shows a new photo each day, not an empty list. It counts a **weekly** streak, not a daily one. Linear updates the UI locally first and syncs later.
- **Why:** The end state feels like a reward, not a blank page. A weekly streak forgives one bad day.
- **Absen sketch:** When all steps are done, the list collapses into one calm card (see 2.3). Use optimistic UI for local drafts only, never for check-in or the irreversible send.
- **Sources:** https://blog.superhuman.com/how-superhuman-chooses-inbox-zero-images/ , https://help.superhuman.com/article/480-inbox-zero-philosophy , https://linear.app/blog/invisible-details

### 1.12 Apple Fitness rings, GitHub graph, Duolingo streak freeze — Fit: medium
- **Pattern:** Daily completion as a shape; history as a grid; grace for missed days.
- **How:** Three rings close as goals are met. GitHub fills a cell per day. Duolingo lets users "freeze" a day.
- **Why:** Progress is visible without numbers. But a study found streaks push effort toward the metric, and hard resets cause stress.
- **Absen sketch:** A small three-segment ring in the header (attendance, log, logbook). Calendar cells fill by completion level. Weekends, holidays and leave do not count; no reset to zero.
- **Sources:** https://www.apple.com/watch/close-your-rings/ , https://arxiv.org/abs/2006.02371 , https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/

## 2. Answers

### 2.1 What the best "today" screens have in common
- One primary action at a time. Only the next open step gets the primary button.
- Status of every step in one look. Done steps recede (GOV.UK: plain text, no tag).
- The order on screen matches the order of the day.
- A clear "what is next" line, with a time (`Check-out mulai 17.00`).
- A completion state that looks different from the to-do state (Things 3 empty Today, Superhuman zero).
- No extra content. Forms open in place; they do not push the status off screen.

### 2.2 One input, several destinations
Combine Buffer and CI:
1. Write the shared content once.
2. Show destination-specific fields only where needed.
3. Show one row per destination with a status: `Belum` · `Mengirim…` · `Terkirim 16.42` · `Gagal · Coba lagi`.
4. Retry only the failed destination.
5. Make each destination idempotent: a "Terkirim" destination cannot send again.
6. Put a check-answers step and the undo window in front of the irreversible destination only.

### 2.3 A satisfying "done for today" moment (peak-end rule)
People judge an experience by its peak and its end (NN/g: https://www.nngroup.com/articles/peak-end-rule/).
- **End explicitly.** Show proof: check-in time, send time, check-out time.
- **Say what is next.** `Besok: check-in mulai 07.30.` NN/g cites TurboTax: celebrate relief, no upsell.
- **One calm change.** The card shifts to a "done" color; a check draws in about 300 ms. Respect `prefers-reduced-motion`.
- **Quiet long-term reward.** The day cell in the calendar fills.
- **Avoid:** daily confetti, mascots, guilt copy, streak resets. Daily confetti soon loses value and feels childish at work.
- **Avoid negative peaks.** A silent failure in the middle weighs more than a good end. Always show the true result of the irreversible send.

### 2.4 Keyboard and command palette
- A full command palette is not worth it for 2–3 actions. Superhuman's case for it needs "a healthy feature set" (https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/).
- Do the cheap parts: autofocus the next open field, `⌘/Ctrl+Enter` to submit, a logical tab order, a visible focus ring.
- If the app already has a global command menu, add `Check-in`, `Generate`, and `Kirim log` to it. Otherwise, skip it.

## 3. Ranked top 8 patterns to adopt

1. **Today task list with status** (GOV.UK + Fitness rings)
   Header `Hari ini · 2 dari 4 selesai` with a small ring.
   Rows: `Check-in ✓ 08.02` / `Log harian — Belum dikirim [Kirim]` / `Logbook — Belum` / `Check-out — mulai 17.00`.

2. **Draft first, review second** (Toggl My Activity + Notion AI + Copilot)
   Opening the log form shows `Buat draf dari 7 commit hari ini` as the primary button.
   Each field gets a `Draf AI` badge, `Buat ulang`, and a counter `142/100 ✓`.

3. **Check answers + undo window before the irreversible send** (GOV.UK + Gmail)
   `Kirim` opens a summary dialog with `Ubah` per text and `Kirim permanen`.
   A toast then shows `Mengirim dalam 10 dtk · Batalkan`.

4. **One composer, per-destination status, retry failed only** (Buffer + GitHub Actions)
   Shared texts on top; the logbook-only fields sit below them.
   After send: `Situs magang — Terkirim 16.42 ✓` / `Logbook — Gagal · Coba lagi`.

5. **Prefill from yesterday and from commits** (Harvest + Range)
   Logbook row opens with `08.00–17.00`, last status and target.
   A line shows `Disalin dari kemarin · Kosongkan`; commit chips sit beside the text.

6. **One-tap check-in sheet** (Apple Pay + Stripe Link)
   `Check-in` opens one dialog with a live camera, the time, and `Ambil foto & check-in`.
   No extra screen; errors show in the same dialog.

7. **Calm, explicit "done" state** (Superhuman + peak-end rule)
   The list collapses to `Semua beres hari ini` with the three times as proof.
   Below it: `Besok: check-in mulai 07.30`; a short check animation, no confetti.

8. **State-aware reminders and quiet history** (Geekbot + GitHub graph + streak grace)
   Reminders deep-link to the open step and stop when it is done.
   Calendar cells fill by completion; `16/17 hari lengkap`; weekends and leave do not count; no daily streak.
