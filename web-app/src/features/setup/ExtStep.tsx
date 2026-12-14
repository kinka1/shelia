import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { EXT_ZIP, extToken } from '@/lib/extension'
import { setMhToken } from '@/lib/maganghub'

export const RESUME = 'setup.resume'
const CARD = 'flex flex-col gap-1 rounded-md border p-3'

/** The extension install. Chrome reloads the tab after an install; RESUME brings the user back here, and the
 *  MagangHub token is asked once quietly, then once with MagangHub's login if that fails. */
export function ExtStep({ laptop, version, onToken, onBusy }: { laptop: boolean; version: string | null | undefined; onToken: () => void; onBusy?: (busy: boolean) => void }) {
  const [hint, setHint] = useState(false)
  const [found, setFound] = useState(false)
  const asked = useRef(false)
  useEffect(() => { if (version) return; const t = setTimeout(() => setHint(true), 90_000); return () => clearTimeout(t) }, [version])
  useEffect(() => {
    if (!version || asked.current || sessionStorage.getItem(RESUME) !== 'ext') return
    asked.current = true
    setFound(true)
    onBusy?.(true)
    void (async () => {
      let r = await extToken(false)
      if (!('ok' in r && r.ok && r.token)) r = await extToken(true)
      sessionStorage.removeItem(RESUME)
      if ('ok' in r && r.ok && r.token) { setMhToken(r.token); onToken() }
      onBusy?.(false)
    })()
  }, [version]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!laptop) return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">Ekstensi Chrome</h2>
      <p className="text-sm">Pasang dari Chrome di laptop.</p>
      <p className="text-label text-muted-foreground">Ekstensi Chrome tidak jalan di ponsel atau di browser lain. Buka Phoenix di laptop untuk langkah ini dan MagangHub.</p>
      <Button type="button" variant="outline" className="self-start" onClick={() => void navigator.clipboard?.writeText(location.origin).then(() => toast('Link disalin'))}>Salin link</Button>
    </div>
  )
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">Ekstensi Chrome</h2>
      <p className="text-sm">Ekstensi mengirim log dari halaman MagangHub di browser Anda dan menyalakan pengingat.</p>
      <div className="grid gap-2 md:grid-cols-3">
        <div className={CARD}>
          <span className="text-sm font-semibold">Unduh dan ekstrak</span>
          <a href={EXT_ZIP} download onClick={() => sessionStorage.setItem(RESUME, 'ext')} className="text-label font-medium text-primary-ink underline underline-offset-2">Unduh ekstensi (zip)</a>
        </div>
        <div className={CARD}>
          <span className="text-sm font-semibold">Buka halaman ekstensi</span>
          <span className="text-label"><code className="rounded bg-muted px-1">chrome://extensions</code>{' '}
            <Button type="button" variant="outline" size="sm" className="h-6 px-2 text-xs"
              onClick={() => void navigator.clipboard?.writeText('chrome://extensions').then(() => toast('Disalin. Tempel di address bar.'))}>Salin alamat</Button></span>
        </div>
        <div className={CARD}>
          <span className="text-sm font-semibold">Developer mode lalu Load unpacked</span>
          <span className="text-label text-muted-foreground">Pilih folder hasil ekstrak.</span>
        </div>
      </div>
      <ul className="list-disc pl-5 text-label text-muted-foreground">
        <li>Simpan foldernya, jangan dihapus.</li>
        <li>Developer mode harus tetap menyala.</li>
      </ul>
      {version || found ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-success-ink animate-in zoom-in-95 duration-enter ease-spring">
          <span className="size-2 rounded-full bg-success" aria-hidden />Terdeteksi
        </p>
      ) : (
        <p className="flex items-center gap-3 text-sm">
          <span className="relative grid size-4 place-items-center" aria-hidden>
            <span className="absolute size-4 animate-ping rounded-full bg-primary/40" />
            <span className="absolute size-4 animate-ping rounded-full bg-primary/30 [animation-delay:1.2s]" />
            <span className="size-2 rounded-full bg-primary" />
          </span>
          Menunggu ekstensi terpasang
        </p>
      )}
      {hint && !version && <p className="text-label text-muted-foreground">Belum terdeteksi? Pastikan ekstensi menyala di chrome://extensions, lalu muat ulang halaman ini.</p>}
      <p className="sr-only" aria-live="polite">{version ? 'Ekstensi terpasang' : ''}</p>
    </div>
  )
}
