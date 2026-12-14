// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import LandingPage from './LandingPage'
import PrivacyNotice from './PrivacyNotice'

afterEach(cleanup)
describe('Landing page', () => {
  it('introduces the product and labels demonstration data', () => {
    render(<LandingPage onSignIn={vi.fn()} onRegister={vi.fn()} onPrivacy={vi.fn()} />)
    expect(screen.getByRole('heading', { name: /Practice.*Prepare.*Perform/i })).toBeTruthy()
    expect(screen.getByText('Build your repertoire')).toBeTruthy()
    expect(screen.getByText(/SAMPLE DATA/)).toBeTruthy()
  })
  it('opens sign-in, registration and privacy through callbacks', () => {
    const onSignIn = vi.fn(), onRegister = vi.fn(), onPrivacy = vi.fn()
    render(<LandingPage {...{ onSignIn, onRegister, onPrivacy }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create your account' }))
    fireEvent.click(screen.getByRole('button', { name: 'Privacy notice' }))
    expect(onSignIn).toHaveBeenCalledTimes(1)
    expect(onRegister).toHaveBeenCalledTimes(1)
    expect(onPrivacy).toHaveBeenCalledTimes(1)
  })
  it('provides a return path from the draft privacy notice', () => {
    const onBack = vi.fn()
    render(<PrivacyNotice onBack={onBack} />)
    expect(screen.getByText('Export and deletion')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: /Back to StageReady/ })[0])
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})
