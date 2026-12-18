// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AuthGate from './AuthGate'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { authenticate, getChallengeConfig } from '../api'

vi.mock('../api', async original => ({
  ...await original(),
  getSession: vi.fn().mockResolvedValue({ user: null }),
  getChallengeConfig: vi.fn().mockResolvedValue({ site_key: null }),
  authenticate: vi.fn().mockRejectedValue(new Error('Testing response')),
}))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  getChallengeConfig.mockResolvedValue({ site_key: null })
  delete window.turnstile
})

describe('Public registration', () => {
  it('warns about optional recovery and requires adult and policy acknowledgement', async () => {
    render(<AuthGate />)
    fireEvent.click(await screen.findByRole('button', { name: 'Create your account' }))
    expect(screen.getByText(/Recovery email is optional/)).toBeTruthy()
    const submit = screen.getByRole('button', { name: 'Create account' })
    const checkbox = screen.getByRole('checkbox', { name: /I am at least 18 years old/ })
    expect(checkbox.required).toBe(true)
    expect(checkbox.checked).toBe(false)
    expect(checkbox.closest('label').classList.contains('auth-consent')).toBe(true)
    expect(checkbox.getAttribute('aria-describedby')).toBe('auth-consent-hint')
    expect(screen.getByText('Check the box above to continue.')).toBeTruthy()
    expect(submit.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'launch_test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-only-long-password' } })
    fireEvent.submit(submit.closest('form'))
    expect(authenticate).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText(/I am at least 18 years old/))
    expect(checkbox.checked).toBe(true)
    expect(screen.queryByText('Check the box above to continue.')).toBeNull()
    expect(submit.disabled).toBe(false)
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(false)
    expect(submit.disabled).toBe(true)
    fireEvent.click(checkbox)
    fireEvent.click(submit)
    await waitFor(() => expect(authenticate).toHaveBeenCalledWith('register', 'launch_test', 'test-only-long-password', null, true))
  })

  it('keeps native checkboxes sized independently from text fields', async () => {
    const styles = document.createElement('style')
    styles.textContent = ['src/App.css', 'src/components/AuthGate.css']
      .map(path => readFileSync(resolve(path), 'utf8')).join('\n')
    document.head.appendChild(styles)
    try {
      render(<AuthGate />)
      fireEvent.click(await screen.findByRole('button', { name: 'Create your account' }))
      const checkbox = screen.getByRole('checkbox')
      const label = checkbox.closest('label')
      const style = getComputedStyle(checkbox)
      expect(style.width).toBe('24px')
      expect(style.height).toBe('24px')
      expect(style.padding).toBe('0px')
      expect(style.appearance).toBe('auto')
      expect(getComputedStyle(label).gridTemplateColumns).toMatch(/^24px minmax\(0(?:px)?, 1fr\)$/)
      expect(getComputedStyle(screen.getByLabelText('Username')).width).toBe('100%')
      const filter = document.createElement('label')
      filter.className = 'ready-filter'
      filter.innerHTML = '<input type="checkbox">'
      document.body.appendChild(filter)
      try {
        const filterStyle = getComputedStyle(filter.firstElementChild)
        expect(filterStyle.width).toBe('16px')
        expect(filterStyle.height).toBe('16px')
        expect(filterStyle.padding).toBe('0px')
      } finally { filter.remove() }
    } finally { styles.remove() }
  })

  it('requires both consent and a current Turnstile token when configured', async () => {
    getChallengeConfig.mockResolvedValue({ site_key: 'public-key' })
    const widgetRender = vi.fn(() => 'widget-1')
    window.turnstile = { render: widgetRender, remove: vi.fn() }
    render(<AuthGate />)
    fireEvent.click(await screen.findByRole('button', { name: 'Create your account' }))
    await waitFor(() => expect(widgetRender).toHaveBeenCalled())
    const options = widgetRender.mock.calls.at(-1)[1]
    expect(options.action).toBe('register')
    const checkbox = screen.getByRole('checkbox')
    const submit = screen.getByRole('button', { name: 'Create account' })
    act(() => options.callback('test-token'))
    expect(submit.disabled).toBe(true)
    fireEvent.click(checkbox)
    expect(submit.disabled).toBe(false)
    act(() => options['expired-callback']())
    expect(submit.disabled).toBe(true)
    fireEvent.submit(submit.closest('form'))
    expect(authenticate).not.toHaveBeenCalled()
  })
})
