import type { ReactNode } from 'react'
import type { Panel } from './dayModel'

/** Every panel stays mounted (the log form owns MagangHub and Logbook state); only the shown one is visible. */
export function PanelHost({ show, panels }: { show: Panel; panels: Partial<Record<Panel, ReactNode>> }) {
  return (
    <div className="[view-transition-name:hari-panel]">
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
