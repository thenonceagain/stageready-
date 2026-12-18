// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import TurnstileChallenge from './TurnstileChallenge'

afterEach(() => {
  cleanup()
  delete window.turnstile
})

describe('Turnstile challenge', () => {
  it('renders the expected action, clears expired tokens and removes the widget', async () => {
    const onToken = vi.fn()
    const remove = vi.fn()
    const widgetRender = vi.fn(() => 'widget-1')
    window.turnstile = { render: widgetRender, remove }
    const { unmount } = render(<TurnstileChallenge siteKey="public-key" action="register" onToken={onToken} />)
    await waitFor(() => expect(widgetRender).toHaveBeenCalledTimes(1))
    const options = widgetRender.mock.calls[0][1]
    expect(options.sitekey).toBe('public-key')
    expect(options.action).toBe('register')
    act(() => options.callback('valid-token'))
    expect(onToken).toHaveBeenLastCalledWith('valid-token')
    act(() => options['expired-callback']())
    expect(onToken).toHaveBeenLastCalledWith(null)
    expect(screen.getByRole('button', { name: 'Retry verification' })).toBeTruthy()
    unmount()
    expect(remove).toHaveBeenCalledWith('widget-1')
  })
})
