import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { causeOf, isBad, type LogEntry } from '@/lib/apiLog'
import { hiddenKeys } from '@/lib/redact'
import { reportText } from '@/lib/report'
import { JsonView } from './JsonView'
import { Pill, clock, shortPath } from './LogList'

const TAB = 'rounded-none px-0 py-2 text-sm font-normal text-muted-foreground shadow-none data-[state=active]:bg-transparent data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-[inset_0_-2px_0_hsl(var(--primary))]'
const SRC = { shelia: 'Shelia', maganghub: 'MagangHub', logbook: 'Logbook' } as const
const gap = (ms: number) => (ms < 1000 ? `${ms} ms` : ms < 60_000 ? `${Math.round(ms / 1000)} detik` : `${Math.round(ms / 60_000)} menit`)
const shortScript = (p: string) => p.replace(/(AKfy[\w-]{4})[\w-]{12,}([\w-]{4})/, '$1…$2')

/** One call: the cause, where and how long, the calls before it, and the bodies. */
export function LogDetail({ entry, before, now }: { entry: LogEntry; before: LogEntry[]; now: number }) {
  const cause = causeOf(entry, now)
  const lock = (v: unknown) => hiddenKeys(v).length
  const hidden = [...hiddenKeys(entry.reqBody), ...hiddenKeys(entry.resBody), ...hiddenKeys(entry.reqHeaders), ...hiddenKeys(entry.resHeaders)]
  const keys = [...new Set(hidden)]
  const copyReport = () => navigator.clipboard.writeText(reportText(entry))
    .then(() => toast.success('Laporan tersalin. PIN, token, email dan lokasi sudah disamarkan.'), () => toast.error('Gagal menyalin'))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{entry.title}</h2>
          <p className="text-label text-muted-foreground">{entry.action} · {SRC[entry.source]} · {clock(entry.at)}</p>
        </div>
        <Pill e={entry} now={now} />
        <Button size="sm" variant="outline" onClick={copyReport}>Salin laporan</Button>
      </div>
      {cause && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive-ink">{cause}</p>}
      <p className="break-all font-mono text-xs text-muted-foreground">{entry.method} {entry.source === 'logbook' ? `${shortPath(entry)} · ${shortScript(entry.path)}` : entry.path} · {entry.status === 'pending' ? 'menunggu' : entry.status ?? 'tanpa jawaban'} · {entry.ms} ms</p>
      {before.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold text-muted-foreground">Sebelum panggilan ini</h3>
          <ol className="flex flex-col gap-0.5 text-label">
            {before.map((b) => (
              <li key={b.id} className={isBad(b) ? 'text-destructive-ink' : ''}>{clock(b.at)} · {b.title} · {gap(entry.at - b.at)} sebelumnya</li>
            ))}
          </ol>
        </div>
      )}
      {keys.length > 0 && <p className="text-label text-muted-foreground">{keys.length} nilai disembunyikan: {keys.join(', ')}. Phoenix menghapus nilai asli sebelum log disimpan.</p>}
      <Tabs defaultValue={isBad(entry) ? 'res' : 'req'} key={entry.id}>
        <TabsList className="mb-3 flex h-auto w-full justify-start gap-5 rounded-none border-b bg-transparent p-0">
          <TabsTrigger value="res" className={TAB}>Respons{lock(entry.resBody) ? ` 🔒${lock(entry.resBody)}` : ''}</TabsTrigger>
          <TabsTrigger value="req" className={TAB}>Permintaan{lock(entry.reqBody) ? ` 🔒${lock(entry.reqBody)}` : ''}</TabsTrigger>
          <TabsTrigger value="hdr" className={TAB}>Header</TabsTrigger>
        </TabsList>
        <TabsContent value="res" className="mt-0"><JsonView value={entry.resBody} label="respons" /></TabsContent>
        <TabsContent value="req" className="mt-0"><JsonView value={entry.reqBody} label="permintaan" /></TabsContent>
        <TabsContent value="hdr" className="mt-0 flex flex-col gap-2">
          <p className="text-xs font-semibold text-muted-foreground">Header permintaan</p>
          <JsonView value={entry.reqHeaders} label="header permintaan" />
          <p className="text-xs font-semibold text-muted-foreground">Header respons</p>
          <JsonView value={entry.resHeaders} label="header respons" />
        </TabsContent>
      </Tabs>
      <p className="text-xs text-muted-foreground">Log hanya ada di tab ini dan hilang saat tab ditutup.</p>
    </div>
  )
}
