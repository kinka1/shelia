import { useEffect, useState } from 'react'
import { todayWIB } from './dailyLog'

/** Today's Jakarta date, kept current in a tab left open: checked every minute and whenever the tab comes back
 *  into view or gets focus (timers sleep with the laptop). Day-scoped state keys off this value. */
export function useWibDate(): string {
  const [date, setDate] = useState(todayWIB)
  useEffect(() => {
    const check = () => setDate(todayWIB())
    const t = setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check) }
  }, [])
  return date
}
