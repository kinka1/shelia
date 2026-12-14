import { afterEach, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { PanelHost } from './PanelHost'

afterEach(() => vi.useRealTimers())

it('a refresh shows a 2 px bar after 400 ms and keeps the panel usable', () => {
  vi.useFakeTimers()
  const { container, rerender } = render(<PanelHost show="log" panels={{ log: <button>Kirim log</button> }} refreshing />)
  expect(container.querySelector('.animate-progress-sweep')).toBeNull()
  act(() => { vi.advanceTimersByTime(450) })
  expect(container.querySelector('.animate-progress-sweep')).not.toBeNull()
  expect(container.querySelector('[inert]')).toBeNull()
  expect(screen.getByRole('button', { name: 'Kirim log' })).toBeEnabled()
  rerender(<PanelHost show="log" panels={{ log: <button>Kirim log</button> }} refreshing={false} />)
  expect(container.querySelector('.animate-progress-sweep')).toBeNull()
})
