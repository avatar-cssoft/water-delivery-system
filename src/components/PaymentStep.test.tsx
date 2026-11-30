import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PaymentStep from './PaymentStep'

const { rpc, upload } = vi.hoisted(() => ({ rpc: vi.fn(), upload: vi.fn() }))
vi.mock('../lib/supabase', () => ({
  supabase: { rpc, storage: { from: () => ({ upload }) } },
}))

const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])], 'receipt.png', { type: 'image/png' })

function renderStep(props: Partial<React.ComponentProps<typeof PaymentStep>> = {}) {
  return render(<PaymentStep orderId={5} userId="u1" method="gcash" status="awaiting_payment" total={80} {...props} />)
}

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: null, error: null })
  upload.mockReset().mockResolvedValue({ error: null })
})

describe('PaymentStep', () => {
  it('says what to do for cash on delivery and asks for no reference', () => {
    renderStep({ method: 'cod', status: 'unpaid' })
    expect(screen.getByText(/Prepare exact change/)).toBeInTheDocument()
    expect(screen.getByText('Pay on delivery')).toBeInTheDocument()
    expect(screen.queryByLabelText('Payment reference number')).not.toBeInTheDocument()
  })

  it('shows the station number for GCash and the Awaiting payment status', () => {
    renderStep({ details: { gcash: '0917 000 0000' } })
    expect(screen.getByText('Awaiting payment')).toBeInTheDocument()
    expect(screen.getByText(/GCash number 0917 000 0000/)).toBeInTheDocument()
  })

  it('rejects a malformed reference, marks the field invalid and focuses it', () => {
    renderStep()
    fireEvent.click(screen.getByRole('button', { name: 'Send reference number' }))
    const input = screen.getByLabelText('Payment reference number')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveFocus()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('sends the reference, uploads a proof to the user and order folder, then waits for staff', async () => {
    renderStep()
    fireEvent.change(screen.getByLabelText('Payment reference number'), { target: { value: 'ab-123456' } })
    fireEvent.change(screen.getByLabelText(/Screenshot of your receipt/), { target: { files: [png()] } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reference number' }))
    expect(await screen.findByText(/We sent your reference number/)).toBeInTheDocument()
    expect(upload.mock.calls[0][0]).toMatch(/^u1\/5\/[0-9a-f-]{36}\.png$/)
    expect(rpc).toHaveBeenCalledWith('submit_payment_proof', expect.objectContaining({
      target_order_id: 5, reference: 'AB-123456', proof_path: upload.mock.calls[0][0],
    }))
    expect(screen.getByText('Payment being checked')).toBeInTheDocument()
  })

  it('refuses a file that is not a real image before anything is uploaded', async () => {
    renderStep()
    fireEvent.change(screen.getByLabelText('Payment reference number'), { target: { value: 'AB123456' } })
    const fake = new File(['<svg onload=alert(1)>'], 'receipt.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText(/Screenshot of your receipt/), { target: { files: [fake] } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reference number' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG, PNG or WebP/)
    expect(upload).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('says when a reference number was already used on another order', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'PAYMENT_REFERENCE_USED' } })
    renderStep()
    fireEvent.change(screen.getByLabelText('Payment reference number'), { target: { value: 'AB123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reference number' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/already used/))
  })
})
