// Keeps class names on the design system: the five type steps, the 4 px spacing grid, and -ink for coloured text.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const files = (readdirSync('src', { recursive: true }) as string[]) // vitest runs from web-app
  .filter((f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx'))
  .map((f) => join('src', f))
const hits = (re: RegExp) =>
  files.flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((line, i) =>
    [...line.matchAll(new RegExp(re, 'g'))].map((m) => `${f}:${i + 1}: ${m[0]}`)))

test('no arbitrary text sizes', () => expect(hits(/text-\[\d+(\.\d+)?px\]|\btext-lg\b/)).toEqual([]))
test('spacing on the 4 px grid', () =>
  expect(hits(/\b(m|p|mt|mb|ml|mr|mx|my|pt|pb|pl|pr|px|py|gap|gap-x|gap-y|space-x|space-y)-(2\.5|3\.5)\b|\bgap(-[xy])?-\[\d+px\]/)).toEqual([]))
test('no fill colour used as text', () => expect(hits(/\btext-(primary|success|warning|info|destructive)(\/\d+)?(?![-\w])/)).toEqual([]))
