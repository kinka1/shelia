// Every colour pair the design system promises (report 06 §2.1) meets WCAG 2.2 AA in both themes.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync('src/index.css', 'utf8') // vitest runs from web-app
const block = (sel: string) => {
  const i = css.indexOf(`${sel} {`)
  return css.slice(i, css.indexOf('}', i))
}
const parse = (s: string) =>
  Object.fromEntries([...s.matchAll(/--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%;/g)].map((m) => [m[1], [+m[2], +m[3], +m[4]]]))
const root = parse(block(':root'))
const THEMES = { light: root, dark: { ...root, ...parse(block('.dark')) } } as Record<string, Record<string, number[]>>

const rgb = ([h, s, l]: number[]) => {
  s /= 100; l /= 100
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))
}
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const TEXT: [string, string][] = [
  ...['background', 'card', 'muted', 'popover'].flatMap((bg) => [['foreground', bg], ['muted-foreground', bg]] as [string, string][]),
  ['primary-ink', 'card'], ['primary-foreground', 'primary'], ['success-ink', 'card'], ['warning-ink', 'card'],
  ['info-ink', 'card'], ['destructive-ink', 'card'], ['destructive-foreground', 'destructive'],
  ['sidebar-foreground', 'sidebar'], ['sidebar-accent-foreground', 'sidebar-accent'],
  ['inverse-foreground', 'inverse'], ['inverse-link', 'inverse'],
]
const UI: [string, string][] = [['input', 'card'], ['input', 'background'], ['ring', 'background'], ['ring', 'card'],
  ['success', 'card'], ['destructive', 'card'], ['primary', 'card'], ['inverse-link', 'sidebar'], ['inverse-link', 'code']]
const TINT: Record<string, Record<string, number>> = {
  light: { success: 0.1, info: 0.1, destructive: 0.1, warning: 0.15, primary: 0.05 },
  dark: { success: 0.15, info: 0.15, destructive: 0.15, warning: 0.15, primary: 0.1 },
}

for (const [theme, t] of Object.entries(THEMES)) {
  const c = (name: string) => {
    if (!t[name]) throw new Error(`--${name} missing (${theme})`)
    return rgb(t[name])
  }
  const check = (fg: string, bg: string, min: number, bgRgb = c(bg)) => {
    const r = ratio(c(fg), bgRgb)
    expect(r >= min, `${fg} on ${bg} (${theme}) ${r.toFixed(2)} < ${min}`).toBe(true)
  }
  test(`text pairs reach 4.5:1 (${theme})`, () => { for (const [fg, bg] of TEXT) check(fg, bg, 4.5) })
  test(`control edges and fills reach 3:1 (${theme})`, () => { for (const [fg, bg] of UI) check(fg, bg, 3) })
  test(`ink on its own tint reaches 4.5:1 (${theme})`, () => {
    for (const [x, a] of Object.entries(TINT[theme])) {
      const over = c(x).map((v, i) => v * a + c('card')[i] * (1 - a))
      check(`${x}-ink`, `${x}/${a} tint`, 4.5, over)
    }
  })
}
