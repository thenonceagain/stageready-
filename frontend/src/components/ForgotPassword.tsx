import { useState } from 'react'
import { forgotPassword, resetPassword } from '../api'
export default function ForgotPassword({ onBack }: { onBack: () => void }) {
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
    <form className="auth-form" onSubmit={e => { e.preventDefault(); void run(async () => { const r = await forgotPassword(username); setNotice(r.message) }) }}>
      <label>Username<input autoComplete="username" required pattern="[A-Za-z0-9_]{3,32}" maxLength={32} value={username} onChange={e => setUsername(e.target.value)} disabled={busy} /></label>
      <button type="submit" disabled={busy}>Send recovery code</button>
    </form>
    <form className="auth-form" onSubmit={e => { e.preventDefault(); if (password !== confirm) { setError('Passwords do not match.'); return } void run(async () => { await resetPassword(username, code.trim(), password); setCode(''); setPassword(''); setConfirm(''); setNotice('Password reset. Return to sign in.') }) }}>
      <label>Recovery code<input autoComplete="one-time-code" required minLength={43} maxLength={43} value={code} onChange={e => setCode(e.target.value)} disabled={busy} /></label>
      <label>New password<input type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
      <label>Confirm password<input type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} /></label>
      <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} passwords</button>
      <button type="submit" className="btn-primary" disabled={busy}>Reset password</button>
    </form>
    {notice && <p role="status">{notice}</p>}{error && <p className="auth-error" role="alert">{error}</p>}
    <button disabled={busy} onClick={onBack}>Back to sign in</button>
  </section></main>
}
