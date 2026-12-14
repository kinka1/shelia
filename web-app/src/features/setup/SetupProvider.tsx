import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useSession } from '@/features/session/SessionProvider'
import { useMhToken } from '@/features/maganghub/useMhToken'
import { getGenSettings } from '@/features/maganghub/GenerateSettings'
import { useRemindMe } from '@/features/remind/useRemindMe'
import { useExtension } from '@/lib/extension'
import { getLbAuth } from '@/lib/logbook'
import { useMedia } from '@/lib/useMedia'
import { migrateSetup, readSetup, setupModel, writeSetup, type Setup, type StepKey, type Stored } from './setupModel'

type Ctx = { setup: Setup; stored: Stored; update: (p: Partial<Stored>) => void; remind: ReturnType<typeof useRemindMe>; extVersion: string | null | undefined; refreshMh: () => void; laptop: boolean }
const SetupCtx = createContext<Ctx | null>(null)

// Chromium browsers run the unpacked extension; Firefox and Safari do not.
const chromium = () => { const ua = navigator.userAgent; return !/Firefox\//.test(ua) && !(/Safari\//.test(ua) && !/Chrom(e|ium)\//.test(ua)) }

/** Computes the setup model once for the whole app from live state and the few stored answers. */
export function SetupProvider({ children }: { children: ReactNode }) {
  const { token, employee } = useSession()
  const ext = useExtension()
  const mh = useMhToken()
  const remind = useRemindMe()
  const phone = useMedia('(max-width: 767px)')
  const [stored, setStored] = useState(() => { migrateSetup(); return readSetup() })
  const update = useCallback((p: Partial<Stored>) => writeSetup(p), [])
  useEffect(() => { const h = () => setStored(readSetup()); window.addEventListener('phoenix:setup', h); return () => window.removeEventListener('phoenix:setup', h) }, [])
  const seen = useRef(false) // the extension answered earlier in this session
  if (ext.version) seen.current = true
  const gen = getGenSettings()
  const laptop = !phone && chromium()
  const setup = setupModel({
    now: Date.now(), laptop, wasDone: !!stored.done,
    shelia: { token: !!token, name: employee?.full_name },
    ext: { version: ext.version, lost: seen.current && ext.version === null },
    mh: { status: mh.status, expiry: mh.expiry },
    telegram: { invite: remind.me?.invite ?? null, joined: stored.telegram === 'yes' },
    generate: { saved: !!gen, check: stored.genCheck?.check ?? null, reason: stored.genCheck?.reason },
    logbook: { connected: !!getLbAuth(), pinError: false },
    skips: stored.skips ?? {},
  })
  // The gate closes for good once the required steps are settled; done steps get their first-seen time as proof.
  const doneKeys = setup.steps.filter((s) => s.state === 'done').map((s) => s.key).join(',')
  useEffect(() => {
    const at = { ...stored.at }
    let changed = false
    for (const k of doneKeys ? (doneKeys.split(',') as StepKey[]) : []) if (!at[k]) { at[k] = Date.now(); changed = true }
    if (changed || (setup.requiredLeft === 0 && !stored.done)) update({ at, ...(setup.requiredLeft === 0 && { done: true }) })
  }, [doneKeys, setup.requiredLeft]) // eslint-disable-line react-hooks/exhaustive-deps
  return <SetupCtx.Provider value={{ setup, stored, update, remind, extVersion: ext.version, refreshMh: mh.refresh, laptop }}>{children}</SetupCtx.Provider>
}

/** Null outside the provider (pages rendered alone in tests). */
export const useSetupOptional = (): Ctx | null => useContext(SetupCtx)

export function useSetup(): Ctx {
  const c = useContext(SetupCtx)
  if (!c) throw new Error('useSetup outside SetupProvider')
  return c
}
