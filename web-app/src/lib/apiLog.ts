import { useSyncExternalStore } from 'react'
import { describeBody, redactHeaders, redactJson, redactPath, redactText } from './redact'

export type Source = 'shelia' | 'maganghub' | 'logbook'
export interface LogEntry {
  id: number; action: string; source: Source; method: string; path: string
  /** 'pending' while the call runs; null when no answer came (network error). */
  title: string; status: number | null | 'pending'; ms: number; at: number
  reqHeaders: Record<string, string>; reqBody: unknown
  resHeaders: Record<string, string>; resBody: unknown
}

const MAX = 200
let entries: LogEntry[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function useApiLog(): LogEntry[] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => entries,
  )
}

/** Bersihkan; returns an undo that puts the cleared calls back, merged with newer ones by time. */
export function clearLog(): () => void {
  const saved = entries
  entries = []
  emit()
  return () => {
    const ids = new Set(entries.map((e) => e.id))
    entries = [...entries, ...saved.filter((e) => !ids.has(e.id))].sort((a, b) => b.at - a.at).slice(0, MAX)
    emit()
  }
}
const STALE = 30_000
/** A call still waiting after 30 s: shown as "Tidak ada jawaban". */
export const isStale = (e: LogEntry, now = Date.now()): boolean => e.status === 'pending' && now - e.at >= STALE

const TITLES: Record<string, string> = {
  'POST /api/auth/login': 'Login',
  'POST /api/auth/logout': 'Keluar',
  'POST /api/attendance-integration/user/today': 'Cek status hari ini',
  'GET /api/v2/attendance/shifts/available': 'Ambil daftar shift',
  'POST /api/v2/attendance/face/verify': 'Verifikasi wajah',
  'POST /api/v2/attendance/check-in': 'Kirim absen masuk',
  'POST /api/v2/attendance/check-out': 'Kirim absen pulang',
  'GET /maganghub-api/v1/daily-logs': 'Ambil log MagangHub',
}

export function titleFor(method: string, path: string): string {
  const bare = path.split('?')[0]
  return TITLES[`${method.toUpperCase()} ${bare}`] ?? path
}

async function readBody(res: Response): Promise<unknown> {
  try {
    const t = await res.clone().text()
    try { return redactJson(JSON.parse(t)) } catch { return t ? redactText(t.slice(0, 2000)) : '' }
  } catch (e) {
    return `(tidak terbaca: ${e})`
  }
}

export async function loggedFetch(url: string, init: RequestInit & { action: string }): Promise<Response> {
  const { action, ...rest } = init
  const method = (rest.method ?? 'GET').toUpperCase()
  const path = redactPath(url.replace(/^https?:\/\/[^/]+/, ''))
  const started = Date.now()
  let res: Response | null = null
  let resBody: unknown = null
  // Logbook calls all share one Apps Script path, so their title is the action label.
  const logbook = url.startsWith('https://script.google.com/')
  const entry: LogEntry = {
    id: nextId++, action, method, path,
    source: logbook ? 'logbook' : /^\/maganghub-api\//.test(path) ? 'maganghub' : 'shelia',
    title: logbook ? action : titleFor(method, path),
    status: 'pending', ms: 0, at: started,
    reqHeaders: redactHeaders(rest.headers), reqBody: describeBody(rest.body), resHeaders: {}, resBody: null,
  }
  // Written when the call starts, so a slow call (the Logbook can take 20 s) shows as waiting.
  entries = [entry, ...entries].slice(0, MAX)
  emit()
  try {
    res = await fetch(url, rest)
    resBody = await readBody(res)
    return res
  } catch (e) {
    resBody = String((e as Error)?.message ?? e)
    throw e
  } finally {
    // The same entry is completed; a call cleared by Bersihkan meanwhile stays cleared.
    if (entries.some((e) => e.id === entry.id)) {
      const done: LogEntry = { ...entry, status: res ? res.status : null, ms: Date.now() - started, resHeaders: res ? redactHeaders(res.headers) : {}, resBody }
      entries = entries.map((e) => (e.id === entry.id ? done : e))
      emit()
    }
  }
}

