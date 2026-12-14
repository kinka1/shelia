import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkDeepseek, checkGenerate, checkRepo } from './setupChecks'

const stub = (status: number | 'throw') => {
  const f = vi.fn(async () => { if (status === 'throw') throw new TypeError('net'); return new Response('{}', { status }) })
  vi.stubGlobal('fetch', f)
  return f
}
afterEach(() => vi.unstubAllGlobals())

describe('setup checks', () => {
  it('a GitLab repo: GET /projects/:path with PRIVATE-TOKEN', async () => {
    const f = stub(200)
    expect(await checkRepo('https://gitlab.com/grup/app', 'T')).toBe('ok')
    expect(f).toHaveBeenCalledWith('https://gitlab.com/api/v4/projects/grup%2Fapp', expect.objectContaining({ headers: { 'PRIVATE-TOKEN': 'T' } }))
  })
  it('a GitHub repo: GET /repos/:path with a Bearer token', async () => {
    const f = stub(200)
    expect(await checkRepo('https://github.com/o/r', 'G')).toBe('ok')
    expect(f).toHaveBeenCalledWith('https://api.github.com/repos/o/r', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer G' }) }))
  })
  it('401, 403 and 404 are rejected; a thrown fetch is network', async () => {
    for (const s of [401, 403, 404]) { stub(s); expect(await checkRepo('https://gitlab.com/g/a', 'T')).toBe('rejected') }
    stub('throw'); expect(await checkRepo('https://gitlab.com/g/a', 'T')).toBe('network')
  })
  it('a rate limit is not a rejected token: 429, or 403 with no requests left, is network', async () => {
    stub(429); expect(await checkRepo('https://github.com/o/r', 'G')).toBe('network')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } })))
    expect(await checkRepo('https://github.com/o/r', 'G')).toBe('network')
  })
  it('an empty token sends no auth header', async () => {
    const f = stub(200)
    await checkRepo('https://gitlab.com/g/a', '')
    expect(f).toHaveBeenCalledWith('https://gitlab.com/api/v4/projects/g%2Fa', expect.objectContaining({ headers: {} }))
  })

  it('the DeepSeek key: GET /user/balance with a Bearer key', async () => {
    const f = stub(200)
    expect(await checkDeepseek('K')).toBe('ok')
    expect(f).toHaveBeenCalledWith('https://api.deepseek.com/user/balance', expect.objectContaining({ headers: { Authorization: 'Bearer K' } }))
    stub(401); expect(await checkDeepseek('K')).toBe('rejected')
  })
  it('checkGenerate names the first rejected repo', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => new Response('{}', { status: String(u).includes('beta') ? 401 : 200 })))
    expect(await checkGenerate({ repos: [{ url: 'https://gitlab.com/g/alpha', token: 'a' }, { url: 'https://gitlab.com/g/beta', token: 'b' }], deepseekKey: 'K' } as any))
      .toEqual({ check: 'rejected', reason: 'Token tidak bisa membaca g/beta' })
    stub(401)
    expect(await checkGenerate({ repos: [], deepseekKey: 'K' } as any)).toEqual({ check: 'rejected', reason: 'Key DeepSeek ditolak' })
  })
})
