import type { Slot } from './schedule.ts'

export type Row = { name: string; shelia: boolean; maganghub: boolean; masuk: boolean; pulang: boolean; log: boolean }

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function dayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00Z`)
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

// Monospace cell: lead spaces, the mark (✅/⏳/❌ render 2 columns wide, – one), padded to width.
const NA = '–'
const cell = (mark: string, lead: number, width: number) => ' '.repeat(lead) + mark + ' '.repeat(width - lead - (mark === NA ? 1 : 2))
// ⏳ while the day is still going; at the end of the day what is still open becomes ❌.
const mark = (on: boolean, done: boolean, ended: boolean) => (on ? (done ? '✅' : ended ? '❌' : '⏳') : NA)
const nameCol = (name: string) => esc([...name].slice(0, 8).join('').padEnd(10))
const short = (name: string) => esc([...name].slice(0, 8).join(''))

const tracked = (slot: Slot, rows: Row[]) => rows.filter((r) => (slot === 'masuk' ? r.shelia : r.shelia || r.maganghub))

function grid(slot: Slot, rows: Row[], ended: boolean): string {
  const lines = slot === 'masuk'
    ? ['Nama      Shelia', '────────  ──────', ...rows.map((r) => nameCol(r.name) + cell(mark(r.shelia, r.masuk, ended), 2, 6))]
    : ['Nama      Shelia  Log', '────────  ──────  ───', // Log = MagangHub, plus the logbook for those who use it
       ...rows.map((r) => nameCol(r.name) + cell(mark(r.shelia, r.pulang, ended), 2, 6) + '  ' + cell(mark(r.maganghub, r.log, ended), 1, 3))]
  return `<pre>${lines.map((l) => l.trimEnd()).join('\n')}</pre>`
}

// What is still open per person: Shelia masuk in the morning; Shelia pulang and the log (MagangHub, plus the
// Logbook for those who use it) in the afternoon.
const open = (slot: Slot, r: Row): ('masuk' | 'pulang' | 'log')[] => slot === 'masuk'
  ? (r.shelia && !r.masuk ? ['masuk'] : [])
  // Check-out is open only after a check-in: people on leave, sick or absent are never named for it.
  : [...(r.shelia && r.masuk && !r.pulang ? ['pulang' as const] : []), ...(r.maganghub && !r.log ? ['log' as const] : [])]
const missing = (slot: Slot, rows: Row[]) => rows.filter((r) => open(slot, r).length)
const COL = { masuk: 'Shelia', pulang: 'Pulang', log: 'Log' }
const VERB = { masuk: 'absen masuk', pulang: 'absen pulang', log: 'kirim log' }
const who = (slot: Slot, m: Row[], words: Record<string, string>) => m.map((r) => `${short(r.name)} (${open(slot, r).map((k) => words[k]).join(', ')})`).join(', ')

export function renderTable(slot: Slot, date: string, rows: Row[], o: { ended?: boolean } = {}): string {
  const t = tracked(slot, rows)
  const m = missing(slot, t)
  const title = slot === 'masuk' ? `⏰ <b>Absen masuk</b> · ${dayLabel(date)} · 07:45` : `⏰ <b>Absen pulang</b> · ${dayLabel(date)} · 16:45`
  const tail = m.length ? `Belum: ${who(slot, m, COL)}` : 'Semua sudah ✅'
  return [title, '', grid(slot, t, !!o.ended), '', tail].join('\n')
}

export function renderNudge(slot: Slot, rows: Row[]): string | null {
  const m = missing(slot, rows)
  if (!m.length) return null
  return slot === 'masuk' ? `Masih belum absen masuk Shelia: ${m.map((r) => short(r.name)).join(', ')}` : `Masih belum: ${who(slot, m, VERB)}`
}

export function renderFinal(date: string, rows: Row[]): string {
  const t = tracked('pulang', rows)
  const m = missing('pulang', t)
  const tail = m.length ? `Belum lengkap: ${who('pulang', m, COL)}` : 'Semua lengkap ✅'
  return [`🏁 <b>Hasil hari ini</b> · ${dayLabel(date)}`, '', grid('pulang', t, true), '', tail].join('\n')
}

export const renderLibur = (date: string) => `🏖️ <b>Libur hari ini</b> · ${dayLabel(date)}`
