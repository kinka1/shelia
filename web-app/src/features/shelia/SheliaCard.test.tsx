import { expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SheliaCard } from './SheliaCard'

const today = { next_action: 'check_in', status: 'not_checked_in', setup: { face_enrolled: true }, sessions: [] }
const props = { today, shifts: [], loading: false, reload: vi.fn(async () => {}), error: '' }

it('the camera is only there while the panel is visible, so a hidden panel never keeps it on', () => {
  const { rerender } = render(<SheliaCard {...props} visible />)
  expect(screen.getByRole('button', { name: 'Buka kamera' })).toBeInTheDocument()
  rerender(<SheliaCard {...props} visible={false} />)
  expect(screen.queryByRole('button', { name: 'Buka kamera', hidden: true })).toBeNull()
})
