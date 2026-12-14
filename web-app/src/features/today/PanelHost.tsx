import { useEffect, useState, type ReactNode } from 'react'
import type { Panel } from './dayModel'

/** Every panel stays mounted (the log form owns MagangHub and Logbook state); only the shown one is visible. */
export function PanelHost({ show, panels, refreshing = false }: { show: Panel; panels: Partial<Record<Panel, ReactNode>>; refreshing?: boolean }) {
  // A quiet refresh: a 2 px bar sweeps across the top after 400 ms; the panel stays usable.
  const [bar, setBar] = useState(false)
  useEffect(() => {
    if (!refreshing) { setBar(false); return }
    const t = setTimeout(() => setBar(true), 400)
    return () => clearTimeout(t)
  }, [refreshing])
  return (
    <div className="relative overflow-hidden rounded-lg [view-transition-name:hari-panel]">
      {bar && <div className="absolute inset-x-0 top-0 h-0.5 overflow-hidden" aria-hidden><div className="h-full w-1/3 bg-primary animate-progress-sweep" /></div>}
      {(Object.keys(panels) as Panel[]).map((k) => (
        <section key={k} data-panel={k} hidden={k !== show} className="rounded-lg border bg-card p-5 [&_h2]:outline-none">
          {panels[k]}
        </section>
      ))}
    </div>
  )
}

/** Focus the heading of the shown panel, so a keyboard or screen reader user lands on what changed. */
export function focusPanel(k: Panel) {
  const h = document.querySelector<HTMLElement>(`[data-panel="${k}"] h2`)
  h?.setAttribute('tabindex', '-1')
  h?.focus({ preventScroll: true })
}
