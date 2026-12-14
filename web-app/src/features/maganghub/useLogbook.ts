import { useCallback, useEffect, useRef, useState } from 'react'
import { onSignedOut } from '@/lib/maganghub'
import { clearLbAuth, getLbAuth, lbEvidence, lbLogin, lbSend, lbToday, setLbAuth, type LbAuth } from '@/lib/logbook'

export type LbStatus = 'none' | 'checking' | 'open' | 'sent' | 'error'
export type Logbook = {
  auth: LbAuth | null
  status: LbStatus
  /** Last check or send error, '' when none. */
  error: string
  /** '' on success, else the logbook's message. */
  connect(email: string, pin: string): Promise<string>
  disconnect(): void
  recheck(): void
  send(activities: string): Promise<{ ok: true } | { error: string }>
}

/** The logbook connection for this browser and whether today's row exists. */
export function useLogbook(date: string): Logbook {
  const [auth, setAuth] = useState(getLbAuth)
  const [status, setStatus] = useState<LbStatus>(auth ? 'checking' : 'none')
  const [error, setError] = useState('')
  const seq = useRef(0) // a newer check or a send makes an older answer stale

  const check = useCallback(async (a: LbAuth | null) => {
    const id = ++seq.current
    setError('')
    if (!a) { setStatus('none'); return }
    setStatus('checking')
    const r = await lbToday(a, date)
    if (id !== seq.current) return
    if ('error' in r) { setStatus('error'); setError(r.error) } else setStatus(r.sent ? 'sent' : 'open')
  }, [date])
  useEffect(() => { void check(auth) }, [auth, check])

  const connect = useCallback(async (email: string, pin: string) => {
    const r = await lbLogin(email, pin)
    if ('error' in r) return r.error
    setLbAuth(r); setAuth(r)
    return ''
  }, [])
  const disconnect = useCallback(() => { clearLbAuth(); setAuth(null) }, [])
  useEffect(() => onSignedOut('logbook', () => setAuth(null)), [])
  const recheck = useCallback(() => { void check(auth) }, [auth, check])
  const send = useCallback(async (activities: string) => {
    if (!auth) return { error: 'Logbook belum terhubung.' }
    ++seq.current
    setError('')
    const r = await lbSend(auth, date, activities, lbEvidence())
    if ('error' in r) setError(r.error); else setStatus('sent')
    return r
  }, [auth, date])

  return { auth, status, error, connect, disconnect, recheck, send }
}
