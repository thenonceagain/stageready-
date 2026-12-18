// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AuthGate from './AuthGate'
import { authenticate } from '../api'

vi.mock('../api', async original => ({
  ...await original(),
  getSession: vi.fn().mockResolvedValue({ user: null }),
  getChallengeConfig: vi.fn().mockResolvedValue({ site_key: null }),
  authenticate: vi.fn().mockRejectedValue(new Error('Testing response')),
}))
afterEach(cleanup)

describe('Public registration', () => {
  it('warns about optional recovery and requires adult and policy acknowledgement', async () => {
    render(<AuthGate />)
    fireEvent.click(await screen.findByRole('button', { name: 'Create your account' }))
    expect(screen.getByText(/Recovery email is optional/)).toBeTruthy()
    const submit = screen.getByRole('button', { name: 'Create account' })
    expect(submit.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'launch_test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-only-long-password' } })
    fireEvent.click(screen.getByRole('checkbox'))
    expect(submit.disabled).toBe(false)
    fireEvent.click(submit)
    await waitFor(() => expect(authenticate).toHaveBeenCalledWith('register', 'launch_test', 'test-only-long-password', null, true))
  })
})
