/**
 * Mode tema: 'system' (ikut peramban), 'light' atau 'dark'. Pilihan disimpan di
 * localStorage; kelas `dark` di <html> menggerakkan token Tailwind. Tanpa
 * pilihan tersimpan, tema terang.
 */
import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'shelia-theme'
const QUERY = '(prefers-color-scheme: dark)'

export type Theme = 'system' | 'light' | 'dark'

const readStored = (): Theme => {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'system' || v === 'dark' ? v : 'light'
  } catch {
    return 'light'
  }
}

const listeners = new Set<() => void>()
let current: Theme = 'light'

const render = () => {
  const dark = current === 'dark' || (current === 'system' && window.matchMedia(QUERY).matches)
  document.documentElement.classList.toggle('dark', dark)
}

/** A view transition can run: the browser has it and the person has not asked for less motion. */
export const canTransition = () =>
  typeof document.startViewTransition === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** With `from` (the toggle's centre), the new theme grows as a circle from that point (report 06 §4.3). */
export const setTheme = (theme: Theme, from?: { x: number; y: number }) => {
  current = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Penyimpanan bisa gagal di mode privat; tema tetap berlaku untuk sesi ini.
  }
  const apply = () => {
    render()
    listeners.forEach((listener) => listener())
  }
  if (!from || !canTransition()) return apply()
  const html = document.documentElement
  html.classList.add('theming') // index.css: no cross-fade, the circle does the work
  const t = document.startViewTransition(apply)
  const r = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y))
  const at = `at ${from.x}px ${from.y}px`
  t.ready
    .then(() => html.animate({ clipPath: [`circle(0px ${at})`, `circle(${r}px ${at})`] },
      { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' }))
    .catch(() => {}) // skipped transition: the theme is already applied
  const done = () => html.classList.remove('theming')
  t.finished.then(done, done)
}

/** Panggil sekali saat aplikasi dimuat. */
export const initTheme = () => {
  current = readStored()
  render()
  window.matchMedia(QUERY).addEventListener('change', render)
}

export const useTheme = () => ({
  theme: useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  ),
  setTheme,
})
