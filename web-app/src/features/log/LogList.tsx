import { ChevronRight, CircleCheck, CircleHelp, CircleX, LoaderCircle } from 'lucide-react'
import { causeOf, isBad, isStale, type ActionCard, type LogEntry } from '@/lib/apiLog'
import { cn } from '@/lib/utils'

const SRC = { shelia: 'Shelia', maganghub: 'MagangHub', logbook: 'Logbook' } as const
export const clock = (ms: number) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  .format(ms).replace(/[:.]/g, '.')
const dur = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1).replace('.', ',')} s` : `${ms} ms`)
/** The Logbook path is one long Apps Script URL: show the action instead. */
export const shortPath = (e: LogEntry) => (e.source === 'logbook' ? `Logbook · ${e.method} ${e.title}` : e.path)

export function Pill({ e, now }: { e: LogEntry; now: number }) {
  if (e.status === 'pending') return <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{isStale(e, now) ? 'Tidak ada jawaban' : 'Menunggu'}</span>
  const bad = isBad(e)
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums', bad ? 'bg-destructive/10 text-destructive-ink' : 'bg-success/10 text-success-ink')}>
      {e.status === null ? 'Gagal' : bad ? e.status : `OK ${e.status}`}
    </span>
  )
}

function Icon({ c, now }: { c: ActionCard; now: number }) {
  if (c.pending && c.entries.some((e) => e.status === 'pending' && !isStale(e, now))) return <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-hidden />
  if (c.pending) return <CircleHelp className="size-4 text-warning-ink" aria-hidden /> // no answer after 30 s
  return c.bad ? <CircleX className="size-4 text-destructive-ink" aria-hidden /> : <CircleCheck className="size-4 text-success-ink" aria-hidden />
}

/** One card per user action; open state is decided by the page and stays fixed. */
export function LogList({ cards, open, onToggle, selectedId, onSelect, onlyBad, now }: {
  cards: ActionCard[]; open: (key: string) => boolean; onToggle: (key: string) => void
  selectedId: number | undefined; onSelect: (id: number) => void; onlyBad: boolean; now: number
}) {
  return (
    <div className="flex flex-col gap-2">
      {cards.map((c) => {
        const isOpen = open(c.key)
        const rows = onlyBad ? c.entries.filter(isBad) : c.entries
        return (
          <section key={c.key} className="rounded-lg border bg-card">
            <button type="button" aria-expanded={isOpen} onClick={() => onToggle(c.key)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm">
              <Icon c={c} now={now} />
              <span className="flex-1 font-semibold">{c.action}</span>
              <span className="text-xs text-muted-foreground">{c.entries.length} panggilan · {dur(c.ms)} · {clock(c.at)}</span>
              <ChevronRight className={cn('size-4 text-muted-foreground transition-transform duration-fade', isOpen && 'rotate-90')} aria-hidden />
            </button>
            {isOpen && (
              <ul className="flex flex-col border-t">
                {rows.map((e) => {
                  const cause = causeOf(e, now)
                  return (
                    <li key={e.id}>
                      <button type="button" data-testid="log-row" aria-current={e.id === selectedId ? true : undefined} onClick={() => onSelect(e.id)}
                        className={cn('flex w-full flex-col gap-0.5 border-l-2 border-transparent px-3 py-2 text-left transition-colors duration-fade hover:bg-muted',
                          e.id === selectedId && 'border-primary bg-primary/5')}>
                        <span className="flex items-center gap-2">
                          <span className="flex-1 text-sm font-medium">{e.title}</span>
                          <Pill e={e} now={now} />
                          <span className="text-xs tabular-nums text-muted-foreground">{e.status === 'pending' ? dur(now - e.at) : dur(e.ms)}</span>
                        </span>
                        {cause && <span className="text-label text-destructive-ink">{cause}</span>}
                        <span className="block min-w-0 truncate font-mono text-xs text-muted-foreground">{e.source === 'logbook' ? shortPath(e) : `${SRC[e.source]} · ${e.method} ${e.path}`}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