export function groupEntries(e: LogEntry[]): { key: string; action: string; at: number; entries: LogEntry[] }[] {
  const groups: { key: string; action: string; at: number; entries: LogEntry[] }[] = []
  for (const x of e) {
    const last = groups[groups.length - 1]
    if (last && last.action === x.action) last.entries.push(x)
    else groups.push({ key: `${x.action}-${x.id}`, action: x.action, at: x.at, entries: [x] })
  }
  // Entries are newest first; the oldest id is fixed once a group exists, so the key survives new joiners.
  for (const g of groups) g.key = `${g.action}-${g.entries[g.entries.length - 1].id}`
  return groups
}

export function explain(e: LogEntry): { bad: boolean; title: string; text: string } {
  if (e.status === 'pending') return { bad: false, title: 'Menunggu', text: 'Menunggu jawaban.' }
  const b = (e.resBody && typeof e.resBody === 'object' ? e.resBody : {}) as { message?: unknown; error_code?: unknown; status?: unknown }
  const msg = typeof b.message === 'string' ? b.message : ''
  if (e.status === null) return { bad: true, title: 'Gagal terhubung', text: 'Tidak bisa terhubung ke server.' }
  // The logbook answers HTTP 200 with { status: 'error', message } when it refuses.
  if (e.status < 400 && b.status === 'error') return { bad: true, title: 'Gagal', text: msg || 'Permintaan ditolak.' }
  if (e.status < 400) return { bad: false, title: 'Berhasil', text: msg || 'Permintaan berhasil.' }
  const title = `Gagal (${e.status})`
  if (e.status === 401 || e.status === 403) return { bad: true, title, text: 'Sesi atau token tidak berlaku. Masuk lagi.' }
  const code = typeof b.error_code === 'string' ? ` (${b.error_code})` : ''
  return { bad: true, title, text: `${msg || 'Permintaan ditolak.'}${code}` }
}

/** One failure rule for the list, the filter and the count: whatever explain() calls bad. */
export const isBad = (e: LogEntry): boolean => explain(e).bad

export type ActionCard = { key: string; action: string; at: number; entries: LogEntry[]; bad: boolean; pending: boolean; ms: number }
const CHAIN = 10_000
/** One card per user action: a call joins the card of its action whose oldest call so far started within 10 s after it
 *  (entries are newest first), even when other actions' calls run in between. */
export function groupActions(list: LogEntry[]): ActionCard[] {
  const cards: ActionCard[] = []
  for (const x of list) {
    const c = cards.find((g) => g.action === x.action && g.entries[g.entries.length - 1].at - x.at <= CHAIN)
    if (c) c.entries.push(x)
    else cards.push({ key: '', action: x.action, at: x.at, entries: [x], bad: false, pending: false, ms: 0 })
  }
  for (const c of cards) {
    const oldest = c.entries[c.entries.length - 1]
    c.key = `${c.action}-${oldest.id}`
    c.at = oldest.at
    c.bad = c.entries.some(isBad)
    c.pending = c.entries.some((e) => e.status === 'pending')
    c.ms = Math.max(...c.entries.map((e) => e.at + e.ms)) - oldest.at
  }
  return cards
}

const SOURCE = { shelia: 'Shelia', maganghub: 'MagangHub', logbook: 'Logbook' } as const
/** The one-line cause for a failed call, worded for its source; '' when the call did not fail. */
export function causeOf(e: LogEntry): string {
  if (!isBad(e)) return ''
  const b = (e.resBody && typeof e.resBody === 'object' ? e.resBody : {}) as { message?: unknown; error_code?: unknown }
  const msg = typeof b.message === 'string' ? b.message : ''
  const code = typeof b.error_code === 'string' ? b.error_code : ''
  if (e.status === null) return e.method === 'GET' ? 'Tidak terhubung' : 'Tidak terhubung; belum pasti terkirim'
  if (e.source === 'logbook') return `Logbook menolak${msg ? `: ${msg}` : ''}`
  if (e.status === 401 || e.status === 403) return e.source === 'maganghub' ? 'Token MagangHub tidak berlaku' : 'Sesi Shelia berakhir'
  if (e.status === 429) {
    const wait = Object.entries(e.resHeaders).find(([k]) => k.toLowerCase() === 'retry-after')?.[1]
    return `Terlalu banyak percobaan${wait ? `, tunggu ${wait} detik` : ''}`
  }
  if (typeof e.status === 'number' && e.status >= 500) return `Server ${SOURCE[e.source]} bermasalah`
  if (msg && code) return `${msg} · ${code}`
  return `Ditolak (${e.status})${msg ? `: ${msg}` : ''}`
}
