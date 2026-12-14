import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Button } from './button'

it('sizes, focus and disabled follow the system', () => {
  render(<><Button size="sm">a</Button><Button>b</Button><Button size="lg">c</Button><Button variant="link">d</Button></>)
  const [sm, md, lg, link] = screen.getAllByRole('button')
  expect(sm.className).toMatch(/\bh-8\b/)
  expect(md.className).toMatch(/\bh-9\b/)
  expect(lg.className).toMatch(/\bh-11\b/)
  for (const b of [sm, md, lg]) {
    expect(b.className).not.toMatch(/focus-visible:(ring|outline-none)/) // the global :focus-visible outline shows
    expect(b.className).toMatch(/disabled:opacity-45/)
    expect(b.className).toMatch(/active:scale-\[\.97\]/)
  }
  expect(link.className).toMatch(/text-primary-ink/)
})
