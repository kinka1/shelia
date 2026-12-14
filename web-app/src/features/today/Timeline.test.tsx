import { expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Timeline } from './Timeline'
import type { Day, Duty } from './dayModel'

const day = (log: Duty['state']): Day => ({
  ready: true, open: 1, total: 2, next: 'log', current: 'log', rest: null, checkOutAt: null, checkInAt: null,
  duties: [{ key: 'masuk', label: 'Masuk', state: 'done', detail: 'Masuk 07.41' }, { key: 'log', label: 'Log harian', state: log, detail: log === 'done' ? 'Terkirim 13.05' : 'Belum diisi' }],
})

it('marks a duty that just finished with data-tick, not one that was done on load', () => {
  const { rerender } = render(<Timeline day={day('open')} onPick={() => {}} />)
  expect(screen.getByRole('button', { name: /Masuk/ })).not.toHaveAttribute('data-tick')
  rerender(<Timeline day={day('done')} onPick={() => {}} />)
  expect(screen.getByRole('button', { name: /Log harian/ })).toHaveAttribute('data-tick')
  expect(screen.getByRole('button', { name: /Masuk/ })).not.toHaveAttribute('data-tick')
})
