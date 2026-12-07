import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import AddEmployee from './AddEmployee'

vi.mock('../../../lib/supabase', () => ({ supabase: {} }))

const renderAt = (path: string) =>
  render(<MemoryRouter initialEntries={[path]}><AddEmployee /></MemoryRouter>)

describe('Add employee', () => {
  it('starts on the Delivery department when opened from the Rider Pool', () => {
    renderAt('/admin/employees/add?department=Delivery')
    expect(screen.getByLabelText('Department')).toHaveValue('Delivery')
  })

  it('asks for a department otherwise, and ignores unknown ones', () => {
    renderAt('/admin/employees/add?department=Owner')
    expect(screen.getByLabelText('Department')).toHaveValue('')
  })
})
