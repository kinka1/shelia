import { describe, expect, it } from 'vitest'
import { HIDDEN, hiddenKeys, redactHeaders, redactJson, redactText } from './redact'
import { maskForCopy, reportText } from './report'
import type { LogEntry } from './apiLog'

describe('wider redaction', () => {
  it('hides the new secret words as whole keys only', () => {
    expect(redactJson({ auth: 'x', bearer: 'y', credentials: 'z', private_key: 'k', passwd: 'p', session: 's', sessions: [1], author: 'Ayu', oauth_state: 'o' }))
      .toEqual({ auth: HIDDEN, bearer: HIDDEN, credentials: HIDDEN, private_key: HIDDEN, passwd: HIDDEN, session: HIDDEN, sessions: [1], author: 'Ayu', oauth_state: 'o' })
  })
  it('hides header names by the same rule', () => {
    expect(redactHeaders({ 'X-Api-Key': 'k', 'PRIVATE-TOKEN': 't', Accept: 'json' })).toEqual({ 'X-Api-Key': HIDDEN, 'PRIVATE-TOKEN': HIDDEN, Accept: 'json' })
  })
  it('hides bearer tokens and JWTs inside text bodies', () => {
    expect(redactText('auth Bearer abc.def and eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig end')).toBe(`auth Bearer ${HIDDEN} and ${HIDDEN} end`)
  })
  it('lists the hidden keys', () => {
    expect(hiddenKeys({ pin: HIDDEN, data: { token: HIDDEN, ok: 1 } })).toEqual(['pin', 'token'])
  })
})

describe('masked copies', () => {
  it('masks personal data by key and by value', () => {
    expect(maskForCopy({ email: 'ayu.pratiwi@contoh.id', username: '2024110012', nik: '3578012345678901', full_name: 'Ayu Pratiwi Sari',
      latitude: -7.308430344545027, lng: 112.785199930883, note: 'NIK 3578012345678901, mail ayu@x.id' }))
      .toEqual({ email: 'a•••@contoh.id', username: '••••0012', nik: '••••8901', full_name: 'A. P. S.', latitude: -7.31, lng: 112.79,
        note: 'NIK ••••8901, mail a•••@x.id' })
  })
  it('the report is plain text with the cause and masked bodies', () => {
    const e: LogEntry = { id: 1, action: 'Masuk ke akun', source: 'shelia', method: 'POST', path: '/api/auth/login', title: 'Login', status: 401, ms: 312,
      at: Date.parse('2026-12-14T01:02:03Z'), reqHeaders: {}, reqBody: { username: '2024110012', password: HIDDEN }, resHeaders: {}, resBody: { message: 'Unauthorized' } }
    const t = reportText(e)
    for (const s of ['Masuk ke akun', 'Login', '08.02.03', 'POST /api/auth/login', '401', '312 ms', 'NIK atau password salah', '••••0012']) expect(t).toContain(s)
    expect(t).not.toContain('2024110012')
  })

  it('masks the real body shapes: the Logbook row name and FormData coordinates', () => {
    expect(maskForCopy({ namaPeserta: 'Budi Santoso', userId: 'MH1', email: 'budi@x.com' })).toMatchObject({ namaPeserta: 'B. S.', email: 'b•••@x.com' })
    expect(maskForCopy({ lat: '-7.308430344545027', lng: '112.785199930883' })).toEqual({ lat: '-7.31', lng: '112.79' })
  })
  it('masks the cause and the title lines of the report too', () => {
    const e: LogEntry = { id: 2, action: 'Kirim logbook', source: 'logbook', method: 'POST', path: '/api/users/3201234567890123', title: '/api/users/3201234567890123', status: 200, ms: 5,
      at: 0, reqHeaders: {}, reqBody: null, resHeaders: {}, resBody: { status: 'error', message: 'Email budi@x.com tidak terdaftar' } }
    const t = reportText(e)
    expect(t).not.toContain('budi@x.com')
    expect(t).not.toContain('3201234567890123')
  })
})
