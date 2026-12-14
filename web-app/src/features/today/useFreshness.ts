import { useEffect, useRef, useState } from 'react'

const STALE = 60_000 // hidden this long: the day is loaded again when the tab comes back

/** Keeps Hari ini fresh without a button: reload after the tab was hidden for a minute, and when the connection returns. */
export function useFreshness(reload: () => void): { online: boolean; backOnline: boolean } {
  const [online, setOnline] = useState(() => navigator.onLine !== false)
  const [backOnline, setBackOnline] = useState(false)
  const run = useRef(reload)
  run.current = reload
  useEffect(() => {
    let hiddenAt: number | null = null
    let t: ReturnType<typeof setTimeout> | undefined
    const vis = () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return }
      if (hiddenAt !== null && Date.now() - hiddenAt >= STALE) run.current()
      hiddenAt = null
    }
    const on = () => { setOnline(true); setBackOnline(true); run.current(); clearTimeout(t); t = setTimeout(() => setBackOnline(false), 4000) }
    const off = () => { setOnline(false); setBackOnline(false) }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', on); window.removeEventListener('offline', off); clearTimeout(t) }
  }, [])
  return { online, backOnline }
}
