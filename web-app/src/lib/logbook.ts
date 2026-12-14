import { SIGNED_OUT } from './maganghub'
// The company logbook (a Google Apps Script web app). Called straight from the browser: it allows any origin,
// and each call carries the email and PIN (the logbook has no token). Never throws.
import { loggedFetch } from './apiLog'
import { parseRepo, repoLinks, type Settings } from './gitCommits'

export const LB_URL = 'https://script.google.com/macros/s/AKfycbxhonQWiEiUkyLvGAHqhAl1-k5qVUWbfIDZmoLYfFep5ux9cYPBwGFe9d8xYJ8NoSH8TQ/exec'
const KEY = 'logbook.auth'
const TIMEOUT_MS = 20_000

export type LbUser = { userId: string; nama: string; mentorId: string }
export type LbAuth = { email: string; pin: string; user: LbUser }
type Err = { error: string }

// ponytail: the PIN sits in localStorage in plain text, like the other tokens.
export function getLbAuth(): LbAuth | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) || 'null')
    return a && typeof a.email === 'string' && typeof a.pin === 'string' && a.user ? a : null
  } catch { return null }
}
export const setLbAuth = (a: LbAuth): void => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* storage blocked */ } }
export const clearLbAuth = (): void => {
  try { for (const k of [KEY, 'logbook.today']) localStorage.removeItem(k) } catch { /* storage blocked */ }
  window.dispatchEvent(new CustomEvent(SIGNED_OUT, { detail: 'logbook' }))
}

const LABEL: Record<string, string> = { login: 'Masuk Logbook', getData: 'Cek logbook hari ini', saveDailyActivity: 'Kirim logbook' }

async function call(action: string, email: string, pin: string, data?: object): Promise<Record<string, any> | Err> {
  const req = loggedFetch(LB_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, email, pin, ...(data ? { data } : {}) }),
    action: LABEL[action],
  }).then(async (res): Promise<Record<string, any> | Err> => {
    if (!res.ok) return { error: `Logbook menjawab HTTP ${res.status}.` }
    let b: any
    try { b = JSON.parse(await res.text()) } catch { return { error: 'Jawaban logbook tidak terbaca. Coba lagi nanti.' } }
    if (!b || typeof b !== 'object') return { error: 'Jawaban logbook tidak terbaca. Coba lagi nanti.' }
    if (b.status === 'error') return { error: typeof b.message === 'string' && b.message ? b.message : 'Logbook menolak permintaan.' }
    return b
  }, (): Err => ({ error: 'Logbook tidak bisa dihubungi.' }))
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<Err>((r) => { timer = setTimeout(() => r({ error: 'Logbook terlalu lama menjawab.' }), TIMEOUT_MS) })
  try { return await Promise.race([req, late]) } finally { clearTimeout(timer) }
}

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** '2026-12-14' → 'Senin, 14 Desember 2026', the logbook's own Date text. */
export function lbDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d} ${MONTHS[m - 1]} ${y}`
}

/** A row's day as YYYY-MM-DD, from its Date text (loose: any weekday, "04" or "4", extra spaces) or Tanggal. */
function rowDay(r: any): string {
  const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(String(r?.Date ?? ''))
  const month = m ? MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) : -1
  if (m && month >= 0) return `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return String(r?.Tanggal ?? '').slice(0, 10)
}

export async function lbLogin(email: string, pin: string): Promise<LbAuth | Err> {
  const e = email.trim()
  const b = await call('login', e, pin)
  if ('error' in b) return b as Err
  const u = b.user ?? {}
  const s = (x: unknown) => (typeof x === 'string' ? x : '')
  return { email: e, pin, user: { userId: s(u.userId), nama: s(u.nama), mentorId: s(u.mentorId) } }
}

/** Is there a row for this day already? A failed check is an error, never "not sent". */
export async function lbToday(auth: LbAuth, date: string): Promise<{ sent: boolean } | Err> {
  const b = await call('getData', auth.email, auth.pin)
  if ('error' in b) return b as Err
  const rows: unknown[] = Array.isArray(b.data?.dailyActivities) ? b.data.dailyActivities : []
  return { sent: rows.some((r) => rowDay(r) === date) }
}

/** One month of rows for Riwayat (the same getData call; the Logbook returns every row). */
export async function lbMonth(auth: LbAuth, period: string): Promise<{ rows: import('./riwayat').LbRow[] } | Err> {
  const b = await call('getData', auth.email, auth.pin)
  if ('error' in b) return b as Err
  const all: any[] = Array.isArray(b.data?.dailyActivities) ? b.data.dailyActivities : []
  const t = (v: unknown) => String(v ?? '').replace(':', '.')
  return { rows: all.map((r) => ({ date: rowDay(r), start: t(r.Start), end: t(r.End), activities: String(r.Activities ?? ''), review: String(r['Status Review'] ?? '') }))
    .filter((r) => r.date.startsWith(period)) }
}

/** The saveDailyActivity data for a new row, as the logbook's own form sends it. */
export function lbRow(auth: LbAuth, date: string, activities: string, evidence: string): Record<string, unknown> {
  const text = activities.trim()
  return {
    date: lbDate(date), start: '08:00', end: '17:00', duration: 540, activities: text, activitiesStatus: 'Done',
    targetDesc: '', targetStatus: 'Achieved', note: '', evidence, userId: auth.user.userId, namaPeserta: auth.user.nama,
    mentorId: auth.user.mentorId, tanggal: date, deskripsi: text, kategori: 'Mengerjakan Tugas', outputLink: evidence, kendala: '',
  }
}

// ponytail: read-then-save; two devices in the same second can still add two rows.
export async function lbSend(auth: LbAuth, date: string, activities: string, evidence: string): Promise<{ ok: true } | Err> {
  const t = await lbToday(auth, date)
  if ('error' in t) return t
  if (t.sent) return { ok: true }
  const b = await call('saveDailyActivity', auth.email, auth.pin, lbRow(auth, date, activities, evidence))
  return 'error' in b ? (b as Err) : { ok: true }
}

/** First repo link from the Generate settings (read directly: no DeepSeek key needed), as a plain https link:
 *  the sheet is read by mentors and HR, so a token in the URL or an ssh path never goes there. '' when none. */
export function lbEvidence(): string {
  try {
    const s = JSON.parse(localStorage.getItem('generate.settings') || 'null') as Settings | null
    const url = s && repoLinks(s)[0]?.url
    const r = url ? parseRepo(url) : null
    return r ? `https://${r.host}/${r.path}` : ''
  } catch { return '' }
}

// ponytail: a browser without the logbook login reports log on the MagangHub send alone; add a per-person
// "uses logbook" flag in the reminder service if that matters.
/** The merged reminder flag: MagangHub sent, and the logbook too when this browser has it connected. */
export const logDone = (p: { mhSent: boolean; lbConnected: boolean; lbSent: boolean }): boolean =>
  p.mhSent && (!p.lbConnected || p.lbSent)
