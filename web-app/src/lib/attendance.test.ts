import { describe, expect, it } from 'vitest'
import { buildAttendForm } from './attendance'

describe('buildAttendForm', () => {
  it('check-in sends the selfie for the face queue, never a face token', () => {
    const f = buildAttendForm({ isIn: true, shiftId: 's1', photo: new Blob(['x']), photoName: 'a.jpg' })
    // 1-5 m from the office, never the exact same point
    const m = Math.hypot((Number(f.get('lat')) + 7.308430344545027) * 111320, (Number(f.get('lng')) - 112.785199930883) * 111320 * Math.cos(-7.3084 * Math.PI / 180))
    expect(m).toBeGreaterThanOrEqual(1); expect(m).toBeLessThanOrEqual(5)
    expect(f.get('platform')).toBe('web')
    expect(f.get('shift_id')).toBe('s1')
    expect(f.has('face_token')).toBe(false)
    expect(f.has('file_photo')).toBe(true)
    expect(f.has('reason')).toBe(false)
  })
  it('a bypass sends its token, and the photo is optional', () => {
    const f = buildAttendForm({ isIn: true, bypassToken: 'bt' })
    expect(f.get('face_bypass_token')).toBe('bt')
    expect(f.has('file_photo')).toBe(false)
  })
  it('check-in never sends attendance_id', () => {
    expect(buildAttendForm({ isIn: true, attendanceId: 'a9' }).has('attendance_id')).toBe(false)
  })
  it('check-out has attendance_id and reason when given', () => {
    const f = buildAttendForm({ isIn: false, attendanceId: 'a9', reason: 'lupa absen' })
    expect(f.get('attendance_id')).toBe('a9')
    expect(f.get('reason')).toBe('lupa absen')
  })
})
