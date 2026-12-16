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

  useEffect(() => { if (enabled) void reload(); else setCheck(null) }, [reload, enabled]) // logged out: no check to follow

  // Poll a pending check; a verdict ends the wait. A retake waits for the employee, so no polling then.
  const pendingId = check?.status === 'pending' ? check.id : null
  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    if (!pendingId || !enabled) return
    // One read at a time: the next starts 5 s after the last answer, and nothing acts after the cleanup.
    let live = true
    let t: ReturnType<typeof setTimeout>
    const tick = async () => {
      let c: FaceCheck | null | undefined
      try { const q = await readQueue(pendingId); c = q.check ?? q.mine } catch { c = undefined } // try again next tick
      if (!live) return
      if (c === null) { setCheck(null); void reloadRef.current(); return } // the check is gone: read the day again
      if (c) {
        const what = `Absen ${c.kind === 'check_in' ? 'masuk' : 'pulang'} tercatat${c.clock_time ? ` ${clockOf(c.clock_time)}` : ''}`
        if (c.status === 'verified') { toast.success(`${what}.`); setCheck(null); void reloadRef.current(); return }
        if (c.status === 'hr_review') { toast.info(`${what}, menunggu konfirmasi HR.`); setCheck(null); void reloadRef.current(); return }
        setCheck(c)
      }
      t = setTimeout(tick, POLL)
    }
    t = setTimeout(tick, POLL)
    return () => { live = false; clearTimeout(t) }
  }, [pendingId, enabled])

  return { today, shifts, loading, reload, error, check, setCheck }
}
