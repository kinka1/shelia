import { sheliaApi } from './shelia'

export const CHECK_IN_STATUSES = ['checked_in', 'late', 'completed', 'completedlate'] as const
export type CheckInStatus = (typeof CHECK_IN_STATUSES)[number]

export interface AdminRow {
  id: string
  date: string // YYYY-MM-DD
  name: string
  nik: string
  hrOpen: boolean // an HR review is open: the server refuses edits (ERR-HR-085)
  checkIn: string | null // 'YYYY-MM-DD HH:MM' WIB
  checkInSec?: string // its seconds, so an edit that keeps the time sends it unchanged
  checkOut: string | null
  status: string
}

const WIB = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

/** Shelia sends cast datetimes as ISO UTC and plain columns as WIB text; both come back as WIB 'YYYY-MM-DD HH:MM'. */
export function toWib(s: string | null | undefined): string | null {
  if (!s) return null
  if (/(Z|[+-]\d\d:?\d\d)$/.test(s)) {
    const t = Date.parse(s.replace(/(\.\d{3})\d+/, '$1'))
    return Number.isNaN(t) ? null : WIB.format(t)
  }
  return s.replace('T', ' ').slice(0, 16)
}

const PER_PAGE = 100
const toRow = (r: any): AdminRow => ({
  id: String(r.id),
  date: String(r.attendance_date ?? '').slice(0, 10),
  name: r.employee?.full_name ?? '–',
  nik: String(r.employee?.nik ?? ''),
  hrOpen: !!r.needs_hr_review && !['approved', 'rejected'].includes(String(r.hr_review_status ?? '').toLowerCase()),
  checkIn: toWib(r.check_in_record?.check_in_time),
  checkInSec: String(r.check_in_record?.check_in_time ?? '').match(/[T ]\d\d:\d\d:(\d\d)/)?.[1] ?? '00', // zones shift whole minutes: seconds stay
  checkOut: toWib(r.check_out_record?.check_out_time),
  status: String(r.status ?? ''),
})

/** Every record from `from` to `to`, page by page (the API gives at most 100 a page). `total` is what the API says exists,
 *  so the page can say when not everything arrived. */
// ponytail: at most 20 pages (2,000 records a day); stops early if the API repeats a page (page ignored).
export async function listAttendance(from: string, to: string, search: string): Promise<{ rows: AdminRow[]; total: number }> {
  const q = search.trim()
  const rows: AdminRow[] = []
  const seen = new Set<string>()
  let total = 0
  for (let page = 1; page <= 20; page++) {
    const b = await sheliaApi<{ data?: { data?: any[]; meta?: { total?: unknown; last_page?: unknown } } }>('/admin/attendances', {
      method: 'POST',
      json: { start_date: from, end_date: to, per_page: PER_PAGE, ...(q && { search: q }), ...(page > 1 && { page }) },
      action: 'Daftar absen (admin)',
    })
    const data = b.data?.data ?? [], meta = b.data?.meta
    const fresh = data.map(toRow).filter((r) => !seen.has(r.id))
    if (page > 1 && !fresh.length) break
    for (const r of fresh) { seen.add(r.id); rows.push(r) }
    total = typeof meta?.total === 'number' ? meta.total : rows.length
    if (data.length < PER_PAGE || rows.length >= total || (typeof meta?.last_page === 'number' && page >= meta.last_page)) break
  }
  return { rows, total: Math.max(total, rows.length) }
}

export async function editCheckIn(id: string, at: string, status: CheckInStatus): Promise<void> {
  await sheliaApi(`/v2/attendance/admin/${encodeURIComponent(id)}/check-in`, {
    method: 'PATCH',
    json: { check_in_time: at, status },
    action: 'Ubah check-in (admin)',
  })
}
