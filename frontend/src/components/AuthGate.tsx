import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { authenticate, getSession, logout } from '../api'
import type { AuthUser } from '../api'
import App from '../App'
import '../App.css'
import './AuthGate.css'

function message(err: unknown) {
  return err instanceof Error ? err.message : 'Something went wrong.'
}

export default function AuthGate() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [checkFailed, setCheckFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getSession().then(result => {
      if (!cancelled) setUser(result.user)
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
      setPassword('')
      setError('Your session ended. Please sign in again.')
    }
    window.addEventListener('stageready-session-expired', expired)
    return () => window.removeEventListener('stageready-session-expired', expired)
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await authenticate(mode, username, password)
      if (!result.user) throw new Error('No account returned.')
      setUser(result.user)
      setPassword('')
    } catch (err) { setError(message(err)) }
    finally { setBusy(false) }
  }

  async function signOut() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await logout()
      setUser(null)
      setUsername('')
      setPassword('')
      setMode('login')
    } catch (err) { setError(message(err)) }
    finally { setBusy(false) }
  }

  if (user) return <>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <App key={user.id} user={user} onLogout={() => void signOut()} loggingOut={busy} />
  </>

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
              minLength={3} maxLength={32} required disabled={busy} />
          </label>
          <label>Password
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'register' ? 12 : undefined} maxLength={128} required disabled={busy} />
          </label>
          {mode === 'register' && <p className="subtitle">Choose a unique username and at least 12 characters for your password.</p>}
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? 'Working…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <button type="button" disabled={busy} onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login'); setError(''); setPassword('')
          }}>
            {mode === 'login' ? 'New here? Create an account' : 'Already registered? Sign in'}
          </button>
        </form>
      </>}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </section>
    <p className="subtitle">StageReady v0.13</p>
  </main>
}
