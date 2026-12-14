// One cheap read per credential, run when Generate settings are saved: does the token read the repo, does the key work.
import { parseRepo, repoLinks, type Settings } from './gitCommits'

export type Check = 'ok' | 'rejected' | 'network'
const TIMEOUT = 20_000

async function probe(url: string, headers: Record<string, string>): Promise<Check> {
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout?.(TIMEOUT) })
    // A rate limit says nothing about the token: never red.
    const limited = r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0')
    return r.ok ? 'ok' : r.status >= 500 || limited ? 'network' : 'rejected'
  } catch { return 'network' }
}

export function checkRepo(url: string, token: string): Promise<Check> {
  const r = parseRepo(url)
  if (!r) return Promise.resolve('rejected')
  return r.kind === 'github'
    ? probe(`${r.api}/repos/${r.path}`, { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) })
    : probe(`${r.api}/projects/${encodeURIComponent(r.path)}`, token ? { 'PRIVATE-TOKEN': token } : {})
}

export const checkDeepseek = (key: string): Promise<Check> => probe('https://api.deepseek.com/user/balance', { Authorization: `Bearer ${key}` })

/** The first failure wins, so the reason names one thing to fix. */
export async function checkGenerate(s: Settings): Promise<{ check: Check; reason?: string }> {
  let network = false
  for (const l of repoLinks(s)) {
    const c = await checkRepo(l.url, l.token ?? '')
    if (c === 'rejected') return { check: 'rejected', reason: `Token tidak bisa membaca ${parseRepo(l.url)?.path ?? l.url}` }
    if (c === 'network') network = true
  }
  const k = await checkDeepseek(s.deepseekKey)
  if (k === 'rejected') return { check: 'rejected', reason: 'Key DeepSeek ditolak' }
  return { check: network || k === 'network' ? 'network' : 'ok' }
}
