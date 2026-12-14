import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorText, type ApiError } from '@/lib/shelia'
import { useSession } from './SessionProvider'

const LAST_NIK = 'shelia.lastNik'
const lastNik = () => { try { return localStorage.getItem(LAST_NIK) ?? '' } catch { return '' } }

/** The Shelia login. `full`: the first-run page (/masuk) with its heading, trust line and a skip for MagangHub-only users. */
export default function LoginPage({ full = false, onSkip }: { full?: boolean; onSkip?: () => void }) {
  const { login, expiredMessage } = useSession()
  const [nik, setNik] = useState(lastNik) // kept after a session expires (WCAG 3.3.7)
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<{ nik?: string; pw?: string; form?: string }>({})
  const [wait, setWait] = useState(0) // seconds left after "too many tries"
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const u = nik.trim()
    if (!u || !pw) return setErr({ nik: u ? undefined : 'Isi NIK.', pw: pw ? undefined : 'Isi password.' })
    setErr({})
    setBusy(true)
    try {
      await login(u, pw)
      try { localStorage.setItem(LAST_NIK, u) } catch { /* storage blocked */ }
    } catch (x) {
      const a = x as ApiError
      if (a.status === 429 && a.retryAfter) setWait(Number(a.retryAfter) || 30)
      else if (a.status === 401) setErr({ pw: 'NIK atau password salah.' })
      else setErr({ form: errorText(a) })
    } finally {
      setBusy(false)
    }
  }

  const note = err.form || expiredMessage
  const fieldErr = (id: string, m?: string) => m && <p id={id} className="text-label text-destructive-ink">{m}</p>
  return (
    <div className={full ? '' : 'max-w-sm'}>
      {full ? (
        <div className="mb-6 flex flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Selamat datang di Phoenix</h1>
          <p className="text-sm text-muted-foreground">Langkah 1 dari 3 yang wajib</p>
        </div>
      ) : <h2 className="mb-3 text-base font-semibold">Masuk ke Shelia</h2>}
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {note && (
          <div role="alert" className={`whitespace-pre-line rounded-md px-3 py-2 text-sm ${err.form ? 'bg-destructive/10 text-destructive-ink' : 'bg-primary/10 text-primary-ink'}`}>
            {note}
          </div>
        )}
        <div className="flex flex-col gap-1">
          <Label htmlFor="nik">NIK</Label>
          <Input id="nik" inputMode="numeric" autoComplete="username" value={nik} onChange={(e) => setNik(e.target.value)}
            aria-invalid={err.nik ? true : undefined} aria-describedby={err.nik ? 'nik-err' : undefined} />
          {fieldErr('nik-err', err.nik)}
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" className="pr-10" value={pw}
              onChange={(e) => setPw(e.target.value)} aria-invalid={err.pw ? true : undefined} aria-describedby={err.pw ? 'pw-err' : undefined} />
            <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0"
              aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'} onClick={() => setShow((s) => !s)}>
              {show ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          {fieldErr('pw-err', err.pw)}
        </div>
        <Button type="submit" disabled={busy || wait > 0} className={full ? 'h-11' : ''}>
          {wait > 0 ? `Coba lagi dalam ${wait} dtk` : busy ? 'Memproses…' : full ? 'Masuk dan lanjutkan' : 'Masuk'}
        </Button>
        {full && <p className="text-label text-muted-foreground">Password hanya dipakai untuk masuk. Phoenix menyimpan sesi Shelia di browser ini, bukan password Anda.</p>}
        {full && onSkip && (
          <Button type="button" variant="link" className="self-start px-0" onClick={onSkip}>
            Lewati, saya hanya pakai MagangHub
          </Button>
        )}
      </form>
    </div>
  )
}
