import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CONFIG, errorText, jitter, sheliaApi, type ApiError } from '@/lib/shelia'
import { clockOf, readQueue, type FaceCheck } from '@/lib/faceQueue'

const POLL = 5_000

/** Shelia's status for today, plus the open face check; does nothing until there is a Shelia login. */
export function useToday(enabled = true) {
  const [today, setToday] = useState<any>(null)
  const [shifts, setShifts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // A queued clock is held until its face verdict: V1 today does not show it, so it is tracked here.
  const [check, setCheck] = useState<FaceCheck | null>(null)

  const reload = useCallback(async (action = 'Muat status hari ini') => {
    setLoading(true)
    setError('')
    try {
      const res = await sheliaApi('/attendance-integration/user/today', {
        method: 'POST', json: jitter({ lat: CONFIG.LAT, lng: CONFIG.LNG }), action,
      })
      const t = res.data || {}
      let list: any[] = []
      if (t.next_action === 'check_in') {
        try {
          const s = await sheliaApi('/v2/attendance/shifts/available', { action: 'Muat shift' })
          list = Array.isArray(s.data) ? s.data : []
        } catch (e) {
          if ((e as ApiError).status !== 401) setError(errorText(e as ApiError))
        }
      }
      // The open check, so a closed page finds its wait again. A failed read keeps what is known.
      try { setCheck((await readQueue()).mine) } catch { /* next load or poll */ }
      setToday(t)
      setShifts(list)
    } catch (e) {
      if ((e as ApiError).status !== 401) setError(errorText(e as ApiError))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (enabled) void reload() }, [reload, enabled])

  // Poll a pending check; a verdict ends the wait. A retake waits for the employee, so no polling then.
  const pendingId = check?.status === 'pending' ? check.id : null
  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    if (!pendingId) return
    const t = setInterval(async () => {
      let c: FaceCheck | null
      try { const q = await readQueue(pendingId); c = q.check ?? q.mine } catch { return } // next tick
      if (!c) return
      const what = `Absen ${c.kind === 'check_in' ? 'masuk' : 'pulang'} tercatat${c.clock_time ? ` ${clockOf(c.clock_time)}` : ''}`
      if (c.status === 'verified') { toast.success(`${what}.`); setCheck(null); void reloadRef.current() }
      else if (c.status === 'hr_review') { toast.info(`${what}, menunggu konfirmasi HR.`); setCheck(null); void reloadRef.current() }
      else setCheck(c)
    }, POLL)
    return () => clearInterval(t)
  }, [pendingId])

  return { today, shifts, loading, reload, error, check, setCheck }
}
