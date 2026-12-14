import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { EditSheet } from './EditSheet'
import type { AdminRow } from '@/lib/adminAttendance'

const NOW = new Date('2026-12-14T03:00:00Z') // 10.00 WIB
const row = (p: Partial<AdminRow> = {}): AdminRow => ({ id: 'u1', date: '2026-12-13', name: 'Citra', nik: '9', hrOpen: false,
  checkIn: '2026-12-13 08:05', checkOut: '2026-12-13 17:08', status: 'completedlate', ...p })
const ui = (r = row()) => { const onSave = vi.fn(); render(<EditSheet row={r} now={NOW} onClose={() => {}} onSave={onSave} />); return onSave }
const time = () => screen.getByLabelText('Jam masuk')
const simpan = () => screen.getByRole('button', { name: 'Simpan' })

describe('EditSheet', () => {
  it('shows the record and no change at first', () => {
    ui()
    const rec = screen.getByRole('region', { name: 'Tercatat di Shelia' })
    expect(within(rec).getByText('08.05')).toBeInTheDocument()
    expect(within(rec).getByText('17.08')).toBeInTheDocument()
    expect(screen.getByText('Belum ada perubahan.')).toBeInTheDocument()
    expect(simpan()).toBeDisabled()
  })
  it('a time change lists the diff and saves with the family kept', () => {
    const onSave = ui()
    fireEvent.change(time(), { target: { value: '07:55' } })
    expect(screen.getByText('08.05 → 07.55')).toBeInTheDocument()
    fireEvent.submit(time().closest('form')!)
    expect(onSave).toHaveBeenCalledWith('2026-12-13 07:55', 'completedlate')
  })
  it('blocks a time after the check-out', () => {
    ui()
    fireEvent.change(time(), { target: { value: '17:10' } })
    expect(screen.getByText('Jam masuk harus sebelum jam pulang 17.08.')).toBeInTheDocument()
    expect(simpan()).toBeDisabled()
  })
  it('an unknown status needs a choice', () => {
    const onSave = ui(row({ status: 'pending_review', checkOut: null }))
    expect(screen.getByText(/Status sekarang: pending_review/)).toBeInTheDocument()
    fireEvent.change(time(), { target: { value: '07:55' } })
    expect(simpan()).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Terlambat' }))
    fireEvent.click(simpan())
    expect(onSave).toHaveBeenCalledWith('2026-12-13 07:55', 'late')
  })
  it('the day chips move the check-in to the next day', () => {
    const onSave = ui(row({ checkOut: null, status: 'late' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Sen 14 Des' }))
    fireEvent.change(time(), { target: { value: '07:00' } })
    fireEvent.click(simpan())
    expect(onSave).toHaveBeenCalledWith('2026-12-14 07:00', 'late')
  })
  it('a status-only edit keeps the recorded seconds', () => {
    const onSave = ui(row({ checkInSec: '42' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Tepat waktu' }))
    fireEvent.click(simpan())
    expect(onSave).toHaveBeenCalledWith('2026-12-13 08:05:42', 'completed')
  })
  it('the check-out is locked', () => {
    ui()
    expect(screen.getByText('Jam pulang belum bisa diubah dari Phoenix.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Jam pulang')).toBeNull()
  })
})
