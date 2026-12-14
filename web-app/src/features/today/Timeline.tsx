import { useRef } from 'react'
import { AlertCircle, CheckCircle2, Circle, Clock3, Minus, type LucideIcon } from 'lucide-react'
import type { Day, DutyKey, DutyState } from './dayModel'
import { cn } from '@/lib/utils'

const LOOK: Record<DutyState, { icon: LucideIcon; chip: string; ink: string }> = {
  done: { icon: CheckCircle2, chip: 'bg-success/10', ink: 'text-success-ink' },
  open: { icon: Circle, chip: 'bg-primary/10', ink: 'text-primary-ink' },
  problem: { icon: AlertCircle, chip: 'bg-warning/15', ink: 'text-warning-ink' },
  later: { icon: Clock3, chip: 'bg-muted', ink: 'text-muted-foreground' },
  rest: { icon: Minus, chip: 'border border-dashed', ink: 'text-muted-foreground' },
}

/** Today's duties as one list: label, state in words, and an icon in the state's tint. A row opens its panel. */
export function Timeline({ day, onPick }: { day: Day; onPick: (k: DutyKey) => void }) {
  // M2: a duty that turns done while the page is open pops its check once; one done on load stays still.
  const seen = useRef<Partial<Record<DutyKey, DutyState>>>({})
  const ticked = useRef(new Set<DutyKey>())
  for (const d of day.duties) {
    const before = seen.current[d.key]
    if (before && before !== 'done' && d.state === 'done') ticked.current.add(d.key)
    if (d.state !== 'done') ticked.current.delete(d.key)
    seen.current[d.key] = d.state
  }
  return (
    <ol aria-label="Tugas hari ini" className="flex flex-col gap-1">
      {day.duties.map((d) => {
        const l = LOOK[d.state]
        const cur = day.current === d.key
        return (
          <li key={d.key}>
            <button type="button" onClick={() => onPick(d.key)} aria-current={cur ? 'step' : undefined} data-state={d.state}
              {...(ticked.current.has(d.key) && { 'data-tick': '' })}
              className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors duration-state hover:bg-muted',
                cur && 'bg-primary/5 ring-1 ring-inset ring-primary/30')}>
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-md transition-colors duration-state', l.chip,
                ticked.current.has(d.key) && 'animate-in zoom-in-50 duration-enter ease-spring')}>
                <l.icon className={cn('size-4', l.ink)} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{d.label}</span>
                <span className={cn('block text-label', d.state === 'done' || d.state === 'later' || d.state === 'rest' ? 'text-muted-foreground' : l.ink)}>{d.detail}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
