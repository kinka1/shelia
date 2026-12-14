import { CircleCheck, CircleMinus, CircleX, Clock, Eye, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Tone } from './model'

const LOOK: Record<Tone, [string, typeof Clock]> = {
  success: ['bg-success/10 text-success-ink', CircleCheck],
  warning: ['bg-warning/15 text-warning-ink', Clock],
  review: ['bg-info/10 text-info-ink', Eye],
  danger: ['bg-destructive/10 text-destructive-ink', CircleX],
  neutral: ['bg-muted text-muted-foreground', CircleMinus],
}
/** Status = icon + label + tint, never colour alone. */
export function Tag({ tone, label, locked }: { tone: Tone; label: string; locked?: boolean }) {
  const [cls, Icon] = LOOK[tone]
  const I = locked ? Lock : Icon
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold', cls)}>
      <I className="size-3" aria-hidden />{label}
    </span>
  )
}
