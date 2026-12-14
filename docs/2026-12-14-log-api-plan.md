# Log API Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Log API as a debugging tool: action cards, a detail with cause and trail, visible redaction, a masked report, filters, live calls without jumps, a phone detail view.
**Architecture:** Extend `lib/apiLog.ts` (pending entries, chained grouping, `cause`, clear with undo) and `lib/redact.ts` (whole-key words, header names, text patterns, hidden counts, masking for copies); rebuild `pages/LogApi.tsx` and `features/log/*` on them.
**Spec:** `docs/2026-12-14-log-api-design.md` (and its Builder's calls).

## Global Constraints
No new dependencies; Indonesian copy, no dashes; existing logic tests keep their assertions (`explain().text` stays); `cd web-app && npx vitest run` and `npm run build` green. Branch `feat/log-api`.

## Review Focus
1. A secret or personal value reaching either copy button (JSON keys, the login `username`, text bodies, headers).
2. The detail or the list moving while the reader is scrolled down or has a call open.
3. A pending call that never ends, or ends after Bersihkan.
4. Interleaved page-load calls of one action splitting into many cards.
5. The phone detail view losing the list position.

### Task 1: Store — pending entries, chained grouping, cause, clear with undo
Files: `web-app/src/lib/apiLog.ts`, `apiLog.test.ts`.
Produces: `LogEntry.status: number | null | 'pending'`; `groupActions(entries): { key; action; at; entries; bad; pending; ms }[]` (same action within 10 s of the card's latest call, adjacency not needed); `explain(e).cause` per source (MagangHub 401/403, Shelia 401, Logbook error, 429 with Retry-After, 5xx, no response with POST/GET, fallback "Ditolak (<status>): <pesan>"); `clearLog(): () => void` (returns undo); entries ending after a clear are dropped; 30 s without an answer → `stale` true.
- [ ] Failing tests for each; implement; full suite; commit `feat(log-api): pending calls, action cards, causes, undo`.

### Task 2: Redaction and masked copies
Files: `web-app/src/lib/redact.ts`, `redact.test.ts`, create `web-app/src/lib/report.ts`, `report.test.ts`.
Produces: whole-key secret words; header names redacted by the same rule; text bodies redact `Bearer …` and JWTs; `hiddenKeys(v): string[]`; `maskForCopy(v): unknown` (email `a•••@domain`, NIK last 4, coordinates 2 decimals, names to initials, script id shortened; by key and by value); `reportText(e): string`.
- [ ] Failing tests (sessions stays visible, author stays visible, login username masked, 16-digit NIK in text masked); implement; commit `feat(log-api): wider redaction and masked copies`.

### Task 3: The page
Files: rewrite `web-app/src/pages/LogApi.tsx`, `LogApi.test.tsx`, `web-app/src/features/log/{LogList,LogDetail,JsonView}.tsx`.
- [ ] Failing tests: header counts; cards fold/open fixed at first render and on click; rows with cause and Logbook short path; default pick (newest failure in the newest action); the pick never changes on a new call; detail cause, trail ("Sebelum panggilan ini"), Respons first on failure, lock count and "N nilai disembunyikan"; Salin and Salin laporan copy masked text; search over code and message; "Hanya gagal" count follows source; filter line "N dari M panggilan · Hapus filter"; "N panggilan baru" pill when scrolled or a call is open; phone view with Kembali ke daftar; Bersihkan with undo; empty states; `aria-current` on the selected row.
- [ ] Implement; full suite + build; commit `feat(log-api): debugging page`.

### Task 4: Screenshots and review
- [ ] Playwright mock shots (1440/390, light/dark) of a session with calls; fix findings test-first; commit.
