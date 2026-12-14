import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { repoLinks, tokenUrl, type RepoLink, type Settings } from '@/lib/gitCommits'
import { DEFAULT_MODEL, MODELS } from '@/lib/generateLog'
import { checkGenerate } from '@/lib/setupChecks'
import { writeSetup } from '@/features/setup/setupModel'

const SMALL = 'h-6 rounded-md px-2 text-xs font-semibold'
const KEY = 'generate.settings'
const MAX_REPOS = 10
type Form = { repos: RepoLink[]; deepseekKey: string; model: string }
const BLANK: Form = { repos: [{ url: '', token: '' }], deepseekKey: '', model: DEFAULT_MODEL }

// Kept in this browser only, like the other tokens. An older single-repo setting reads as repo 1.
export function getGenSettings(): Settings | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    const repos = s ? repoLinks(s) : []
    // An unknown or retired model (e.g. deepseek-chat) falls back to the recommended one.
    const model = MODELS.some((m) => m.id === s.model) ? s.model : DEFAULT_MODEL
    return repos.length && s.deepseekKey ? { repos, deepseekKey: s.deepseekKey, username: s.username, model } : null
  } catch { return null }
}
export const setGenSettings = (s: Settings): void => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage blocked */ } }
export const clearGenSettings = (): void => { try { localStorage.removeItem(KEY) } catch { /* storage blocked */ } }

const complete = (f: Form) => !!f.deepseekKey.trim() && f.repos.every((r) => r.url.trim() && r.token?.trim())
const toForm = (s: Settings | null): Form => (s ? { repos: s.repos!.map((r) => ({ url: r.url, token: r.token ?? '' })), deepseekKey: s.deepseekKey, model: s.model ?? DEFAULT_MODEL } : BLANK)

/** The Generate settings (repos, tokens, DeepSeek key, model). Simpan saves, then checks the token and the key once;
 *  the result is stored for Siapkan and Koneksi. No <form>: it can sit inside the log form. */
export function GenerateSettings({ onSaved, onCleared, showCheck = false }: { onSaved?: (s: Settings) => void; onCleared?: () => void; showCheck?: boolean }) {
  const [form, setForm] = useState<Form>(() => toForm(getGenSettings()))
  const [formErr, setFormErr] = useState('')
  const [tried, setTried] = useState(false) // mark empty fields only after a Simpan attempt
  const [show, setShow] = useState(false)
  const [check, setCheck] = useState('')

  async function save() {
    setTried(true)
    if (!complete(form)) return setFormErr('Lengkapi semua isian yang wajib.')
    setFormErr('')
    const s: Settings = { repos: form.repos.map((r) => ({ url: r.url.trim(), token: r.token!.trim() })), deepseekKey: form.deepseekKey.trim(), model: form.model }
    setGenSettings(s)
    onSaved?.(s)
    setCheck('Memeriksa token dan key…')
    const r = await checkGenerate(s)
    writeSetup({ genCheck: r })
    setCheck(r.check === 'ok' ? 'Bisa membaca repo dan key berfungsi.' : r.check === 'network' ? 'Tersimpan. Belum bisa dicek, coba lagi nanti.' : r.reason ?? 'Pengaturan ditolak.')
  }
  function clearAll() {
    const before = getGenSettings()
    clearGenSettings(); writeSetup({ genCheck: undefined }); setForm(BLANK); onCleared?.()
    if (before) toast('Pengaturan Generate dihapus', { duration: 10_000, action: { label: 'Batalkan', onClick: () => { setGenSettings(before); setForm(toForm(before)); writeSetup({}) } } })
  }

  const setRepo = (i: number, patch: Partial<RepoLink>) =>
    setForm({ ...form, repos: form.repos.map((r, j) => (j === i ? { ...r, ...patch } : r)) })
  const input = (id: string, label: string, val: string, onVal: (v: string) => void, opts: { secret?: boolean; placeholder?: string; srLabel?: string } = {}) => {
    const invalid = tried && !val.trim()
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>
          <span>{label}</span>{opts.srLabel && <span className="sr-only"> {opts.srLabel}</span>}
          <span aria-hidden className="text-destructive-ink">{' '}*</span>
        </Label>
        <Input id={id} type={opts.secret && !show ? 'password' : 'text'} autoComplete="off" spellCheck={false} placeholder={opts.placeholder}
          required aria-required aria-invalid={invalid || undefined} className={invalid ? 'border-destructive' : undefined}
          value={val} onChange={(e) => onVal(e.target.value)} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto px-1 -mx-1 pr-1">
            <p className="text-xs text-muted-foreground">
              Semua isian wajib (<span aria-hidden className="text-destructive-ink">*</span>). Token cukup dengan akses baca; tautan
              “Buat token” membuka halaman GitHub/GitLab yang sudah terisi.
            </p>
            {form.repos.map((r, i) => (
              <fieldset key={i} className="flex flex-col gap-2 rounded-md border p-3">
                <legend className="flex w-full items-center px-1 text-xs font-semibold text-muted-foreground">
                  Repo {i + 1}
                  {form.repos.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" className="ml-auto h-6 px-2 text-xs" aria-label={`Hapus repo ${i + 1}`}
                      onClick={() => setForm({ ...form, repos: form.repos.filter((_, j) => j !== i) })}>Hapus</Button>
                  )}
                </legend>
                {input(`gen-repo-${i}`, `Link repo ${i + 1}`, r.url, (v) => setRepo(i, { url: v }), { placeholder: 'https://github.com/nama/repo' })}
                {input(`gen-token-${i}`, 'Token akses (GitHub atau GitLab)', r.token ?? '', (v) => setRepo(i, { token: v }), { secret: true, srLabel: `repo ${i + 1}` })}
                {(() => {
                  const t = tokenUrl(r.url)
                  return t ? (
                    <p className="text-xs text-muted-foreground">
                      <a href={t.href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-ink underline underline-offset-2">
                        Buat token di {t.site}<span className="sr-only"> (tab baru)</span> ↗
                      </a>{' '}
                      Isiannya sudah terisi, hanya akses baca. Salin token yang dibuat ke sini.
                    </p>
                  ) : <p className="text-xs text-muted-foreground">Isi link repo dulu untuk membuat token.</p>
                })()}
              </fieldset>
            ))}
            {form.repos.length < MAX_REPOS && (
              <Button type="button" variant="outline" size="sm" className={`${SMALL} self-start`}
                onClick={() => setForm({ ...form, repos: [...form.repos, { url: '', token: '' }] })}>Tambah repo</Button>
            )}
            {input('gen-deepseekKey', 'API key DeepSeek', form.deepseekKey, (v) => setForm({ ...form, deepseekKey: v }), { secret: true })}
            <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noopener noreferrer" className="self-start text-xs font-medium text-primary-ink underline underline-offset-2">Buat key di DeepSeek<span className="sr-only"> (tab baru)</span> ↗</a>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gen-model"><span>Model DeepSeek</span><span aria-hidden className="text-destructive-ink">{' '}*</span></Label>
              <select id="gen-model" required aria-required value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}
                className="h-9 rounded-md border border-input bg-card hover:border-muted-foreground focus-visible:border-ring aria-[invalid=true]:border-destructive transition-colors duration-fade px-3 text-base md:text-sm">
                {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Tampilkan kunci
            </label>
        {formErr && <p role="alert" className="text-xs text-destructive-ink">{formErr}</p>}
      </div>
      {showCheck && check && <p aria-live="polite" className="text-label">{check}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={clearAll}>Hapus semua</Button>
        <Button type="button" onClick={() => void save()}>Simpan</Button>
      </div>
    </div>
  )
}
