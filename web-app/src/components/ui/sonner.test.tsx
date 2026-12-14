import { act, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { expect, it } from 'vitest'
import { Toaster } from './sonner'

it('toasts sit at the bottom right, on the inverse surface', async () => {
  render(<Toaster />)
  act(() => { toast('a') })
  const host = (await screen.findByText('a')).closest('[data-sonner-toaster]')!
  expect(host.getAttribute('data-y-position')).toBe('bottom')
  expect(host.getAttribute('data-x-position')).toBe('right')
  expect((host as HTMLElement).style.getPropertyValue('--normal-bg')).toBe('hsl(var(--inverse))')
})
