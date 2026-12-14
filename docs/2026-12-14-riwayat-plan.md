# Riwayat Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Riwayat shows one state per day with duty marks, problems first with copy-and-open, the day beside the calendar, and the Logbook.

**Architecture:** A pure `riwayatMonth()` in `lib/riwayat.ts` turns the Shelia month rows, the MagangHub logs, the Logbook rows and the connection states into days (state, marks, word, facts), counts and a "Perlu tindakan" list. The page keeps its month fetches and late-answer guard, adds the Logbook fetch, and renders summary, card, grid and detail from that result.

**Tech Stack:** React 19.3, TypeScript 5.8, Vite 7, Tailwind 3.4, shadcn/ui, react-router-dom 7, Vitest + Testing Library.

**Spec:** `docs/2026-12-14-riwayat-design.md` (and its Builder's calls).

## Global Constraints
- No new dependencies; Indonesian copy, no dashes, `HH.MM`; one filled primary button per screen.
- Keep the late-answer guard, failure per source, unknown never shown as 0, a sentence per day as its name.
- Not connected = unknown; leave days: Shelia excused, log and Logbook due, counted in M; weekend/holiday with something done stays Tidak dihitung.
- Web tests `cd web-app && npx vitest run <file>`; full `npx vitest run && npm run build`. Branch `feat/riwayat`.

## Review Focus
1. A failed or unconnected source must never turn a day into Belum lengkap → Task 1 matrix rows (failed MagangHub, no Logbook, no Shelia).
2. Today must not count in M until complete, and never show Perlu tindakan for a check-out still open → Task 1 rows (today).
3. The grid is one Tab stop and arrow keys move focus and selection without scrolling the page → Task 3 test `arrow keys move the selected day; Tab leaves the grid`.
4. A month change keeps the grid shape (no empty flash) and drops an older month's late answer → Task 3 test `month change keeps the grid and ignores a late answer`.
5. On a 390 px phone nothing overflows and the detail is reachable → Task 4 screenshot check.

---

### Task 1: `riwayatMonth()`
**Files:** Modify `web-app/src/lib/riwayat.ts`, `web-app/src/lib/riwayat.test.ts`.
**Produces:**
```ts
export type Mark = 'done' | 'missing' | 'rejected' | 'unknown' | 'excused'
export type DayKind = 'lengkap' | 'belum' | 'tindakan' | 'off' | 'today' | 'later'
export type RDay = { date: string; kind: DayKind; marks: { masuk: Mark; log: Mark; logbook?: Mark; pulang: Mark }
  word?: string; late: boolean; sessions: SheliaRow[]; log: MhLog | null; lb: LbRow | null; missedOut: boolean; name: string }
export type LbRow = { date: string; start: string; end: string; activities: string; review: string }
export type MonthInput = { period: string; today: string; shelia: SheliaRow[] | 'unknown'; logs: MhLog[] | 'unknown'; lb: LbRow[] | 'unknown' | 'none' }
export function riwayatMonth(i: MonthInput): { days: RDay[]; counts: { lengkap: number; workDays: number; tindakan: number; logs: number | null; lb: number | null; late: number | null }; actions: RDay[] }
```
- [ ] **Step 1: Failing tests** (one per row): weekday all done → lengkap, 4 marks done; rejected log → tindakan, word "Log ditolak", in actions; past day check-in without check-out → tindakan "Belum check-out"; today with an open check-out → today, not in actions; past weekday missing log → belum; weekend with nothing → off "Sabtu"; holiday with a check-in → off "Libur Hari Raya Natal", marks shown; cuti weekday with log → lengkap, masuk/pulang `excused`; cuti without log → belum; MagangHub `unknown` → log mark unknown and the day decided by the rest (all other done → lengkap? no: unknown duty → the day does not count: kind `belum` never; use `lengkap` only when every known duty is done and at least one duty known — Ruling in ledger if changed); no Logbook (`'none'`) → no logbook mark; late check-in stays lengkap with `late: true`; counts: today counts in workDays only when lengkap; actions newest first; accessible `name` "Kamis, 3 Desember. Lengkap. 4 dari 4 tugas.".
- [ ] **Step 2–5:** run → FAIL; implement on top of `bucketOf`, `weekday`, `holidayName`, `CUTI`/`IZIN`; run + full → PASS; commit `feat(riwayat): one state per day with duty marks`.

### Task 2: Logbook rows for a month
**Files:** Modify `web-app/src/lib/logbook.ts`, `logbook.test.ts`.
**Produces:** `lbMonth(auth: LbAuth, period: string): Promise<{ rows: LbRow[] } | Err>` (the `getData` call; `rowDay` date; `Start`/`End`/`Activities`/`Status Review`).
- [ ] Failing test with a real-shaped row (`Date: 'Kamis, 10 Desember 2026'`, `Start: '08:00'`, `End: '17:00'`, `Status Review: 'Menunggu'`) → `{ date: '2026-12-10', start: '08.00', end: '17.00', review: 'Menunggu', activities }`; other months filtered out; an error reply passes through. Implement; commit `feat(riwayat): Logbook rows for a month`.

### Task 3: The page
**Files:** Rewrite `web-app/src/pages/Riwayat.tsx`, `Riwayat.test.tsx`; Create `web-app/src/features/riwayat/{DayCell,DayDetail}.tsx`.
- [ ] **Failing tests:** header with month and [‹][›][Bulan ini]; summary "6 dari 8 hari kerja lengkap", Perlu tindakan, Log harian, Logbook, Terlambat; Sorot toggles `aria-pressed` and sets `data-dim` on non-matching cells; Perlu tindakan card with "Salin teks" (clipboard gets the three texts) and "Buka MagangHub" link, and a missed check-out with "Salin" and the HR line; grid columns Sen…Jum wide, Sab, Min, Pekan ("4 dari 5"); one Tab stop (`tabIndex` 0 only on the selected cell) and Review Focus 3 keys (ArrowLeft/Right/Up/Down, Home/End); cell names are the sentence; detail shows the date with weekday, the state line, Shelia sessions with `HH.MM`, the MagangHub texts with "Salin", the Logbook block ("08.00 sampai 17.00", "Menunggu"); a failed source shows "Log MagangHub tidak dimuat. … [Coba lagi]" and dotted marks; not connected shows "Hubungkan MagangHub untuk menghitung log" with a link; Review Focus 4 `month change keeps the grid and ignores a late answer`; no dashes in rendered copy.
- [ ] Implement; full suite; commit `feat(riwayat): one-state calendar, Perlu tindakan, day detail`.

### Task 4: Phone, motion, screenshots
- [ ] Failing test: below 768 px the Pekan column and cell words are hidden and the legend is a "Arti tanda" disclosure. Implement; motion (month view transition `cal`, cell fill stagger, Sorot fade, day pop) with reduced motion instant; `npx vitest run && npm run build`.
- [ ] Screenshots with the Playwright mock (Riwayat light/dark, 1440/390) into `/private/tmp/claude-501/s/120992341005/scratchpad/rw-after/`; Review Focus 5 check; fix findings test-first. Commit `feat(riwayat): phone layout and motion`.
