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

// Today's answer, kept per account and day: the Logbook (Apps Script) is slow and returns every row, so a page change
// or reload must not ask again. "sent" cannot turn back for the day, so it is never asked again; "open" shows at once
// and is checked again quietly. The read-back in lbSend still runs before every save.
const MEMO = 'logbook.today'
type Memo = { email: string; date: string; sent: boolean }
const readMemo = (a: LbAuth | null, date: string): Memo | null => {
  try { const m = JSON.parse(localStorage.getItem(MEMO) || 'null'); return a && m?.email === a.email && m?.date === date ? m : null } catch { return null }
}
const writeMemo = (m: Memo) => { try { localStorage.setItem(MEMO, JSON.stringify(m)) } catch { /* storage blocked */ } }

/** The logbook connection for this browser and whether today's row exists. */
export function useLogbook(date: string): Logbook {
  const [auth, setAuth] = useState(getLbAuth)
  const [status, setStatus] = useState<LbStatus>(() => {
    const m = readMemo(auth, date)
    return !auth ? 'none' : m ? (m.sent ? 'sent' : 'open') : 'checking'
  })
  const [error, setError] = useState('')
  const seq = useRef(0) // a newer check or a send makes an older answer stale

  const check = useCallback(async (a: LbAuth | null) => {
    const id = ++seq.current
    setError('')
    if (!a) { setStatus('none'); return }
    const m = readMemo(a, date)
    if (m?.sent) { setStatus('sent'); return }
    if (!m) setStatus('checking')
    const r = await lbToday(a, date)
    if (id !== seq.current) return
    if ('error' in r) { setStatus('error'); setError(r.error); return }
    setStatus(r.sent ? 'sent' : 'open')
    writeMemo({ email: a.email, date, sent: r.sent })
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
    if ('error' in r) setError(r.error); else { setStatus('sent'); writeMemo({ email: auth.email, date, sent: true }) }
    return r
  }, [auth, date])

  return { auth, status, error, connect, disconnect, recheck, send }
}
