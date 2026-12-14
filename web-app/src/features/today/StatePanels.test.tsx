import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DonePanel, RestPanel, WaitPanel, nextWorkDay } from './StatePanels'
import type { Duty } from './dayModel'

const at = (hm: string) => Date.parse(`2026-12-14T${hm}:00+07:00`)

describe('state panels', () => {
  it('WaitPanel: Tinggal pulang, when check-out opens, the minutes left and the ring', () => {
    render(<WaitPanel since={at('08:00')} at={at('17:00')} now={at('16:42')} />)
    expect(screen.getByRole('heading', { name: 'Tinggal pulang' })).toBeInTheDocument()
    expect(screen.getByText('Absen pulang dibuka 17.00')).toBeInTheDocument()
    expect(screen.getByText('18 menit lagi')).toBeInTheDocument()
    expect(Number(screen.getByTestId('ring').dataset.fraction)).toBeCloseTo(0.967, 2)
  })

  it('WaitPanel says hours and minutes for a long wait', () => {
    render(<WaitPanel since={at('08:00')} at={at('17:00')} now={at('13:30')} />)
    expect(screen.getByText('3 jam 30 menit lagi')).toBeInTheDocument()
  })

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
