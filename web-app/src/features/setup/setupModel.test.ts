import { afterEach, describe, expect, it } from 'vitest'
import { readSetup, setupModel, writeSetup, type SetupInput, type StepKey } from './setupModel'

const NOW = Date.parse('2026-12-14T09:00:00+07:00')
const input = (o: Partial<SetupInput> = {}): SetupInput => ({
  now: NOW, laptop: true, wasDone: false,
  shelia: { token: false }, ext: { version: null, lost: false }, mh: { status: 'none', expiry: null },
  telegram: { invite: 'https://t.me/+x', joined: false }, generate: { saved: false, check: null }, logbook: { connected: false, pinError: false },
  skips: {}, ...o,
})
const step = (s: ReturnType<typeof setupModel>, k: StepKey) => s.steps.find((x) => x.key === k)!

describe('setupModel', () => {
  it('nothing set: six open steps, three required left, Shelia first', () => {
    const s = setupModel(input())
    expect(s.steps.map((x) => [x.key, x.kind, x.state])).toEqual([
      ['shelia', 'Wajib', 'open'], ['ext', 'Wajib', 'open'], ['mh', 'Wajib', 'open'],
      ['telegram', 'Disarankan', 'open'], ['generate', 'Disarankan', 'open'], ['logbook', 'Opsional', 'open'],
    ])
    expect([s.requiredLeft, s.next, s.healthy]).toEqual([3, 'shelia', 0])
  })
  it('Shelia logged in shows the name; the extension is next', () => {
    const s = setupModel(input({ shelia: { token: true, name: 'Ayu' } }))
    expect(step(s, 'shelia')).toMatchObject({ state: 'done', detail: 'Ayu', health: 'ok' })
    expect(s.next).toBe('ext')
  })
  it('the extension answers: done with its version; MagangHub is next', () => {
    const s = setupModel(input({ shelia: { token: true }, ext: { version: '1.2.7', lost: false } }))
    expect(step(s, 'ext')).toMatchObject({ state: 'done', detail: 'Versi 1.2.7' })
    expect(s.next).toBe('mh')
  })
  it('MagangHub token valid for 3 h: done, required complete, Telegram next', () => {
    const s = setupModel(input({ shelia: { token: true }, ext: { version: '1.2.7', lost: false }, mh: { status: 'ok', expiry: new Date(NOW + 3 * 3600_000) } }))
    expect(step(s, 'mh')).toMatchObject({ state: 'done', detail: 'Berlaku sampai 12.00', health: 'ok' })
    expect([s.requiredLeft, s.next]).toEqual([0, 'telegram'])
  })
  it('MagangHub expiring within 60 min is Segera berakhir; expired is Perlu tindakan', () => {
    expect(step(setupModel(input({ mh: { status: 'ok', expiry: new Date(NOW + 30 * 60_000) } })), 'mh').health).toBe('soon')
    const s = setupModel(input({ mh: { status: 'expired', expiry: null } }))
    expect(step(s, 'mh')).toMatchObject({ state: 'open', health: 'action' })
    expect(s.needsAction).toBe(true)
  })
  it('an extension that stopped answering needs action', () => {
    expect(step(setupModel(input({ ext: { version: null, lost: true } })), 'ext').health).toBe('action')
  })
  it('on a phone the extension and MagangHub are Di laptop and settled', () => {
    const s = setupModel(input({ laptop: false }))
    expect([step(s, 'ext'), step(s, 'mh')].map((x) => [x.state, x.detail])).toEqual([['na', 'Di laptop'], ['na', 'Di laptop']])
    expect(s.requiredLeft).toBe(1)
  })
  it('a skipped Shelia counts as settled', () => {
    const s = setupModel(input({ skips: { shelia: true } }))
    expect(step(s, 'shelia').state).toBe('skipped')
    expect(s.requiredLeft).toBe(2)
  })
  it('Telegram joined, Generate checked, Logbook connected: all done, nothing next', () => {
    const s = setupModel(input({
      shelia: { token: true }, ext: { version: '1.2.7', lost: false }, mh: { status: 'ok', expiry: new Date(NOW + 3 * 3600_000) },
      telegram: { invite: 'x', joined: true }, generate: { saved: true, check: 'ok' }, logbook: { connected: true, pinError: false },
    }))
    expect([s.optionalLeft, s.next, s.healthy, s.applicable]).toEqual([0, null, 6, 6])
  })
  it('a rejected Generate check keeps the step open with its reason', () => {
    expect(step(setupModel(input({ generate: { saved: true, check: 'rejected', reason: 'Token tidak bisa membaca app' } })), 'generate'))
      .toMatchObject({ state: 'open', health: 'action', detail: 'Token tidak bisa membaca app' })
  })
  it('a Generate check that could not run: saved, Belum bisa dicek', () => {
    expect(step(setupModel(input({ generate: { saved: true, check: 'network' } })), 'generate'))
      .toMatchObject({ state: 'done', health: 'unknown', detail: 'Belum bisa dicek' })
  })
  it('a rejected Logbook PIN needs action', () => {
    expect(step(setupModel(input({ logbook: { connected: true, pinError: true } })), 'logbook'))
      .toMatchObject({ health: 'action', detail: 'PIN Logbook ditolak' })
  })
  it('Logbook not used and no Telegram invite are left out of the health count', () => {
    const s = setupModel(input({ shelia: { token: true }, skips: { logbook: true }, telegram: { invite: null, joined: false } }))
    expect(step(s, 'telegram').state).toBe('na')
    expect([s.healthy, s.applicable]).toEqual([1, 4])
  })
  it('after the first run, a lost Shelia session needs action instead of being unset', () => {
    expect(step(setupModel(input({ wasDone: true })), 'shelia').health).toBe('action')
    expect(step(setupModel(input()), 'shelia').health).toBe('unset')
  })
})

describe('setup storage', () => {
  afterEach(() => localStorage.clear())
  it('merges into one key and survives corrupt JSON', () => {
    localStorage.clear()
    writeSetup({ telegram: 'yes' }); writeSetup({ skips: { logbook: true } })
    expect(readSetup()).toEqual({ telegram: 'yes', skips: { logbook: true } })
    localStorage.setItem('setup.state', '{oops')
    expect(readSetup()).toEqual({})
  })
})
