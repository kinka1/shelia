import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { CheckInStatus } from '@/lib/adminAttendance'

export type Job = { id: string; name: string; at: string; status: CheckInStatus }
const HOLD = 10_000

/** Each save waits 10 s with a "Batalkan" toast; nothing reaches Shelia before then. Leaving the page sends at once. */
export function useHeldSave(send: (job: Job) => Promise<void>, onResult: (job: Job, error: unknown | null) => void) {
  const timers = useRef(new Map<string, { job: Job; t: ReturnType<typeof setTimeout> }>())
  const sending = useRef(new Set<string>()) // sent, answer not back yet: still held, so the row cannot be edited from old values
  const [held, setHeld] = useState<Set<string>>(new Set())
  const fns = useRef({ send, onResult })
  fns.current = { send, onResult }
  const sync = () => setHeld(new Set([...timers.current.keys(), ...sending.current]))

  const fire = useCallback((job: Job) => {
    timers.current.delete(job.id)
    sending.current.add(job.id)
    toast.dismiss(`held-${job.id}`) // sent: Batalkan can no longer cancel, so it must not stay on screen
    const end = (e: unknown | null) => { sending.current.delete(job.id); sync(); fns.current.onResult(job, e) }
    fns.current.send(job).then(() => end(null), end)
  }, [])
  const cancel = useCallback((id: string) => {
    const h = timers.current.get(id)
    if (!h) { toast.info('Sudah terkirim, tidak bisa dibatalkan.'); return }
    clearTimeout(h.t); timers.current.delete(id); toast.dismiss(`held-${id}`); sync()
  }, [])
  const hold = useCallback((job: Job) => {
    if (timers.current.has(job.id) || sending.current.has(job.id)) return
    timers.current.set(job.id, { job, t: setTimeout(() => { fire(job); sync() }, HOLD) })
    sync()
    toast(`Menyimpan absen ${job.name} dalam 10 dtk`, { id: `held-${job.id}`, duration: HOLD, action: { label: 'Batalkan', onClick: () => cancel(job.id) } })
  }, [fire, cancel])

  useEffect(() => {
    const ask = (e: BeforeUnloadEvent) => { if (timers.current.size) e.preventDefault() }
    window.addEventListener('beforeunload', ask)
    const map = timers.current
    return () => {
      window.removeEventListener('beforeunload', ask)
      for (const { job, t } of [...map.values()]) { clearTimeout(t); fire(job) } // leaving Ubah Absen: send now
    }
  }, [fire])

  return { held, hold, cancel }
}
