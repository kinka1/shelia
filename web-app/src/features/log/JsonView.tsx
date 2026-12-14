import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { HIDDEN } from '@/lib/redact'
import { maskForCopy } from '@/lib/report'

const PAD = (n: number) => '  '.repeat(n)

function node(v: unknown, d: number): ReactNode {
  if (v === HIDDEN) return <span className="rounded bg-code-chip px-1.5 text-code-muted" title="Nilai asli dihapus sebelum log disimpan">🔒 disembunyikan</span>
  if (typeof v === 'string') return <span className="text-code-string">{JSON.stringify(v)}</span>
  if (typeof v === 'number') return <span className="text-code-number">{v}</span>
  if (v === null || typeof v === 'boolean') return <span className="text-code-number">{String(v)}</span>
  const arr = Array.isArray(v)
  const items = arr ? v.map((x) => [null, x] as const) : Object.entries(v as object)
  if (!items.length) return arr ? '[]' : '{}'
  return (
    <>
      {arr ? '[' : '{'}
      {items.map(([k, x], i) => (
        <span key={i}>
          {'\n'}{PAD(d + 1)}
          {k !== null && <><span className="text-code-key">{JSON.stringify(k)}</span>{': '}</>}
          {node(x, d + 1)}{i < items.length - 1 && ','}
        </span>
      ))}
      {'\n'}{PAD(d)}{arr ? ']' : '}'}
    </>
  )
}

/** The stored (secret-redacted) body; "Salin" copies it with personal data masked too. */
export function JsonView({ value, label }: { value: unknown; label: string }) {
  const copy = () => {
    const m = maskForCopy(value)
    const text = typeof m === 'string' ? m : JSON.stringify(m, null, 2)
    navigator.clipboard.writeText(text).then(() => toast.success('Tersalin, data pribadi disamarkan'), () => toast.error('Gagal menyalin'))
  }
  return (
    <div className="relative">
      <button type="button" onClick={copy} aria-label={`Salin ${label}`}
        className="absolute right-2 top-2 rounded-md bg-code-chip px-3 py-1 text-xs font-medium text-white hover:bg-code-chip/80 focus-visible:outline-inverse-link">
        Salin
      </button>
      <pre tabIndex={0} aria-label={label} className="m-0 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-code px-4 py-3 pr-20 font-mono text-xs leading-[1.6] text-code-foreground focus-visible:outline-inverse-link">
        {value === null || value === '' || value === undefined ? <span className="text-code-muted">Kosong</span> : typeof value === 'string' ? value : node(value, 0)}
      </pre>
    </div>
  )
}
