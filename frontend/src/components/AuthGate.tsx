import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { authenticate, getSession, getChallengeConfig, logout } from '../api'
import type { AuthUser } from '../api'
import App from '../App'
import AccountSettings from './AccountSettings'
import ForgotPassword from './ForgotPassword'
import LandingPage from './LandingPage'
import PrivacyNotice from './PrivacyNotice'
import TurnstileChallenge from './TurnstileChallenge'
import '../App.css'
import './AuthGate.css'

function message(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong.'
}

export default function AuthGate() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showLanding, setShowLanding] = useState(true)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [checking, setChecking] = useState(true)
  const [checkFailed, setCheckFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [siteKey, setSiteKey] = useState<string | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [challenge, setChallenge] = useState(0)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [acknowledged, setAcknowledged] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([getSession(), getChallengeConfig()]).then(([result, config]) => {
      if (!cancelled) { setUser(result.user); setSiteKey(config.site_key) }
    }).catch(err => {
      if (!cancelled) { setError(message(err)); setCheckFailed(true) }
    }).finally(() => {
      if (!cancelled) setChecking(false)
    })
    return () => { cancelled = true }
  }, [attempt])

  useEffect(() => {
    function expired() {
      setUser(null)
      setAccountOpen(false)
      setPassword('')
      setShowLanding(false)
      setPrivacyOpen(false)
      setError('Your session ended. Please sign in again.')
    }
    window.addEventListener('stageready-session-expired', expired)
    return () => window.removeEventListener('stageready-session-expired', expired)
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || (siteKey && !token) || (mode === 'register' && !acknowledged)) return
    setBusy(true)
    setError('')
    try {
      const result = await authenticate(mode, username, password, token, acknowledged)
      if (!result.user) throw new Error('No account returned.')
      setUser(result.user)
      setPassword('')
      setAcknowledged(false)
    } catch (err) { setError(message(err)) }
    finally { setBusy(false); setToken(null); setChallenge(n => n + 1) }
  }

  async function signOut() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await logout()
      setShowLanding(true)
      setPrivacyOpen(false)
      setUser(null)
      setUsername('')
      setPassword('')
      setMode('login')
    } catch (err) { setError(message(err)) }
    finally { setBusy(false) }
  }

  if (privacyOpen) return <PrivacyNotice onBack={() => setPrivacyOpen(false)} />

  if (user && accountOpen) return <AccountSettings user={user} siteKey={siteKey}
    onPrivacy={() => setPrivacyOpen(true)}
    onBack={() => setAccountOpen(false)}
    onDeleted={() => { setShowLanding(true); setUser(null); setAccountOpen(false); setUsername(''); setPassword(''); setMode('login') }} />

  if (user) return <>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <App key={user.id} user={user} onLogout={() => void signOut()} loggingOut={busy} onAccount={() => setAccountOpen(true)} />
  </>

  if (recovering && !checking) return <ForgotPassword siteKey={siteKey} onBack={() => { setRecovering(false); setMode('login'); setError('') }} />

  if (showLanding && !checking && !checkFailed && !error) return <LandingPage
    onSignIn={() => { setMode('login'); setShowLanding(false) }}
    onRegister={() => { setMode('register'); setShowLanding(false) }}
    onPrivacy={() => setPrivacyOpen(true)} />

  return <main className="auth-page">
    <div className="brand auth-brand">
      <div className="brand-icon">♫</div>
      <div><h1>StageReady</h1><p>Practice. Prepare. Perform.</p></div>
    </div>
    <section className="panel auth-card">
      {checking ? <p role="status">Checking your session…</p> : checkFailed ? <>
        <h2>Unable to connect</h2>
        <button onClick={() => { setChecking(true); setCheckFailed(false); setError(''); setAttempt(n => n + 1) }}>Retry</button>
      </> : <>
        <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
        <p className="subtitle">Your music, your practice, your stage.</p>
        <form className="auth-form" onSubmit={submit}>
          <label>Username
            <input value={username} onChange={e => setUsername(e.target.value)}
              autoComplete="username" autoCapitalize="none" spellCheck={false}
              minLength={3} maxLength={32} pattern="[A-Za-z0-9_]{3,32}" title="Letters, numbers and underscores only" required disabled={busy} />
          </label>
          <label>Password
            <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'register' ? 12 : undefined} maxLength={128} required disabled={busy} />
          </label>
          <button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide password' : 'Show password'}</button>
          {mode === 'login' && <button type="button" onClick={() => { setPassword(''); setRecovering(true) }} disabled={busy}>Forgot password?</button>}
          {mode === 'register' && <p className="subtitle">Use letters, numbers or underscores for your username, not an email address. Choose a password of at least 12 characters.</p>}
          {mode === 'register' && <>
            <p className="subtitle">Recovery email is optional. If you skip verification and forget your password, your account and records may be unrecoverable. Add a verified address in Account Settings.</p>
            <button type="button" onClick={() => setPrivacyOpen(true)}>Read privacy notice and terms</button>
            <label className="auth-consent">
              <input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)}
                aria-describedby={acknowledged ? undefined : 'auth-consent-hint'} required disabled={busy} />
              <span>I am at least 18 years old and have read the privacy notice and terms. StageReady is intended for U.S. adults.</span>
            </label>
            {!acknowledged && <p id="auth-consent-hint" className="auth-consent-hint">Check the box above to continue.</p>}
          </>}
          {siteKey && <TurnstileChallenge key={mode + challenge} siteKey={siteKey} action={mode} onToken={setToken} />}
          <button className="btn-primary" type="submit" disabled={busy || Boolean(siteKey && !token) || (mode === 'register' && !acknowledged)}>
            {busy ? 'Working…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <button type="button" disabled={busy} onClick={() => {
            setToken(null); setAcknowledged(false); setMode(mode === 'login' ? 'register' : 'login'); setError(''); setPassword('')
          }}>
            {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}
          </button>
        </form>
      </>}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </section>
    <button disabled={busy || checking} onClick={() => { setShowLanding(true); setError(''); setPassword(''); setShowPassword(false) }}>Back to homepage</button>
    <button onClick={() => setPrivacyOpen(true)}>Privacy notice</button>
    <p className="subtitle">StageReady v1.0.1</p>
  </main>
}
