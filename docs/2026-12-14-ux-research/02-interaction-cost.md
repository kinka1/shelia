# 02 — Interaction cost and automation

Role: interaction cost and automation researcher.
Goal: cut the daily work of three tasks (attendance, daily log, logbook) to the minimum. Keep the user in control.

## Baseline (KLM estimate)

KLM operators: K = 0.28 s per keystroke, P = 1.1 s to point, H = 0.4 s to move hands, M = 1.35 s per mental step ([KLM](https://en.wikipedia.org/wiki/Keystroke-level_model)).

| Task | Manual (estimate) | Target |
|---|---|---|
| Logbook row, 8 fields | 8 × (M + P + click) ≈ 21 s, plus ~300 chars typed ≈ 84 s. Total ≈ 1.8 min | 0 fields typed. M + P + click ≈ 3 s, plus reading |
| Daily log, 3 texts | Wait for Generate, read ~60 words (~15 s), send | Same reading, no wait |
| All three | 3 places, 3 memory checks | 1 screen, 1 send, check-in, check-out |

KLM does not count reading time. Reading is the one cost we keep on purpose.

## 1. Measure and reduce interaction cost

**P1. Count mental steps, not clicks.**
- Evidence: NN/g defines interaction cost as the sum of mental and physical effort to reach a goal ([NN/g](https://www.nngroup.com/articles/interaction-cost-definition/)). In KLM, one mental step (1.35 s) costs more than one point (1.1 s).
- Apply: Remove decisions first, then movements. Each field that the user must think about costs at least 1.35 s.

**P2. Give each state one primary action, with a keyboard path.**
- Evidence: Fitts's law: target time grows with distance and falls with size ([NN/g](https://www.nngroup.com/articles/fitts-law/)). Hick's law: decision time grows with the number of choices ([Laws of UX](https://lawsofux.com/hicks-law/)). One keystroke (0.28 s) is faster than hand move plus point (1.5 s).
- Apply: Show one large primary button per state ("Masuk", "Pulang", "Kirim semua"). Bind `Ctrl+Enter` to it. Open the camera when the page opens, and let `Space` take the photo.

**P3. Keep the memory on the screen, not in the head.**
- Evidence: Cognitive load falls when the interface holds what users must otherwise remember ([NN/g](https://www.nngroup.com/articles/minimize-cognitive-load/)).
- Apply: Show a "Hari ini" checklist with three rows and their status. The user never asks "Did I send today?".

## 2. Enter once, use everywhere

**P4. Do not ask for data that the system already has.**
- Evidence: GOV.UK: "only ask for a piece of information once within a single journey". Pre-populate fields when the same data is needed again ([GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/)). Baymard rates prefilled user data "essential", because re-typing is tedious ([Baymard #568](https://baymard.com/guidelines/568-prefilling-user-data)). Wroblewski makes the same rule central ([Web Form Design](https://rosenfeldmedia.com/books/web-form-design/)).
- Apply: Build one "day record" and map it to both logs:
  - date: today;
  - start and end: check-in and check-out times from attendance;
  - activities: the "aktivitas" text;
  - note: the "kendala" text, or empty;
  - status and target: last-used values;
  - evidence link: the commit range URL.

**P5. Defaults stick, so make them correct and visible.**
- Evidence: Users seldom change defaults. Design as if they never will ([NN/g](https://www.nngroup.com/videos/the-danger-of-defaults/)).
- Apply: Show each prefilled value as a plain editable field. Show its source ("dari absen 08.02"). Use the last edit of "status" and "target" as the next default.

**P6. Move complexity into the app (Tesler's law).**
- Evidence: Each process has complexity that you cannot remove. You can only choose who carries it ([Laws of UX](https://lawsofux.com/teslers-law/)).
- Apply: The app carries field mapping, time formats, character minimums and commit lookup. The user carries one question only: "Is this text true?"

## 3. Automation with human review

**P7. Set the level of automation per stage, by reversibility.**
- Evidence: Parasuraman, Sheridan and Wickens split automation into four stages: acquire, analyze, decide, act. Each stage can have its own level. Set it by the cost of a wrong action ([IEEE 2000](https://ieeexplore.ieee.org/document/844354)).
- Apply:

| Step | Level |
|---|---|
| Fetch commits, write drafts | Full auto, in background |
| Fill logbook row | Auto; user can edit |
| Send logbook row (reversible) | Goes with the one send; undo available |
| Send daily log (irreversible) | User approves with one action |
| Check-in face photo | User only. Do not automate presence. |

**P8. Make verification cheap, or users will not verify.**
- Evidence: Overreliance on AI is a cost-benefit choice. Explanations reduce it only when they reduce the cost of checking ([Vasconcelos et al. 2023](https://arxiv.org/abs/2212.06823)).
- Apply: Show the source commits next to each text. Show a live counter ("132/100") per field. The user checks facts against sources in seconds.

**P9. Add friction only on anomalies.**
- Evidence: Cognitive forcing functions cut overreliance, but users rated them lowest ([Buçinca et al. 2021](https://arxiv.org/abs/2102.09692)). Reliable automation makes people complacent ([Parasuraman & Manzey 2010](https://journals.sagepub.com/doi/10.1177/0018720810376055)). AI suggestions change what people write, and most do not notice ([Jakesch et al. 2023](https://arxiv.org/abs/2302.00560)).
- Apply: Stop the flow only when a check fails:
  - a text is very similar to yesterday;
  - the app found no commits today;
  - new commits arrived after the draft;
  - a text has fewer than 100 characters.

  On a normal day, show no extra dialog.

**P10. Support fast correction, without modes.**
- Evidence: Microsoft guideline 9: make it easy to edit, refine or recover when the AI is wrong ([Amershi et al. 2019](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/)). Raskin: modes cause errors, because users act from habit ([The Humane Interface](https://en.wikipedia.org/wiki/The_Humane_Interface)).
- Apply: Show drafts as editable text areas at once. Do not add an "Edit" button. Offer "Generate ulang" per field.

## 4. Irreversible actions and "send all"

**P11. Use a delayed send with undo, not a daily confirm dialog.**
- Evidence: Users click "OK" from habit, whatever the warning says. Undo protects work; warnings do not ([Raskin, A List Apart](https://alistapart.com/article/neveruseawarning/)). Confirmations work only when rare and specific ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/)). Gmail holds a message 5–30 s so the user can cancel ([Google Help](https://support.google.com/mail/answer/2645922)).
- Apply: After "Kirim semua", hold the irreversible send for 10 s. Show "Mengirim dalam 10 dtk · Batalkan". Hold it in the extension background, so a closed tab does not lose it. A daily dialog becomes a reflex in a few days.

**P12. Make the review screen the confirmation.**
- Evidence: GOV.UK "Check answers" lets users review all input before they submit ([GOV.UK](https://design-system.service.gov.uk/patterns/check-answers/)).
- Apply: The "Hari ini" screen shows both destinations and all values. Label the button with its effect: "Kirim log & logbook 14 Des".

**P13. Send to each destination as an independent step. Report each one.**
- Evidence: A retry must not repeat a side effect. Idempotency keys prevent this ([Stripe docs](https://docs.stripe.com/api/idempotent_requests)). Keep all user input after an error ([Baymard](https://baymard.com/learn/checkout-flow-ux-optimization)).
- Apply:
  1. Check all destinations first: session valid, extension connected, minimums met. If one check fails, do not send.
  2. Send the reversible logbook row first. Send the irreversible daily log last.
  3. Use one key per date and destination. Before a retry of the daily log, read back whether today's log exists.
  4. Show status per destination: "Log harian ✓ 17.05", "Logbook ✗ sesi habis · Coba lagi". Retry only the failed one. Keep the text.

## 5. Never forget a task

**P14. Attach the prompt to an event at a natural break.**
- Evidence: Event-based reminders work better than time-based ones, because time-based tasks need self-started clock checks ([Prospective memory](https://en.wikipedia.org/wiki/Prospective_memory)). Notifications at task breakpoints cut frustration and resumption cost ([Iqbal & Bailey 2010](https://www.interruptions.net/literature/Iqbal-TOCHI10.pdf)). If-then plans raise goal attainment, d = 0.65 ([Gollwitzer & Sheeran 2006](https://doi.org/10.1016/S0065-2601(06)38002-1)). Behavior needs motivation, ability and a prompt at the same moment ([Fogg](https://behaviormodel.org/)).
- Apply: Make "Pulang" the trigger. After check-out, show the ready drafts at once: "Pulang tercatat. Log siap dikirim." The app builds in the plan "after check-out, I send the logs".

**P15. Remind in the periphery. Notify once, only when needed.**
- Evidence: Calm technology asks for the smallest possible amount of attention and uses the periphery ([Amber Case](https://oreilly.com/content/principles-calm-technology-we-are-not-bad-at-technology-technology-is-bad-at-us)). Notifications batched three times a day improved attention and mood. Hourly batches did not help. No notifications raised anxiety ([Fitz et al. 2019](https://scholars.duke.edu/publication/1402953)).
- Apply: Show the open-task count on the extension badge. Send at most one notification per task window, and only when the task is open. When all tasks are done, stay silent.

**P16. Show progress, not streak pressure.**
- Evidence:
  - Unfinished tasks stay in mind (Zeigarnik, [Laws of UX](https://lawsofux.com/zeigarnik-effect/)).
  - Effort rises near a goal ([Kivetz et al. 2006](https://business.columbia.edu/sites/default/files-efs/pubfiles/1200/goalgradient.pdf)).
  - Broken streaks cut later engagement, most when users blame themselves. Repair reduces the drop ([Silverman & Barasch 2023](https://doi.org/10.1093/jcr/ucac029)).
  - One missed day does not stop habit formation ([Lally et al. 2010](https://doi.org/10.1002/ejsp.674)).
  - Eyal's test: build habits only if they improve the user's life ([Nir Eyal](https://www.nirandfar.com/morality-of-manipulation/)).
- Apply: Show "2/3 selesai" for today and a month grid of complete days. Do not show a streak number. Mark holidays and leave as neutral. Use no variable rewards.

## 6. Perceived speed

**P17. Do slow work early. Use optimistic UI only for reversible actions.**
- Evidence: 0.1 s feels instant, 1 s keeps flow, 10 s loses attention ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)). Productivity rises when the response is under 400 ms ([Doherty, Laws of UX](https://lawsofux.com/doherty-threshold/)). Skeleton screens suit waits under 10 s ([NN/g](https://www.nngroup.com/articles/skeleton-screens/)).
- Apply:
  - Generate the drafts at check-out or on page open, before the user asks.
  - Show a skeleton in the text areas while a draft loads.
  - Show the logbook row at once with "menyimpan…".
  - Do not show "Terkirim" for the daily log before the server confirms.

## 7. "Best UX" in measurable terms

**P18. Define "best" with numbers.**
- Evidence: KLM predicts expert task time. The average SUS score is about 68 ([MeasuringU](https://measuringu.com/sus/)). UMUX-Lite gives a SUS-like score with two items ([Lewis et al. 2013](https://dl.acm.org/doi/10.1145/2470654.2481287)).
- Apply: Track these:
  - missed-task days per month (target 0);
  - time from open to all done (target under 60 s plus reading);
  - typed characters on a normal day (target 0);
  - wrong or duplicate sends (target 0);
  - UMUX-Lite, once a month.

**P19. Keep the interface stable, so habits stay safe.**
- Evidence: Users form habits with any interface. One way to do each task and a stable layout prevent habit errors ([The Humane Interface](https://en.wikipedia.org/wiki/The_Humane_Interface)).
- Apply: Keep button positions the same every day. Do not move "Kirim" between states. Keep copy short and plain.

## Ranked top 10 applications

1. One "Hari ini" screen with three task rows and live status (P3, P12).
2. Check-out triggers the log flow, with drafts already written (P14, P17).
3. One day record fills both logs. The logbook needs zero typing (P4, P6).
4. One "Kirim semua" with a 10 s undo window, not a confirm dialog (P11).
5. Status per destination. Retry only the failed one. Idempotent keys and read-back before a daily-log retry (P13).
6. Source commits beside each text, live counters, inline edit (P8, P10).
7. Checks only on anomalies: similar to yesterday, no commits, stale draft, under 100 characters (P9).
8. Extension badge with the open-task count. One notification only if a task is open. Silence when done (P15).
9. "2/3 selesai" and a month grid. No streak number. Holidays are neutral (P16).
10. Keyboard path (`Ctrl+Enter`), fixed layout, and metrics: missed days, task time, UMUX-Lite (P2, P18, P19).
