// Base rules every page relies on: focus, platform hints, reduced motion, motion, radius and type tokens.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import tw from '../../tailwind.config'

const css = readFileSync('src/index.css', 'utf8') // vitest runs from web-app
const ext = (tw as any).theme.extend

test('global focus ring', () => expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid hsl\(var\(--ring\)\);[^}]*outline-offset:\s*2px/))

test('color-scheme and scroll padding', () => {
  expect(css).toMatch(/:root\s*\{[^}]*color-scheme:\s*light/)
  expect(css).toMatch(/\.dark\s*\{[^}]*color-scheme:\s*dark/)
  expect(css).toMatch(/scroll-padding-top:\s*4\.5rem/)
})

test('reduced motion keeps animations but makes them instant', () => {
  const rm = css.slice(css.indexOf('@media (prefers-reduced-motion'))
  const all = rm.slice(rm.indexOf('*::after'), rm.indexOf('}'))
  for (const r of ['animation-duration: 0.01ms', 'animation-delay: 0s', 'transition-duration: 0.01ms', 'transition-delay: 0s', 'scroll-behavior: auto']) expect(all).toContain(r)
  // Radix waits for animationend before it unmounts a dialog: `animation: none` on every element would keep it open.
  expect(all).not.toMatch(/animation:\s*none/)
})

test('motion tokens', () => {
  for (const [k, v] of [['tap', 120], ['fade', 200], ['state', 300], ['enter', 400], ['travel', 600]]) expect(css).toContain(`--dur-${k}: ${v}ms`)
  expect(css).toContain('--ease-out: cubic-bezier(.2,.8,.2,1)')
  expect(ext.transitionDuration).toMatchObject({ tap: '120ms', fade: '200ms', state: '300ms', enter: '400ms', travel: '600ms' })
  expect(ext.transitionTimingFunction).toMatchObject({ out: 'cubic-bezier(.2,.8,.2,1)', in: 'cubic-bezier(.2,0,1,.9)', spring: 'cubic-bezier(.34,1.56,.64,1)' })
})

test('radius, type, tabular numbers', () => {
  expect(css).toContain('--radius: 0.75rem')
  expect(ext.borderRadius).toMatchObject({ lg: 'var(--radius)', md: 'calc(var(--radius) - 4px)', sm: 'calc(var(--radius) - 6px)', xs: '4px' })
  expect(ext.fontSize.label).toEqual(['13px', '20px'])
  // Inter's tnum also makes the hyphen tabular ("Check-in" reads "Check - in"), so body text stays
  // proportional and tables, where columns of numbers must line up, get tabular figures.
  expect(css).toMatch(/body\s*\{[^}]*font-feature-settings:\s*'cv11' 1;/)
  expect(css).not.toMatch(/body\s*\{[^}]*'tnum'/)
  expect(readFileSync('src/components/ui/table.tsx', 'utf8')).toMatch(/<table[\s\S]*?tabular-nums/)
})

test('focus outlines inside the map are drawn inward, not cut by its rounded frame', () =>
  expect(css).toMatch(/\.leaflet-container a:focus-visible\s*\{[^}]*outline-offset:\s*-2px/))

test('the toast action shows a light focus ring, which sonner turns off', () =>
  expect(css).toMatch(/\[data-sonner-toast\]\[data-styled='true'\] \[data-button\]:focus-visible\s*\{[^}]*outline:\s*2px solid hsl\(var\(--inverse-link\)\)/))

test('unused animations are gone, shimmer is there', () => {
  for (const n of ['slide-in', 'fadeIn', 'slideUp']) expect(css).not.toContain(`@keyframes ${n}`)
  for (const n of ['reason-glow', 'point-left']) expect(Object.keys(ext.keyframes)).not.toContain(n)
  expect(ext.animation.shimmer).toBe('shimmer 1.2s linear infinite')
})
