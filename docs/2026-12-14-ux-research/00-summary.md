# UX research summary · 2026-12-14

Four researchers studied Phoenix. Each one wrote a full report in this folder:

- `01-flow-audit.md`: interaction counts and 17 friction findings, with file:line references.
- `02-interaction-cost.md`: 19 evidence-based principles, with sources.
- `03-patterns.md`: 12 patterns from best-in-class products, with sources.
- `04-a11y-visual.md`: WCAG 2.2 AA, visual, motion and responsive review, with contrast ratios.

This page combines them. Where the reports disagree, the "Decisions" section gives a proposal.

## 1. The numbers

| Per day | Today (with the logbook on its own site) | Possible | Change |
|---|---|---|---|
| Clicks | 31 | 5 | −84 % |
| Typed keys | 21 to 84 | 0 (edits optional) | −100 % |
| Decisions | 15 | 3 (2 photos, 1 report review) | −80 % |
| Visible waits | 13 | 2 (face verify ×2) | −85 % |
| Tab or site switches | 5 | 2 (both from a reminder) | −60 % |

The logbook costs 20 of the 31 clicks. It has no status, no reminder and no history anywhere. It is the highest risk of a missed duty.

## 2. The north star: one "Hari ini" checklist

All four reports arrive at the same shape:

```
Hari ini · 2 dari 4 selesai
 ✓ Masuk        08.02
 ✓ Log harian   Draf siap · 3 teks dari 7 commit     [Periksa & kirim]
 ○ Logbook      Terisi otomatis dari log harian
 ○ Pulang       mulai 17.00
```

- One row per duty. Shelia counts as two steps (Masuk, Pulang), so progress is honest.
- Only the next open step has the filled primary button.
- When all steps are done, the page collapses to one calm card with the times as proof, plus "Besok: masuk mulai 07.30". No confetti and no streak number.

## 3. Ranked recommendations

### A. Logbook (the current project)
1. **Write once, send to both.** One day record fills both logs:
   - date = today;
   - start and end = shift times (or real check-in and check-out times);
   - Activities = Aktivitas;
   - Status = Done, Target = Achieved (last used values);
   - Evidence = the repo link from the Generate settings;
   - Note = Kendala, or empty.
   Typing for the logbook drops to zero.
2. **One send, with a status per destination.** Send the reversible logbook row first and the irreversible MagangHub log last. Show "Terkirim 16.42 ✓" or "Gagal · Coba lagi" for each destination. Retry only the destination that failed. Before any MagangHub retry, read back today's log, so it is never sent twice.
3. **Add the logbook to every reminder:** the status card, the Telegram channel and the extension alarm.

### B. Daily flow
4. **Draft in the background.** Generate starts by itself on a workday afternoon, or at check-out. The AI wait (5–20 s) disappears.
5. **A held send instead of the confirm dialog.** The form is the review. After "Kirim", the page shows "Mengirim dalam 10 dtk · Batalkan". If the tab closes during the countdown, nothing is sent. Daily dialogs become a reflex, so users stop reading them.
6. **A one-button camera.** "Ambil foto & check-in" stays in one place. A reminder link opens the page with the camera already on.
7. **Fresh status.** Load the status again when the tab gets focus or the date changes. Remove "Muat ulang status".
8. **Move fixed data out of the way.** Show "Hari ini · Hadir · Titik kantor · Ubah" as one line, with the map behind "Ubah". Put Generate above the text fields.

### C. Reminders
9. **Close the check-out gap.** Telegram never nudges for check-out. The extension alarm fires 15 minutes before check-out opens. Add `pulang` to the Telegram nudge. Fire the alarm when the window opens. Disable the check-out button until 17.00 and show a countdown.
10. **Use public holidays.** Reminders know weekends only. Use MagangHub `/holidays`, which nginx already proxies.

### D. Accessibility and polish (bugs to fix in any case)
11. **Focus bugs (H).** "Check-in sekarang" focuses "Muat ulang status". "Isi log" focuses "Perbarui token". "Login" focuses "Tampilkan password". If the user then presses Enter, Phoenix does the wrong action. After a check-in or a send, focus drops to the page body.
12. **Phone overflow (H).** The Shelia card header needs 346 px but gets 293 px at 375 px, so the page scrolls sideways.
13. **Colour-only meaning (H).** The Shelia half of the Riwayat calendar uses colour only.
14. **Tokens (M).** Input borders have 1.4:1 contrast (minimum 3:1). The focus ring is a 1 px line. Some dark calendar tints are below 4.5:1.
15. **Structure (M).** Page titles never change. Undo toasts close after 4 s. Both "Keluar" buttons sit 8 px from frequent buttons.

## 4. Decisions where the reports disagree

| Topic | Options | Proposal |
|---|---|---|
| Review before the MagangHub send | Summary dialog plus undo (03) or held send only (01, 02) | Held send only. The form is the review. |
| Where the logbook PIN lives | Phoenix storage (direct call) or the logbook site (via the extension) | Open. The logbook site keeps the PIN in `sessionStorage`, which the browser deletes when the tab closes. The extension path therefore needs a logbook login every day. Decide in the logbook design. |
| Logbook start and end | Shift times (01) or real check-in and check-out times (02) | Ask the owner. Past rows used 08:00–17:00. |
| Note field | Kendala (01, 02) or empty | Ask the owner. Past rows left it empty. |
| Streaks | Ring and month grid, no streak number (all) | Month grid of complete days. Holidays and leave are neutral. |
| Command palette | Not worth it for 2 or 3 actions (03) | Skip. Add `Ctrl+Enter` on the primary action only. |

## 5. How to measure "best"

- Missed-duty days per month: target 0.
- Time from opening Phoenix to all done: target under 60 s plus reading.
- Typed characters on a normal day: target 0.
- Wrong or duplicate sends: target 0.
- UMUX-Lite (2 questions), once a month.
