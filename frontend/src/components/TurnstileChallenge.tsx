import { useEffect, useRef, useState } from 'react'

type Turnstile = {
  render: (container: HTMLElement, options: {
    sitekey: string
    action: string
    size: 'flexible'
    callback: (token: string) => void
    'expired-callback': () => void
    'timeout-callback': () => void
    'error-callback': () => void
    'response-field': false
  }) => string
  remove: (id: string) => void
}
const turnstileWindow = window as Window & { turnstile?: Turnstile }
let loading: Promise<Turnstile> | undefined

function load(): Promise<Turnstile> {
  if (turnstileWindow.turnstile) return Promise.resolve(turnstileWindow.turnstile)
  if (loading) return loading
  loading = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      window.clearTimeout(timer)
      script.remove()
      reject(new Error('Unable to load security verification.'))
    }
    const timer = window.setTimeout(fail, 15000)
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onerror = fail
    script.onload = () => {
      window.clearTimeout(timer)
      if (turnstileWindow.turnstile) resolve(turnstileWindow.turnstile)
      else fail()
    }
    document.head.appendChild(script)
  }).catch(err => { loading = undefined; throw err })
  return loading
}

export default function TurnstileChallenge({ siteKey, action, onToken }: {
  siteKey: string
  action: string
  onToken: (token: string | null) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState('Loading security verification…')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    let widget: string | undefined
    let api: Turnstile | undefined
    const clear = () => {
      if (!active) return
      onToken(null)
      setFailed(true)
      setStatus('Verification expired or unavailable. Please retry.')
    }
    onToken(null)
    setFailed(false)
    setStatus('Loading security verification…')
    void load().then(client => {
      if (!active || !container.current) return
      api = client
      setStatus('Complete the security verification.')
      widget = client.render(container.current, {
        sitekey: siteKey, action, size: 'flexible', 'response-field': false,
        callback: token => {
          if (active) { onToken(token); setFailed(false); setStatus('Security verification complete.') }
        },
        'expired-callback': clear,
        'timeout-callback': clear,
        'error-callback': clear,
      })
    }).catch(clear)
    return () => {
      active = false
      onToken(null)
      if (widget !== undefined) api?.remove(widget)
    }
  }, [siteKey, action, onToken, attempt])

  return <div>
    <div ref={container} />
    <p className="subtitle" role="status">{status}</p>
    {failed && <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry verification</button>}
  </div>
}
