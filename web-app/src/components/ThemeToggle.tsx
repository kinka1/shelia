import { Monitor, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme, type Theme } from '@/lib/theme'

const NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }
const LABEL: Record<Theme, string> = { system: 'Sistem', light: 'Terang', dark: 'Gelap' }
const ICON = { system: Monitor, light: Sun, dark: Moon }

/** Satu tombol yang berputar: Sistem, Terang, Gelap. */
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const Icon = ICON[theme]
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={(e) => {
        // The button's centre, not the pointer: a keyboard press has no pointer position.
        const r = e.currentTarget.getBoundingClientRect()
        setTheme(NEXT[theme], { x: r.left + r.width / 2, y: r.top + r.height / 2 })
      }}
      aria-label={`Tema: ${LABEL[theme]}. Ketuk untuk ganti ke ${LABEL[NEXT[theme]]}`}
      title={`Tema: ${LABEL[theme]}`}
    >
      <Icon />
    </Button>
  )
}
