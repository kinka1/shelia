import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme, type Theme } from '@/lib/theme'

const LABEL = { light: 'Terang', dark: 'Gelap' } as const

/** Two states: Terang and Gelap; "Sistem" lives in the account menu. From Sistem it switches to the opposite of what shows. */
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const shown: 'light' | 'dark' = theme === 'system' ? (document.documentElement.classList.contains('dark') ? 'dark' : 'light') : theme
  const next: Theme = shown === 'dark' ? 'light' : 'dark'
  const Icon = shown === 'dark' ? Moon : Sun
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={(e) => {
        // The button's centre, not the pointer: a keyboard press has no pointer position.
        const r = e.currentTarget.getBoundingClientRect()
        setTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
      }}
      aria-label={`Tema: ${LABEL[shown]}. Ketuk untuk ganti ke ${LABEL[next]}`}
      title={`Tema: ${LABEL[shown]}`}
    >
      <Icon />
    </Button>
  )
}
