# Shelia face queue — design and plan

Approved by the owner on 2026-12-16 ("yes").

## Why
Since 2026-12-15 05.25 UTC the live Shelia backend (image `6b448f0a`) has only the queued face check.
`POST v2/attendance/face/verify` answers 404, and check-in/check-out no longer take `face_token`.
Phoenix still uses both, so every face-site check-in fails.

## Backend contract (projectshelia-backend, AttendanceV2Controller, FaceQueueSubmission)
- Check-in/check-out on a face site: send the selfie as `file_photo`. The rules run at once; the clock is held
  until the face verdict. The answer has `data.face_check` = FaceCheck `{ id, status, position, eta_seconds,
  attempts_remaining, kind, clock_time, bypass_allowed, bypass_token }`. A face-off site writes at once (no key).
- Status: `POST v2/attendance/user/today` `{ face_check_id? }` → top-level `face_queue: { length, eta_seconds,
  mine, check }`. `mine` = the caller's open check (pending or retake_needed). V1 `user/today` has no queue.
- `pending` → wait; `verified` → written; `hr_review` → written for HR; `retake_needed` → send the check-in again
  with a new `file_photo` (it is the retake). When `bypass_allowed`, `face_bypass_token` (photo optional) settles it
  for HR review.
- A held check-in is not recorded, so V1 `next_action` stays `check_in` until the verdict.
- Optional `Idempotency-Key` header (≤ 64 chars): a repeat returns the first answer and writes nothing.

## Design
1. Remove the two-step flow: `face/verify`, the face token, the token timer and the 3-step indicator.
2. `sheliaApi` takes extra `headers`. Each submit sends `Idempotency-Key` (one key per selfie, so a double tap
   or a retry repeats safely).
3. `useToday` also reads the queue (`mine`) on every load, and owns the open check:
   - polls every 5 s while it is `pending`;
   - `verified` → toast "Absen masuk tercatat HH.MM" (or pulang), reload;
   - `hr_review` → toast "Absen tercatat, menunggu konfirmasi HR", reload;
   - `retake_needed` → stop polling, the card asks for a retake.
4. Shelia card, when a check is open:
   - pending: "Memverifikasi wajah…", "Antrean ke-N" when known, "sekitar N menit" when known, "Jam tercatat
     HH.MM" when known, and "Halaman boleh ditutup; hasilnya muncul saat dibuka lagi."
   - retake_needed: "Wajah belum cocok. Ambil foto ulang.", "Sisa percobaan hari ini: N", camera, "Kirim foto
     ulang"; when `bypass_allowed`: "Absen tanpa verifikasi wajah (ditinjau HR)".
5. Hari ini (`dayModel`): an open check on Masuk or Pulang reads "Menunggu verifikasi wajah" (pending, state
   `later`) or "Perlu foto ulang" (retake, state `open`).

## Builder's calls
- The queue lives in `useToday` (the page keeps it mounted), so polling and the verdict toast work while the
  Shelia panel is hidden.
- Polling runs for as long as the check is `pending` and the page is open: the backend's own 30-minute deadline
  moves a stuck check to `hr_review`, which ends the wait.
- The 3-step indicator is gone with the token; the submit button always shows and asks for the selfie first.
- A failed status read keeps the last known check and tries again on the next tick.

## Tests
`lib/faceQueue.test.ts` (wait text), `lib/attendance.test.ts` (form: photo, bypass, no face_token),
`useToday` (reads `mine`; verdict → toast and reload), `SheliaCard.test.tsx` (submit sends `file_photo`,
`Idempotency-Key`, no `face/verify`; pending panel; retake sends a new photo; bypass), `dayModel` (wait detail).
