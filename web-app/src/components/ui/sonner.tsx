import { Toaster as Sonner } from 'sonner'

import { useTheme } from '@/lib/theme'
import { useMedia } from '@/lib/useMedia'

type ToasterProps = React.ComponentProps<typeof Sonner>

// The shell's phone breakpoint: below it the bottom bar and the sticky action bar sit at the bottom,
// so toasts go to the top, over the header.
const PHONE = '(max-width: 767px)'

/**
 * The app's toast outlet, mounted once in App.tsx. Toasts sit at the bottom right (top on a phone) on the
 * inverse surface (report 06 §3). Sonner styles the toast with its own attribute selectors,
 * so the surface comes in through its CSS variables and the rest needs `!`.
 * Toasts with an undo action pass `duration: 10_000` themselves.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme } = useTheme()
  const phone = useMedia(PHONE)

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
          actionButton: '!bg-transparent !text-inverse-link !font-semibold',
          closeButton: 'focus-visible:outline-inverse-link',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
