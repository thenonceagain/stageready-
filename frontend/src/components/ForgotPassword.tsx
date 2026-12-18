import { useState } from 'react'
import { forgotPassword, resetPassword } from '../api'
import TurnstileChallenge from './TurnstileChallenge'
export default function ForgotPassword({ onBack, siteKey }: { onBack: () => void; siteKey: string | null }) {
  const [forgotToken, setForgotToken] = useState<string | null>(null)
  const [resetToken, setResetToken] = useState<string | null>(null)
  const [forgotAttempt, setForgotAttempt] = useState(0)
  const [resetAttempt, setResetAttempt] = useState(0)
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.') } finally { setBusy(false) }
  }
  return <main className="auth-page"><section className="panel auth-card">
    <h1>Recover your StageReady account</h1>
    <form className="auth-form" onSubmit={e => { e.preventDefault(); if (siteKey && !forgotToken) return; void run(async () => { try { const r = await forgotPassword(username, forgotToken); setNotice(r.message) } finally { setForgotToken(null); setForgotAttempt(n => n + 1) } }) }}>
      <label>Username<input autoComplete="username" required pattern="[A-Za-z0-9_]{3,32}" maxLength={32} value={username} onChange={e => setUsername(e.target.value)} disabled={busy} /></label>
      {siteKey && <TurnstileChallenge key={forgotAttempt} siteKey={siteKey} action="forgot_password" onToken={setForgotToken} />}
      <button type="submit" disabled={busy || Boolean(siteKey && !forgotToken)}>Send recovery code</button>
    </form>
    <form className="auth-form" onSubmit={e => { e.preventDefault(); if (password !== confirm) { setError('Passwords do not match.'); return } if (siteKey && !resetToken) return; void run(async () => { try { await resetPassword(username, code.trim(), password, resetToken); setCode(''); setPassword(''); setConfirm(''); setNotice('Password reset. Return to sign in.') } finally { setResetToken(null); setResetAttempt(n => n + 1) } }) }}>
      <label>Recovery code<input autoComplete="one-time-code" required minLength={43} maxLength={43} value={code} onChange={e => setCode(e.target.value)} disabled={busy} /></label>
      <label>New password<input type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
      <label>Confirm password<input type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} /></label>
      <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} passwords</button>
      {siteKey && <TurnstileChallenge key={resetAttempt} siteKey={siteKey} action="reset_password" onToken={setResetToken} />}
      <button type="submit" className="btn-primary" disabled={busy || Boolean(siteKey && !resetToken)}>Reset password</button>
    </form>
    {notice && <p role="status">{notice}</p>}{error && <p className="auth-error" role="alert">{error}</p>}
    <button disabled={busy} onClick={onBack}>Back to sign in</button>
  </section></main>
}
