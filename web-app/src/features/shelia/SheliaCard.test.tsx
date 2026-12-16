import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SheliaCard } from './SheliaCard'
import { saveSession } from '@/lib/shelia'
import type { FaceCheck } from '@/lib/faceQueue'

const today = { next_action: 'check_in', status: 'not_checked_in', setup: { face_enrolled: true }, sessions: [] }
const check = (p: Partial<FaceCheck> = {}): FaceCheck => ({ id: 'c1', status: 'pending', position: 3, eta_seconds: 70, attempts_remaining: 3,
  kind: 'check_in', clock_time: '2026-12-16 07:02:00', bypass_allowed: false, bypass_token: null, ...p })
const base = () => ({ today, shifts: [], loading: false, reload: vi.fn(async () => {}), error: '', check: null as FaceCheck | null, setCheck: vi.fn() })
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
const posted = (f: ReturnType<typeof vi.fn>) => f.mock.calls.map(([u, i]): [string, RequestInit] => [String(u), i as RequestInit])
const pick = (c: HTMLElement) => fireEvent.change(c.querySelector('input[type=file]')!, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } })

beforeEach(() => saveSession('tok', {}))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

it('the camera is only there while the panel is visible, so a hidden panel never keeps it on', () => {
  const props = base()
  const { rerender } = render(<SheliaCard {...props} visible />)
  expect(screen.getByRole('button', { name: 'Buka kamera' })).toBeInTheDocument()
  rerender(<SheliaCard {...props} visible={false} />)
  expect(screen.queryByRole('button', { name: 'Buka kamera', hidden: true })).toBeNull()
})

describe('face queue', () => {
  it('a check-in sends the selfie once, with an Idempotency-Key, and tracks the queued check', async () => {
    const f = vi.fn(async () => json({ status: 'success', data: { id: 'a1', face_check: check() } }))
    vi.stubGlobal('fetch', f)
    const props = base()
    const { container } = render(<SheliaCard {...props} />)
    pick(container)
    fireEvent.click(await screen.findByRole('button', { name: 'Check-in' }))
    await waitFor(() => expect(props.setCheck).toHaveBeenCalledWith(check()))
    const calls = posted(f)
    expect(calls.map(([u]) => u)).toEqual(['/api/v2/attendance/check-in'])
    const body = calls[0][1].body as FormData
    expect(body.has('file_photo')).toBe(true)
    expect(body.has('face_token')).toBe(false)
    expect((calls[0][1].headers as Record<string, string>)['Idempotency-Key']).toMatch(/.{8,64}/)
  })

  it('a pending check shows the wait instead of the form', () => {
    render(<SheliaCard {...base()} check={check()} />)
    expect(screen.getByText('Memverifikasi wajah…')).toBeInTheDocument()
    expect(screen.getByText('Antrean ke-3 · sekitar 2 menit · Jam tercatat 07.02')).toBeInTheDocument()
    expect(screen.getByText(/Halaman boleh ditutup/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check-in' })).toBeNull()
  })

  it('a retake sends a new selfie to the endpoint of the check', async () => {
    const f = vi.fn(async () => json({ status: 'success', data: { face_check: check({ kind: 'check_out' }) } }))
    vi.stubGlobal('fetch', f)
    const props = base()
    const { container } = render(<SheliaCard {...props} check={check({ kind: 'check_out', status: 'retake_needed', attempts_remaining: 2 })} />)
    expect(screen.getByText('Wajah belum cocok. Ambil foto ulang.')).toBeInTheDocument()
    expect(screen.getByText('Sisa percobaan hari ini: 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kirim foto ulang' })).toBeDisabled()
    pick(container)
    fireEvent.click(screen.getByRole('button', { name: 'Kirim foto ulang' }))
    await waitFor(() => expect(props.setCheck).toHaveBeenCalledWith(check({ kind: 'check_out' })))
    expect(posted(f)[0][0]).toBe('/api/v2/attendance/check-out')
    expect((posted(f)[0][1].body as FormData).has('file_photo')).toBe(true)
  })

  it('a new verdict drops the old selfie, so a retake never resends it', () => {
    const props = base()
    const { container, rerender } = render(<SheliaCard {...props} check={check({ status: 'retake_needed' })} />)
    pick(container)
    expect(screen.getByRole('button', { name: 'Kirim foto ulang' })).toBeEnabled()
    rerender(<SheliaCard {...props} check={check({ id: 'c2', status: 'retake_needed' })} />)
    expect(screen.getByRole('button', { name: 'Kirim foto ulang' })).toBeDisabled()
  })

  it('a retake shows even when the day reads done (a second session)', () => {
    const done = { ...today, status: 'checked_in', next_action: 'check_in' }
    render(<SheliaCard {...base()} today={done} check={check({ status: 'retake_needed' })} />)
    expect(screen.getByRole('button', { name: 'Kirim foto ulang' })).toBeInTheDocument()
  })

  it('a refused bypass reloads, so a check HR already took does not stay on screen', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'error', message: 'Ambil selfie untuk absen.', error_code: 'ERR-HR-028' }, 422)))
    const props = base()
    render(<SheliaCard {...props} check={check({ status: 'retake_needed', bypass_allowed: true, bypass_token: 'bt' })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Absen tanpa verifikasi wajah (ditinjau HR)' }))
    await waitFor(() => expect(props.reload).toHaveBeenCalled())
  })

  it('after three failures it offers a clock without the face, for HR review', async () => {
    const f = vi.fn(async () => json({ status: 'success', data: { id: 'a1' } }))
    vi.stubGlobal('fetch', f)
    const props = base()
    render(<SheliaCard {...props} check={check({ status: 'retake_needed', attempts_remaining: 0, bypass_allowed: true, bypass_token: 'bt' })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Absen tanpa verifikasi wajah (ditinjau HR)' }))
    await waitFor(() => expect(props.setCheck).toHaveBeenCalledWith(null))
    const body = posted(f)[0][1].body as FormData
    expect(body.get('face_bypass_token')).toBe('bt')
    expect(body.has('file_photo')).toBe(false)
    expect(props.reload).toHaveBeenCalled()
  })
})
