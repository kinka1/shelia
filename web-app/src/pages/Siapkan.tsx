import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { CheckCircle2, Circle, Laptop, Minus, AlertCircle, type LucideIcon } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import LoginPage from '@/features/session/LoginPage'
import { LogbookConnect } from '@/features/maganghub/LogbookConnect'
import { GenerateSettings } from '@/features/maganghub/GenerateSettings'
import { PanelHost, focusPanel } from '@/features/today/PanelHost'
import { useSetup } from '@/features/setup/SetupProvider'
import { ExtStep, RESUME } from '@/features/setup/ExtStep'
import { MhConnectPanel } from '@/features/maganghub/MhConnect'
import type { Step, StepKey } from '@/features/setup/setupModel'
import { lbLogin, setLbAuth } from '@/lib/logbook'
import { canTransition } from '@/lib/theme'
import { cn } from '@/lib/utils'

const hm = (ms: number) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(/[:.]/, '.')
const LOOK: Record<Step['state'], { icon: LucideIcon; chip: string; ink: string }> = {
  done: { icon: CheckCircle2, chip: 'bg-success/10', ink: 'text-success-ink' },
  open: { icon: Circle, chip: 'bg-primary/10', ink: 'text-primary-ink' },
  skipped: { icon: Minus, chip: 'border border-dashed', ink: 'text-muted-foreground' },
  na: { icon: Laptop, chip: 'bg-muted', ink: 'text-muted-foreground' },
}

