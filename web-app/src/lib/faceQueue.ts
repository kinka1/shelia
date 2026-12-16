import { CONFIG, jitter, sheliaApi } from './shelia'

/** A queued face check (Shelia FaceCheckV2): the clock is held until its verdict. */
export interface FaceCheck {
  id: string
  status: 'pending' | 'verified' | 'retake_needed' | 'hr_review'
  position: number | null
  eta_seconds: number | null
  attempts_remaining: number
  kind: 'check_in' | 'check_out'
  clock_time: string | null
  bypass_allowed: boolean
  bypass_token: string | null
}

/** The caller's open check (`mine`) and the named or latest one (`check`); only V2 user/today carries them. */
export async function readQueue(checkId?: string): Promise<{ mine: FaceCheck | null; check: FaceCheck | null }> {
  const res = await sheliaApi<{ face_queue?: { mine?: FaceCheck | null; check?: FaceCheck | null } }>('/v2/attendance/user/today', {
    method: 'POST', json: { ...jitter({ lat: CONFIG.LAT, lng: CONFIG.LNG }), ...(checkId && { face_check_id: checkId }) }, action: 'Cek verifikasi wajah',
  })
  return { mine: res.face_queue?.mine ?? null, check: res.face_queue?.check ?? null }
}

export const clockOf = (s: string | null) => (s ? s.slice(11, 16).replace(':', '.') : '')

/** What is known about the wait; the ETA is an estimate, so only "about N minutes". */
export function waitLines(c: FaceCheck): string[] {
  const out: string[] = []
  if (c.position) out.push(`Antrean ke-${c.position}`)
  if (c.eta_seconds != null) out.push(c.eta_seconds < 60 ? 'kurang dari 1 menit' : `sekitar ${Math.ceil(c.eta_seconds / 60)} menit`)
  if (c.clock_time) out.push(`Jam tercatat ${clockOf(c.clock_time)}`)
  return out
}
