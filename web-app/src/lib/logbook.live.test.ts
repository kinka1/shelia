// Opt-in, read-only check against the real logbook (login and getData only, never a save):
//   LB_EMAIL=… LB_PIN=… npx vitest run src/lib/logbook.live.test.ts
import { describe, expect, it } from 'vitest'
import { lbLogin, lbToday, type LbAuth } from './logbook'
import { todayWIB } from './dailyLog'

const email = process.env.LB_EMAIL, pin = process.env.LB_PIN

describe.skipIf(!email || !pin)('logbook live (read-only)', () => {
  it('logs in and reads the days', async () => {
    const auth = await lbLogin(email!, pin!)
    expect(auth).toMatchObject({ user: { userId: expect.stringMatching(/.+/) } })
    expect(await lbToday(auth as LbAuth, '2026-12-11')).toEqual({ sent: true })
    console.log('today', todayWIB(), await lbToday(auth as LbAuth, todayWIB()))
  }, 60_000)
})