function StepList({ steps, current, at, onPick }: { steps: Step[]; current: StepKey | null; at: Partial<Record<StepKey, number>>; onPick: (k: StepKey) => void }) {
  // A step that turns done while the page is open pops its dot once; one done on load stays still.
  const seen = useRef<Partial<Record<StepKey, Step['state']>>>({})
  const ticked = useRef(new Set<StepKey>())
  for (const s of steps) {
    const before = seen.current[s.key]
    if (before && before !== 'done' && s.state === 'done') ticked.current.add(s.key)
    if (s.state !== 'done') ticked.current.delete(s.key)
    seen.current[s.key] = s.state
  }
  return (
    <ol aria-label="Langkah siapkan" className="flex flex-col gap-1">
      {steps.map((s) => {
        // Only the extension and MagangHub are 'Di laptop'; a Telegram row without a channel is simply not there yet.
        const l = s.health === 'action' ? { icon: AlertCircle, chip: 'bg-warning/15', ink: 'text-warning-ink' }
          : s.state === 'na' && s.key === 'telegram' ? LOOK.skipped : LOOK[s.state]
        const proof = s.state === 'done' && at[s.key] ? `${hm(at[s.key]!)} · ${s.detail}` : s.detail
        return (
          <li key={s.key}>
            <button type="button" onClick={() => onPick(s.key)} aria-current={current === s.key ? 'step' : undefined}
              {...(ticked.current.has(s.key) && { 'data-tick': '' })}
              className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors duration-state hover:bg-muted',
                current === s.key && 'bg-primary/5 ring-1 ring-inset ring-primary/30')}>
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-md transition-colors duration-state', l.chip, ticked.current.has(s.key) && 'animate-in zoom-in-50 duration-enter ease-spring')}><l.icon className={cn('size-4', l.ink)} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span data-label className="text-sm font-semibold">{s.label}</span>
                  <span className="text-xs text-muted-foreground">{s.kind}</span>
                </span>
                <span className={cn('block text-label', s.state === 'open' ? l.ink : 'text-muted-foreground')}>{proof}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

const H2 = ({ children }: { children: string }) => <h2 className="mb-2 text-base font-semibold">{children}</h2>

function TelegramStep({ invite, onJoined }: { invite: string | null; onJoined: () => void }) {
  const [opened, setOpened] = useState(false)
  const [ask, setAsk] = useState(false)
  useEffect(() => {
    if (!opened) return
    const back = () => { if (document.visibilityState !== 'hidden') setAsk(true) }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [opened])
  return (
    <div className="flex flex-col gap-3">
      <H2>Channel Telegram</H2>
      <p className="text-sm">Tabel absen jam 07.45 dan 17.00, dan pengingat kalau ada yang belum.</p>
      {invite ? (
        <div className="flex flex-wrap gap-2">
          <a href={invite} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)} className={buttonVariants()}>Buka di Telegram</a>
          <Button type="button" variant="outline" onClick={() => void navigator.clipboard?.writeText(invite)}>Salin link</Button>
        </div>
      ) : <p className="text-label text-muted-foreground">Belum ada channel Telegram.</p>}
      {ask && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
          <span className="flex-1">Sudah gabung?</span>
          <Button type="button" size="sm" variant="outline" onClick={onJoined}>Ya, sudah</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setAsk(false)}>Nanti</Button>
        </div>
      )}
    </div>
  )
}

export default function Siapkan() {
  const { setup, stored, update, remind, extVersion, refreshMh, laptop } = useSetup()
  // Back from Chrome's reload after the install: open the extension step again.
  const [picked, setPicked] = useState<StepKey | null>(() => (sessionStorage.getItem(RESUME) === 'ext' ? 'ext' : null))
  const shown = picked ?? setup.next ?? 'shelia'
  // While the token is asked right after the install, the extension step stays in view ("Terdeteksi"), and the
  // MagangHub step follows 400 ms after the request settles, so no second request can start from its button.
  const [resuming, setResuming] = useState(false)
  const lastNext = useRef(setup.next)
  useEffect(() => { if (lastNext.current !== setup.next) { lastNext.current = setup.next; if (!resuming && sessionStorage.getItem(RESUME) !== 'ext') setPicked(null) } }, [setup.next]) // eslint-disable-line react-hooks/exhaustive-deps
  const onResume = (busy: boolean) => {
    setResuming(busy)
    if (!busy) setTimeout(() => setPicked(null), 400)
  }
  function pick(k: StepKey) {
    const swap = () => setPicked(k)
    if (k !== shown && canTransition()) document.startViewTransition(() => flushSync(swap)).updateCallbackDone.then(() => focusPanel(k))
    else { flushSync(swap); focusPanel(k) }
  }
  const skip = (k: 'shelia' | 'telegram' | 'generate' | 'logbook') => update({ skips: { ...stored.skips, [k]: true } })
  const required = setup.steps.filter((s) => s.kind === 'Wajib')
  const settled = required.filter((s) => s.state !== 'open').length

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-xl font-semibold tracking-[-0.02em]">Siapkan Phoenix</h1>
        <span className="flex-1" />
        <span className="text-label font-semibold text-muted-foreground">{settled} dari 3 wajib</span>
        <span className="flex gap-1" aria-hidden>
          {required.map((s) => <span key={s.key} className={cn('h-1.5 w-8 rounded-full transition-colors duration-travel', s.state !== 'open' ? 'bg-success' : 'bg-border')} />)}
        </span>
      </div>
      {setup.requiredLeft === 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-success/10 px-4 py-3 animate-in slide-in-from-bottom-2 duration-enter">
          <CheckCircle2 className="size-5 text-success-ink" aria-hidden />
          <p className="flex-1 text-sm font-semibold">Yang wajib sudah lengkap</p>
          <Link to="/" className={buttonVariants({ variant: 'outline' })}>Buka Hari ini</Link>
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(260px,340px)_1fr]">
        <div className="rounded-lg border bg-card p-2"><StepList steps={setup.steps} current={shown} at={stored.at ?? {}} onPick={pick} /></div>
        <PanelHost show={shown} panels={{
          shelia: <>{setup.steps[0].state === 'done' ? <><H2>Masuk ke Shelia</H2><p className="text-sm">Sudah masuk sebagai {setup.steps[0].detail}.</p></> : <LoginPage />}</>,
          ext: <ExtStep laptop={laptop} version={extVersion} onToken={refreshMh} onBusy={onResume} />,
          mh: (
            <div className="flex flex-col gap-3">
              <H2>MagangHub</H2>
              {!laptop ? <p className="text-sm">Hubungkan dari Chrome di laptop.</p>
                : setup.steps[2].state === 'done' ? <p className="text-sm">MagangHub terhubung. {setup.steps[2].detail}.</p>
                : resuming ? <p className="text-sm">Menghubungkan MagangHub…</p>
                : <MhConnectPanel installed={!!extVersion} expired={setup.steps[2].health === 'action'} onRefresh={refreshMh} />}
            </div>
          ),
          telegram: <TelegramStep invite={remind.me?.invite ?? null} onJoined={() => update({ telegram: 'yes' })} />,
          generate: (
            <div className="flex flex-col gap-3">
              <H2>Generate dari commit</H2>
              <p className="text-sm">Phoenix menulis draf log dari commit hari ini. Yang dikirim ke DeepSeek hanya pesan commit dan nama file, bukan kode.</p>
              <GenerateSettings showCheck onSaved={() => update({})} />
              {setup.steps[4].state === 'open' && <Button type="button" variant="ghost" className="self-start" onClick={() => skip('generate')}>Lewati</Button>}
            </div>
          ),
          logbook: (
            <div className="flex flex-col gap-3">
              <H2>Logbook</H2>
              <p className="text-sm">Hanya kalau mentor memakai Logbook kantor.</p>
              {setup.steps[5].state === 'done'
                ? <p className="text-sm">Logbook terhubung.</p>
                : <LogbookConnect onDone={() => update({})} onSkip={() => skip('logbook')}
                    connect={async (e, p) => { const r = await lbLogin(e, p); if ('error' in r) return r.error; setLbAuth(r); return '' }} />}
            </div>
          ),
        }} />
      </div>
    </div>
  )
}
