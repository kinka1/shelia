import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LogbookConnect } from './LogbookConnect'

const pin = () => screen.getByLabelText('PIN') as HTMLInputElement

describe('LogbookConnect', () => {
  it('keeps digits only, at most six, with the right autofill hints', () => {
    render(<LogbookConnect connect={vi.fn(async () => '')} onDone={() => {}} />)
    fireEvent.change(pin(), { target: { value: '12a3' } })
    expect(pin().value).toBe('123')
    expect(pin()).toHaveAttribute('inputmode', 'numeric')
    expect(pin()).toHaveAttribute('autocomplete', 'current-password')
    expect(pin()).toHaveAttribute('maxlength', '6')
  })

  it('six pasted digits check once; a seventh character is refused', async () => {
    const connect = vi.fn(async () => '')
    const onDone = vi.fn()
    render(<LogbookConnect connect={connect} onDone={onDone} defaultEmail="a@b.c" />)
    fireEvent.change(pin(), { target: { value: '012345' } })
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    fireEvent.change(pin(), { target: { value: '0123456' } })
    expect(pin().value).toBe('012345')
    expect(connect).toHaveBeenCalledTimes(1)
    expect(connect).toHaveBeenCalledWith('a@b.c', '012345')
  })

  it('a rejected PIN shows the Logbook answer under the PIN field', async () => {
    render(<LogbookConnect connect={vi.fn(async () => 'PIN salah')} onDone={() => {}} defaultEmail="a@b.c" />)
    fireEvent.change(pin(), { target: { value: '999999' } })
    expect(await screen.findByText('PIN salah')).toBeInTheDocument()
    expect(pin()).toHaveAttribute('aria-invalid', 'true')
  })

  it('Tampilkan PIN is a pressed toggle; Saya tidak pakai Logbook calls onSkip; the trust line shows', () => {
    const onSkip = vi.fn()
    render(<LogbookConnect connect={vi.fn(async () => '')} onDone={() => {}} onSkip={onSkip} />)
    const t = screen.getByRole('button', { name: 'Tampilkan PIN' })
    fireEvent.click(t)
    expect(t).toHaveAttribute('aria-pressed', 'true')
    expect(pin()).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: 'Saya tidak pakai Logbook' }))
    expect(onSkip).toHaveBeenCalled()
    expect(screen.getByText('Disimpan hanya di browser ini. Dikirim langsung ke situs Logbook.')).toBeInTheDocument()
  })
})
