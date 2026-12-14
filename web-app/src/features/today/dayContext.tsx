import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

// Hari ini publishes today's open duty count; the shell shows it as the rail badge and in the tab title.
// It stays when the user opens another page (null until Hari ini has loaded once in this session).
export type Reminder = { tone: 'aktif' | 'sebagian' | 'diam'; text: string } | null
type Ctx = { open: number | null; setOpen: (n: number | null) => void; reminder: Reminder; setReminder: (r: Reminder) => void }
const DayCtx = createContext<Ctx>({ open: null, setOpen: () => {}, reminder: null, setReminder: () => {} })

export function DayProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<number | null>(null)
  const [reminder, setReminder] = useState<Reminder>(null)
  return <DayCtx.Provider value={{ open, setOpen, reminder, setReminder }}>{children}</DayCtx.Provider>
}
export const useDayOpen = () => useContext(DayCtx).open
export const useReminder = () => useContext(DayCtx).reminder
/** The rail footer line; compared as text so a new object each render does not loop. */
export function usePublishReminder(r: Reminder) {
  const { setReminder } = useContext(DayCtx)
  const key = JSON.stringify(r)
  useEffect(() => setReminder(JSON.parse(key)), [key, setReminder])
}
export function usePublishDayOpen(open: number | null) {
  const { setOpen } = useContext(DayCtx)
  useEffect(() => setOpen(open), [open, setOpen])
}
