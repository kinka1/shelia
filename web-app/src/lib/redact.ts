export const HIDDEN = '[disembunyikan]'

const SECRET = /token|password|secret|api[_-]?key|^pin$/i
// Short words hide only the whole key, so data such as `sessions` or `author` stays visible for debugging.
const WHOLE = new Set(['auth', 'bearer', 'credential', 'credentials', 'private_key', 'passwd', 'api_key', 'apikey', 'secret', 'session'])
export const isSecret = (k: string): boolean => SECRET.test(k) || WHOLE.has(k.toLowerCase())

/** Bearer tokens and JWTs inside text bodies (non-JSON answers keep up to 2000 characters). */
export const redactText = (t: string): string =>
  t.replace(/Bearer\s+\S+/g, `Bearer ${HIDDEN}`).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, HIDDEN)

/** The keys whose value was hidden, for the "N nilai disembunyikan" line. */
export function hiddenKeys(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) v.forEach((x) => hiddenKeys(x, out))
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (x === HIDDEN) { if (!out.includes(k)) out.push(k) } else hiddenKeys(x, out) }
  return out
}

export function redactJson(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redactJson)
  if (v && typeof v === 'object') {
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, isSecret(k) ? HIDDEN : redactJson(x)]),
    )
  }
  return v
}

export function redactHeaders(h: HeadersInit | undefined): Record<string, string> {
  if (!h) return {}
  // Headers lowercases names; plain objects and pairs keep the caller's spelling.
  const out = Object.fromEntries(h instanceof Headers ? h.entries() : Array.isArray(h) ? h : Object.entries(h))
  for (const k of Object.keys(out)) {
    if (k.toLowerCase() === 'authorization') out[k] = `Bearer ${HIDDEN}`
    else if (isSecret(k)) out[k] = HIDDEN
  }
  return out
}

const fileLabel = (f: Blob & { name?: string }) => `[file ${f.name || 'blob'}, ${Math.ceil(f.size / 1024)} KB]`

export function describeBody(body: BodyInit | null | undefined): unknown {
  if (body == null) return null
  if (typeof body === 'string') {
    try { return redactJson(JSON.parse(body)) } catch { return redactText(body) }
  }
  if (body instanceof FormData) {
    const o: Record<string, string> = {}
    body.forEach((v, k) => { o[k] = isSecret(k) ? HIDDEN : typeof v === 'string' ? v : fileLabel(v) })
    return o
  }
  if (body instanceof Blob) return fileLabel(body)
  return String(body)
}

// "/api/x?token=a&page=2" -> "/api/x?token=[disembunyikan]&page=2"
export function redactPath(url: string): string {
  const i = url.indexOf('?')
  if (i < 0) return url
  const qs = url.slice(i + 1).split('&').map((kv) => {
    const j = kv.indexOf('=')
    if (j < 0) return kv
    let k = kv.slice(0, j)
    try { k = decodeURIComponent(k) } catch { /* keep raw */ }
    return isSecret(k) ? `${kv.slice(0, j)}=${HIDDEN}` : kv
  })
  return `${url.slice(0, i + 1)}${qs.join('&')}`
}
