import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

// Hari ini publishes today's open duty count; the shell shows it as the rail badge and in the tab title.
// It stays when the user opens another page (null until Hari ini has loaded once in this session).
type Ctx = { open: number | null; setOpen: (n: number | null) => void }
const DayCtx = createContext<Ctx>({ open: null, setOpen: () => {} })

export function DayProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<number | null>(null)
  return <DayCtx.Provider value={{ open, setOpen }}>{children}</DayCtx.Provider>
}
export const useDayOpen = () => useContext(DayCtx).open
export function usePublishDayOpen(open: number | null) {
  const { setOpen } = useContext(DayCtx)
  useEffect(() => setOpen(open), [open, setOpen])
}
