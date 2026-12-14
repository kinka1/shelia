// Siapkan Phoenix and Koneksi in one pure function: six steps from live state plus the few answers Phoenix stores
// (skips, the Telegram answer, the last Generate check). Rail count, avatar dot, the Hari ini card and both pages read it.
export type StepKey = 'shelia' | 'ext' | 'mh' | 'telegram' | 'generate' | 'logbook'
export type StepState = 'done' | 'open' | 'skipped' | 'na'
export type Health = 'ok' | 'soon' | 'action' | 'unset' | 'unknown'
export type Step = { key: StepKey; label: string; kind: 'Wajib' | 'Disarankan' | 'Opsional'; state: StepState; detail: string; health: Health }
export type SetupInput = {
  now: number; laptop: boolean; wasDone: boolean
  shelia: { token: boolean; name?: string }
  ext: { version: string | null | undefined; lost: boolean }
  mh: { status: 'ok' | 'none' | 'expired'; expiry: Date | null }
  telegram: { invite: string | null; joined: boolean }
  generate: { saved: boolean; check: 'ok' | 'rejected' | 'network' | null; reason?: string }
  logbook: { connected: boolean; pinError: boolean }
  skips: Partial<Record<'shelia' | 'telegram' | 'generate' | 'logbook', true>>
}
export type Setup = { steps: Step[]; requiredLeft: number; optionalLeft: number; next: StepKey | null; healthy: number; applicable: number; needsAction: boolean }

const hm = (ms: number) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(/[:.]/, '.')
const S = (key: StepKey, label: string, kind: Step['kind'], state: StepState, detail: string, health: Health): Step => ({ key, label, kind, state, detail, health })

export function setupModel(i: SetupInput): Setup {
  const lostLater: Health = i.wasDone ? 'action' : 'unset' // before the first run it is just not set yet
  const shelia = i.shelia.token ? S('shelia', 'Masuk ke Shelia', 'Wajib', 'done', i.shelia.name || 'Terhubung', 'ok')
    : i.skips.shelia ? S('shelia', 'Masuk ke Shelia', 'Wajib', 'skipped', 'Dilewati', 'unset')
    : S('shelia', 'Masuk ke Shelia', 'Wajib', 'open', i.wasDone ? 'Sesi berakhir' : 'Belum masuk', lostLater)
  const ext = !i.laptop ? S('ext', 'Ekstensi Chrome', 'Wajib', 'na', 'Di laptop', 'unset')
    : i.ext.version ? S('ext', 'Ekstensi Chrome', 'Wajib', 'done', `Versi ${i.ext.version}`, 'ok')
    : i.ext.lost ? S('ext', 'Ekstensi Chrome', 'Wajib', 'open', 'Ekstensi tidak menjawab', 'action')
    : S('ext', 'Ekstensi Chrome', 'Wajib', 'open', i.ext.version === undefined ? 'Memeriksa…' : 'Belum terpasang', lostLater)
  const mh = !i.laptop ? S('mh', 'MagangHub', 'Wajib', 'na', 'Di laptop', 'unset')
    : i.mh.status === 'ok' ? S('mh', 'MagangHub', 'Wajib', 'done', i.mh.expiry ? `Berlaku sampai ${hm(i.mh.expiry.getTime())}` : 'Terhubung',
      i.mh.expiry && i.mh.expiry.getTime() - i.now < 60 * 60_000 ? 'soon' : 'ok')
    : i.mh.status === 'expired' ? S('mh', 'MagangHub', 'Wajib', 'open', 'Token kedaluwarsa', 'action')
    : S('mh', 'MagangHub', 'Wajib', 'open', 'Belum terhubung', lostLater)
  const telegram = !i.telegram.invite ? S('telegram', 'Channel Telegram', 'Disarankan', 'na', 'Belum ada channel', 'unset')
    : i.telegram.joined ? S('telegram', 'Channel Telegram', 'Disarankan', 'done', 'Sudah gabung', 'ok')
    : i.skips.telegram ? S('telegram', 'Channel Telegram', 'Disarankan', 'skipped', 'Dilewati', 'unset')
    : S('telegram', 'Channel Telegram', 'Disarankan', 'open', 'Belum gabung', 'unset')
  const g = i.generate
  const generate = !g.saved ? S('generate', 'Generate dari commit', 'Disarankan', i.skips.generate ? 'skipped' : 'open', i.skips.generate ? 'Dilewati' : 'Belum diatur', 'unset')
    : g.check === 'rejected' ? S('generate', 'Generate dari commit', 'Disarankan', 'open', g.reason || 'Pengaturan ditolak', 'action')
    : g.check === 'ok' ? S('generate', 'Generate dari commit', 'Disarankan', 'done', 'Siap dipakai', 'ok')
    : S('generate', 'Generate dari commit', 'Disarankan', 'done', g.check === 'network' ? 'Belum bisa dicek' : 'Belum dicek', 'unknown')
  const logbook = i.logbook.connected ? S('logbook', 'Logbook', 'Opsional', i.logbook.pinError ? 'open' : 'done', i.logbook.pinError ? 'PIN Logbook ditolak' : 'Terhubung', i.logbook.pinError ? 'action' : 'ok')
    : i.skips.logbook ? S('logbook', 'Logbook', 'Opsional', 'skipped', 'Tidak dipakai', 'unset')
    : S('logbook', 'Logbook', 'Opsional', 'open', 'Belum terhubung', 'unset')
  const steps = [shelia, ext, mh, telegram, generate, logbook]
  const apply = steps.filter((s) => s.state !== 'na' && s.state !== 'skipped')
  return {
    steps,
    requiredLeft: steps.filter((s) => s.kind === 'Wajib' && s.state === 'open').length,
    optionalLeft: steps.filter((s) => s.kind !== 'Wajib' && s.state === 'open').length,
    next: steps.find((s) => s.state === 'open')?.key ?? null,
    healthy: apply.filter((s) => s.health === 'ok').length,
    applicable: apply.length,
    needsAction: steps.some((s) => s.health === 'action'),
  }
}

export type Stored = {
  done?: true; skips?: SetupInput['skips']; telegram?: 'yes'
  genCheck?: { check: 'ok' | 'rejected' | 'network'; reason?: string }
  at?: Partial<Record<StepKey, number>> // when a step was first seen done, for the proof line
}
const KEY = 'setup.state'
/** Users who set Phoenix up before this step existed have no setup.state: any saved connection means they are past
 *  the first run, so they never see /masuk or the setup card after the deploy. Runs once (the key then exists). */
export function migrateSetup(): void {
  try {
    if (localStorage.getItem(KEY) !== null) return
    if (['absen.token', 'maganghub.token', 'logbook.auth', 'generate.settings', 'shelia.lastNik'].some((k) => localStorage.getItem(k))) writeSetup({ done: true })
  } catch { /* storage blocked */ }
}
/** Keluar dan hapus semua: forget setup too, and tell the provider. */
export function clearSetup(): void {
  try { localStorage.removeItem(KEY) } catch { /* storage blocked */ }
  window.dispatchEvent(new Event('phoenix:setup'))
}
export const readSetup = (): Stored => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} } }
/** Also tells the SetupProvider, so a write from anywhere (the Generate dialog) updates the rail and Koneksi. */
export const writeSetup = (p: Partial<Stored>): void => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readSetup(), ...p })) } catch { /* storage blocked */ }
  window.dispatchEvent(new Event('phoenix:setup'))
}
