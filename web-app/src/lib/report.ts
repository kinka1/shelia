// Copies leave the page (chat, tickets): personal data is masked on top of the secret redaction done at write time.
import { causeOf, explain, type LogEntry } from './apiLog'

const EMAIL = /([A-Za-z0-9])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g
const NIK = /\b\d{12}(\d{4})\b/g
const SCRIPT = /(AKfy[\w-]{4})[\w-]{12,}([\w-]{4})/g
const last4 = (v: string) => `••••${v.slice(-4)}`
const initials = (v: string) => v.split(/\s+/).filter(Boolean).map((w) => `${w[0].toUpperCase()}.`).join(' ')
const text = (v: string) => v.replace(EMAIL, '$1•••@$2').replace(NIK, '••••$1').replace(SCRIPT, '$1…$2')

const BY_KEY: Record<string, (v: unknown) => unknown> = {
  email: (v) => (typeof v === 'string' ? text(v) : v),
  username: (v) => (typeof v === 'string' && v.length > 4 ? last4(v) : v),
  nik: (v) => (typeof v === 'string' || typeof v === 'number' ? last4(String(v)) : v),
  nama: (v) => (typeof v === 'string' ? initials(v) : v),
  full_name: (v) => (typeof v === 'string' ? initials(v) : v),
  nama_peserta: (v) => (typeof v === 'string' ? initials(v) : v),
  ...Object.fromEntries(['lat', 'lng', 'latitude', 'longitude'].map((k) => [k, (v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)])),
}

/** Email to `a•••@domain`, NIK and usernames to their last 4, names to initials, coordinates to 2 decimals, the
 *  Logbook script id shortened; by key name and, for strings anywhere, by value shape. */
export function maskForCopy(v: unknown): unknown {
  if (typeof v === 'string') return text(v)
  if (Array.isArray(v)) return v.map(maskForCopy)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => {
    const f = BY_KEY[k.toLowerCase()]
    return [k, f ? f(x) : maskForCopy(x)]
  }))
  return v
}

const clock = (ms: number) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  .format(ms).replace(/[:.]/g, '.')
const body = (v: unknown) => (v == null || v === '' ? '(kosong)' : typeof v === 'string' ? text(v) : JSON.stringify(maskForCopy(v), null, 2))

/** "Salin laporan": plain text for a chat or a ticket, masked. */
export function reportText(e: LogEntry): string {
  const x = explain(e)
  return [
    `Aksi: ${e.action}`, `Panggilan: ${e.title}`, `Waktu: ${clock(e.at)}`, `Hasil: ${x.title}`,
    ...(causeOf(e) ? [`Sebab: ${causeOf(e)}`] : []),
    `${e.method} ${text(e.path)}`, `Status: ${e.status ?? 'tanpa jawaban'}`, `Durasi: ${e.ms} ms`,
    '', 'Permintaan:', body(e.reqBody), '', 'Respons:', body(e.resBody),
  ].join('\n')
}
