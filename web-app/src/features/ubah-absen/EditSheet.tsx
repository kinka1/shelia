import { useState, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { AdminRow, CheckInStatus } from '@/lib/adminAttendance'
import { useMedia } from '@/lib/useMedia'
import { cn } from '@/lib/utils'
import { changes, clock, dayChoices, dayLabel, isLate, limitError, sendStatus, tagOf } from './model'
import { Tag } from './Tag'

const LONG = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function Choice({ label, options, value, onPick }: { label: string; options: [string, string][]; value: string | null; onPick: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex gap-0.5 rounded-lg bg-muted p-1">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onPick(v)}
          className="h-8 rounded-md px-3 text-label text-muted-foreground aria-checked:bg-card aria-checked:font-semibold aria-checked:text-foreground">{text}</button>
      ))}
    </div>
  )
}
const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid gap-1.5"><span className="text-label font-semibold">{label}</span>{children}</div>
)

/** Edit one check-in: what Shelia recorded, the new day and time, on time or late, and the exact changes. */
export function EditSheet({ row, now, onClose, onSave }: { row: AdminRow; now: Date; onClose: () => void; onSave: (at: string, status: CheckInStatus) => void }) {
  const phone = useMedia('(max-width: 767px)')
  const [day, setDay] = useState((row.checkIn ?? row.date).slice(0, 10))
  const [time, setTimeRaw] = useState(row.checkIn?.slice(11, 16) ?? '08:00')
  const setTime = (v: string) => setTimeRaw(v.slice(0, 5)) // a browser may add seconds
  const [late, setLate] = useState<boolean | null>(isLate(row.status))
  const at = `${day} ${time}`
  const limit = time ? limitError(at, row, now) : 'Isi jam masuk.'
  const diff = changes(row, at, late)
  const ok = !!diff.length && !limit && late !== null
  const tag = tagOf(row)

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={phone ? 'bottom' : 'right'} className={cn('flex flex-col gap-5 overflow-y-auto', phone ? 'max-h-[90dvh]' : 'w-full sm:max-w-md')}>
        <SheetHeader>
          <SheetTitle>Ubah absen · {row.name}</SheetTitle>
          <SheetDescription>{LONG.format(new Date(`${row.date}T00:00:00Z`))}</SheetDescription>
        </SheetHeader>
        <section aria-label="Tercatat di Shelia" className="grid gap-1 rounded-lg bg-muted/60 p-3 text-sm">
          <span className="text-label text-muted-foreground">Tercatat di Shelia</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            <span>Masuk <b>{clock(row.checkIn) || 'Belum masuk'}</b></span>
            <span>Pulang <b>{clock(row.checkOut) || 'Belum pulang'}</b></span>
            <Tag tone={tag.tone} label={tag.label} />
          </div>
        </section>
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (ok) onSave(at === row.checkIn ? `${at}:${row.checkInSec ?? '00'}` : at, sendStatus(row.status, late!)) }}>
          <Field label="Jam masuk">
            <Choice label="Hari" value={day} onPick={setDay} options={dayChoices(row.date).map((d) => [d, dayLabel(d)])} />
            <Input type="time" aria-label="Jam masuk" value={time} onChange={(e) => setTime(e.target.value)} className="w-32 tabular-nums" />
            <p role="status" className={cn('text-label', limit ? 'text-destructive-ink' : 'text-muted-foreground')}>
              {limit || (row.checkOut ? `Sebelum jam pulang ${clock(row.checkOut)}, dan sudah lewat.` : 'Sudah lewat, dan paling jauh sehari dari tanggal kerja.')}
            </p>
          </Field>
          <Field label="Ketepatan">
            <Choice label="Ketepatan" value={late === null ? null : late ? 'y' : 'n'} onPick={(v) => setLate(v === 'y')} options={[['n', 'Tepat waktu'], ['y', 'Terlambat']]} />
            {isLate(row.status) === null && <p className="text-label text-muted-foreground">Status sekarang: {row.status || 'kosong'}. Pilih ketepatan untuk disimpan.</p>}
          </Field>
          <Field label="Jam pulang">
            <p className="flex items-center gap-1.5 text-sm tabular-nums"><Lock className="size-3.5 text-muted-foreground" aria-hidden />{clock(row.checkOut) || 'Belum pulang'}</p>
            <p className="text-label text-muted-foreground">Jam pulang belum bisa diubah dari Phoenix.</p>
          </Field>
          <section aria-label="Perubahan" className="grid gap-1.5 border-t pt-4">
            <span className="text-label font-semibold">Perubahan ({diff.length})</span>
            {diff.length ? diff.map((c) => (
              <p key={c.field} className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{c.field}</span><span className="tabular-nums">{c.from} → {c.to}</span></p>
            )) : <p className="text-sm text-muted-foreground">Belum ada perubahan.</p>}
            <p className="text-label text-muted-foreground">Bisa dibatalkan 10 dtk setelah simpan.</p>
          </section>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Tutup</Button>
            <Button type="submit" disabled={!ok}>Simpan</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
