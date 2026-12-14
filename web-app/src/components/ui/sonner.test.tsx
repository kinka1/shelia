import { act, render, screen } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, expect, it } from 'vitest'
import { Toaster } from './sonner'

it('toasts sit at the bottom right, on the inverse surface', async () => {
  render(<Toaster />)
  act(() => { toast('a') })
  const host = (await screen.findByText('a')).closest('[data-sonner-toaster]')!
  expect(host.getAttribute('data-y-position')).toBe('bottom')
  expect(host.getAttribute('data-x-position')).toBe('right')
  expect((host as HTMLElement).style.getPropertyValue('--normal-bg')).toBe('hsl(var(--inverse))')
})

const realMatchMedia = window.matchMedia
afterEach(() => { window.matchMedia = realMatchMedia })

it('on a phone, toasts sit at the top, clear of the action buttons at the end of a card', async () => {
  window.matchMedia = ((q: string) => ({ matches: q === '(max-width: 600px)', addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
  render(<Toaster />)
  act(() => { toast('b') })
  const host = (await screen.findByText('b')).closest('[data-sonner-toaster]')!
  expect(host.getAttribute('data-y-position')).toBe('top')
})
