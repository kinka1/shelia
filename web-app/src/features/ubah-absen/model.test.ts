import { describe, expect, it } from 'vitest'
import { changes, chipOf, clock, dayChoices, isLate, limitError, sendStatus, tagOf } from './model'
import type { AdminRow } from '@/lib/adminAttendance'

const row = (p: Partial<AdminRow> = {}): AdminRow => ({ id: 'u1', date: '2026-12-13', name: 'Budi', nik: '1', hrOpen: false, checkIn: null, checkOut: null, status: 'checked_in', ...p })

describe('ubah absen model', () => {
  it('puts each row in one chip by priority', () => {
    expect(chipOf(row({ status: 'late', hrOpen: true }))).toBe('review')
    expect(chipOf(row({ status: 'absent' }))).toBe('tidak_hadir')
    expect(chipOf(row({ status: 'sick' }))).toBe('cuti')
    expect(chipOf(row({ status: 'completedlate' }))).toBe('terlambat')
    expect(chipOf(row({ status: 'pending_review' }))).toBe('hadir') // status alone does not lock
  })
  it('labels the row with its real bucket', () => {
    expect(tagOf(row({ status: 'sick' })).label).toBe('Izin')
    expect(tagOf(row({ status: 'late', hrOpen: true })).label).toBe('Direview HR')
  })
  it('keeps the record family when sending', () => {
    expect(sendStatus('completed', true)).toBe('completedlate')
    expect(sendStatus('late', false)).toBe('checked_in')
    expect(sendStatus('pending_review', true)).toBe('late')
    expect(isLate('completedlate')).toBe(true)
    expect(isLate('checked_in')).toBe(false)
    expect(isLate('pending_review')).toBeNull()
    expect(isLate('Completedlate')).toBe(true)
    expect(sendStatus('Completed', false)).toBe('completed') // legacy capitals keep their family
    expect(sendStatus('LATE', false)).toBe('checked_in')
  })
  it('offers H-1, H, H+1 across a month end', () => expect(dayChoices('2026-12-31')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']))
  it('writes times with a dot', () => { expect(clock('2026-12-13 08:05')).toBe('08.05'); expect(clock(null)).toBe('') })
  it('words the limits', () => {
    const now = new Date('2026-12-14T03:00:00Z') // 10.00 WIB
    expect(limitError('2026-12-14 10:30', row({ date: '2026-12-14' }), now)).toBe('Jam masuk belum boleh di masa depan.')
    expect(limitError('2026-12-13 17:10', row({ checkOut: '2026-12-13 17:08' }), now)).toBe('Jam masuk harus sebelum jam pulang 17.08.')
    expect(limitError('2026-12-11 08:00', row(), now)).toBe('Jam masuk paling jauh sehari dari tanggal kerja.')
    expect(limitError('2026-12-13 07:55', row({ checkOut: '2026-12-13 17:08' }), now)).toBe('')
  })
  it('lists only what changed', () => {
    const r = row({ checkIn: '2026-12-13 08:05', status: 'late' })
    expect(changes(r, '2026-12-13 08:05', true)).toEqual([])
    expect(changes(r, '2026-12-13 07:55', false)).toEqual([
      { field: 'Jam masuk', from: '08.05', to: '07.55' }, { field: 'Status', from: 'Terlambat', to: 'Tepat waktu' }])
    expect(changes(row(), '2026-12-14 08:00', null)).toEqual([{ field: 'Jam masuk', from: 'Belum masuk', to: 'Sen 14 Des 08.00' }])
  })
})
