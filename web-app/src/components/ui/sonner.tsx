import { useSyncExternalStore } from 'react'
import { Toaster as Sonner } from 'sonner'

import { useTheme } from '@/lib/theme'

type ToasterProps = React.ComponentProps<typeof Sonner>

// Sonner's own phone breakpoint. On a phone a bottom toast covers the buttons at the end of a card
// (Kosongkan and Kirim log), so phones get it at the top, over the top bar.
const PHONE = '(max-width: 600px)'
const usePhone = () =>
  useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(PHONE)
      m.addEventListener?.('change', cb)
      return () => m.removeEventListener?.('change', cb)
    },
    () => window.matchMedia(PHONE).matches,
  )

/**
 * The app's toast outlet, mounted once in App.tsx. Toasts sit at the bottom right (top on a phone) on the
 * inverse surface (report 06 §3). Sonner styles the toast with its own attribute selectors,
 * so the surface comes in through its CSS variables and the rest needs `!`.
 * Toasts with an undo action pass `duration: 10_000` themselves.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme } = useTheme()
  const phone = usePhone()

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      position={phone ? 'top-center' : 'bottom-right'}
      duration={4500}
      visibleToasts={3}
      closeButton
      style={{
        '--normal-bg': 'hsl(var(--inverse))',
        '--normal-text': 'hsl(var(--inverse-foreground))',
        '--normal-border': 'transparent',
        '--border-radius': 'var(--radius)',
      } as React.CSSProperties}
      toastOptions={{
        classNames: {
          toast: '!shadow-[0_12px_32px_rgb(0_0_0/.22)]',
          description: '!text-inverse-foreground/80',
          actionButton: '!bg-transparent !text-inverse-link !font-semibold focus-visible:outline-inverse-link',
          closeButton: 'focus-visible:outline-inverse-link',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
