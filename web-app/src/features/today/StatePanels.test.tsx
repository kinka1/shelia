import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DonePanel, RestPanel, nextWorkDay } from './StatePanels'
import type { Duty } from './dayModel'


describe('state panels', () => {
  it('DonePanel lists each duty with its time; the peak only when asked', () => {
    const duties: Duty[] = [{ key: 'masuk', label: 'Masuk', state: 'done', detail: 'Masuk 07.41' }, { key: 'log', label: 'Log harian', state: 'done', detail: 'Terkirim 13.05' }]
    const { container, rerender } = render(<DonePanel duties={duties} peak={false} />)
    expect(screen.getByRole('heading', { name: 'Semua beres hari ini' })).toBeInTheDocument()
    expect(screen.getByText('Terkirim 13.05')).toBeInTheDocument()
    expect(container.querySelector('[data-peak]')).toBeNull()
    rerender(<DonePanel duties={duties} peak />)
    expect(container.querySelector('[data-peak]')).not.toBeNull()
  })

  it('RestPanel: weekend and holiday copy with the next work day', () => {
    const { rerender } = render(<RestPanel rest={{ kind: 'weekend', label: 'Akhir pekan' }} date="2026-12-19" />)
    expect(screen.getByText('Akhir pekan. Tidak ada absen dan log hari ini.')).toBeInTheDocument()
    expect(screen.getByText('Hari kerja berikutnya: Senin, 21 Desember')).toBeInTheDocument()
    rerender(<RestPanel rest={{ kind: 'holiday', label: 'Libur nasional, Hari Raya Natal' }} date="2026-12-25" />)
    expect(screen.getByText('Libur nasional, Hari Raya Natal. Tidak ada absen dan log hari ini.')).toBeInTheDocument()
    expect(screen.getByText('Hari kerja berikutnya: Senin, 28 Desember')).toBeInTheDocument()
  })

  it('nextWorkDay skips weekends and holidays', () => {
    expect(nextWorkDay('2026-12-23')).toBe('2026-12-28') // 24 cuti bersama, 25 Natal, 26-27 weekend
    expect(nextWorkDay('2026-12-14')).toBe('2026-12-15')
  })
})
