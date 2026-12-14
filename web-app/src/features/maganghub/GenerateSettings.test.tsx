import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Toaster } from 'sonner'
import { GenerateSettings } from './GenerateSettings'

const fill = () => {
  fireEvent.change(screen.getByLabelText(/^Link repo 1/), { target: { value: 'https://gitlab.com/g/app' } })
  fireEvent.change(screen.getByLabelText(/^Token akses/), { target: { value: 'T' } })
  fireEvent.change(screen.getByLabelText(/API key DeepSeek/), { target: { value: 'K' } })
}
const stub = (status: (u: string) => number | 'throw') => vi.stubGlobal('fetch', vi.fn(async (u: string) => {
  const s = status(String(u)); if (s === 'throw') throw new TypeError('net'); return new Response('{}', { status: s })
}))
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear() })

describe('GenerateSettings', () => {
  it('Simpan stores the settings, then checks them and says they work', async () => {
    stub(() => 200)
    const onSaved = vi.fn()
    render(<GenerateSettings onSaved={onSaved} showCheck />)
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(JSON.parse(localStorage.getItem('generate.settings')!).deepseekKey).toBe('K')
    expect(onSaved).toHaveBeenCalled()
    expect(await screen.findByText('Bisa membaca repo dan key berfungsi.')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('setup.state')!).genCheck).toEqual({ check: 'ok' })
  })

  it('a rejected token: saved anyway, the reason shows', async () => {
    stub((u) => (u.includes('gitlab') ? 401 : 200))
    render(<GenerateSettings showCheck />)
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Token tidak bisa membaca g/app')).toBeInTheDocument()
    expect(localStorage.getItem('generate.settings')).not.toBeNull()
  })

  it('no connection during the check: Belum bisa dicek', async () => {
    stub(() => 'throw')
    render(<GenerateSettings showCheck />)
    fill()
    fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(await screen.findByText('Tersimpan. Belum bisa dicek, coba lagi nanti.')).toBeInTheDocument()
  })

  it('Hapus semua can be undone for 10 s', async () => {
    localStorage.setItem('generate.settings', JSON.stringify({ repos: [{ url: 'https://gitlab.com/g/app', token: 'T' }], deepseekKey: 'K' }))
    render(<><GenerateSettings /><Toaster /></>)
    fireEvent.click(screen.getByRole('button', { name: 'Hapus semua' }))
    expect(localStorage.getItem('generate.settings')).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Batalkan' }))
    await waitFor(() => expect(localStorage.getItem('generate.settings')).not.toBeNull())
  })

  it('links to the DeepSeek key page', () => {
    render(<GenerateSettings />)
    expect(screen.getByRole('link', { name: /Buat key di DeepSeek/ })).toHaveAttribute('href', 'https://platform.deepseek.com/api_keys')
  })
})
