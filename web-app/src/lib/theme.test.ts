import { afterEach, describe, expect, it, vi } from 'vitest'
import { initTheme, setTheme } from '@/lib/theme'

const html = document.documentElement

function mockDark(initial: boolean) {
  let cb: () => void = () => {}
  const mql = {
    matches: initial,
    addEventListener: (_: string, fn: () => void) => (cb = fn),
  }
  window.matchMedia = (() => mql) as unknown as typeof window.matchMedia
  return (v: boolean) => {
    mql.matches = v
    cb()
  }
}

describe('theme', () => {
  afterEach(() => {
    localStorage.clear()
    html.classList.remove('dark')
  })

  it('defaults to light when nothing is stored, even in a dark browser', () => {
    mockDark(true)
    initTheme()
    expect(html).not.toHaveClass('dark')
  })

  it('stored system follows the browser, live', () => {
    const flip = mockDark(true)
    localStorage.setItem('shelia-theme', 'system')
    initTheme()
    expect(html).toHaveClass('dark')
    flip(false)
    expect(html).not.toHaveClass('dark')
  })

  it('stored light ignores a dark browser', () => {
    mockDark(true)
    localStorage.setItem('shelia-theme', 'light')
    initTheme()
    expect(html).not.toHaveClass('dark')
  })

  it('setTheme dark persists and applies', () => {
    mockDark(false)
    initTheme()
    setTheme('dark')
    expect(html).toHaveClass('dark')
    expect(localStorage.getItem('shelia-theme')).toBe('dark')
  })

  describe('circular reveal', () => {
    const media = (reduce: boolean) =>
      (window.matchMedia = ((q: string) => ({ matches: q.includes('reduced-motion') && reduce, addEventListener() {} })) as unknown as typeof window.matchMedia)
    const stubStart = () => {
      const start = vi.fn((cb: () => void) => { cb(); return { ready: Promise.resolve(), finished: Promise.resolve() } })
      Object.assign(document, { startViewTransition: start })
      html.animate = vi.fn() as unknown as typeof html.animate
      return start
    }
    afterEach(() => { delete (document as { startViewTransition?: unknown }).startViewTransition })

    it('with a click point, switches inside a view transition and reveals from that point', async () => {
      media(false)
      const start = stubStart()
      setTheme('dark', { x: 10, y: 20 })
      expect(start).toHaveBeenCalledTimes(1)
      expect(html).toHaveClass('dark')
      await new Promise((r) => setTimeout(r))
      expect(html.animate).toHaveBeenCalledWith(
        expect.objectContaining({ clipPath: expect.arrayContaining([expect.stringContaining('circle(0px at 10px 20px)')]) }),
        expect.objectContaining({ duration: 600, pseudoElement: '::view-transition-new(root)' }))
      expect(html).not.toHaveClass('theming')
    })

    it('without support, without a click point, or with reduced motion, switches directly', () => {
      media(false)
      setTheme('dark', { x: 1, y: 1 }) // no startViewTransition
      expect(html).toHaveClass('dark')
      const start = stubStart()
      setTheme('light')
      expect(html).not.toHaveClass('dark')
      media(true)
      setTheme('dark', { x: 1, y: 1 })
      expect(html).toHaveClass('dark')
      expect(start).not.toHaveBeenCalled()
    })
  })
})
