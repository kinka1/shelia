import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { todayWIB } from '@/lib/dailyLog'
import { useWibDate } from '@/lib/useWibDate'

// Hari ini publishes today's open duty count and the reminder line; the shell shows them in the rail and the tab title.
// They stay when the user opens another page, and each carries its date: past midnight they are hidden until Hari ini
// publishes the new day (null until Hari ini has loaded once in this session).
export type Reminder = { tone: 'aktif' | 'sebagian' | 'diam'; text: string } | null
type Dated<T> = { date: string; v: T }
type Ctx = { open: Dated<number | null>; setOpen: (d: Dated<number | null>) => void; reminder: Dated<Reminder>; setReminder: (d: Dated<Reminder>) => void }
const NONE = { date: '', v: null }
const DayCtx = createContext<Ctx>({ open: NONE, setOpen: () => {}, reminder: NONE, setReminder: () => {} })

export function DayProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Dated<number | null>>(NONE)
  const [reminder, setReminder] = useState<Dated<Reminder>>(NONE)
  return <DayCtx.Provider value={{ open, setOpen, reminder, setReminder }}>{children}</DayCtx.Provider>
}
export function useDayOpen() {
  const { open } = useContext(DayCtx)
  return open.date === useWibDate() ? open.v : null
}
export function useReminder() {
  const { reminder } = useContext(DayCtx)
  return reminder.date === useWibDate() ? reminder.v : null
}
export function usePublishDayOpen(open: number | null, date = todayWIB()) {
  const { setOpen } = useContext(DayCtx)
  useEffect(() => setOpen({ date, v: open }), [open, date, setOpen])
}
/** Compared as text so a new object each render does not loop. */
export function usePublishReminder(r: Reminder, date = todayWIB()) {
  const { setReminder } = useContext(DayCtx)
  const key = JSON.stringify(r)
  useEffect(() => setReminder({ date, v: JSON.parse(key) }), [key, date, setReminder])
}
