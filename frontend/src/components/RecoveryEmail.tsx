import { useEffect, useState } from 'react'
import { getRecoveryEmail, requestRecoveryEmail, confirmRecoveryEmail } from '../api'

export default function RecoveryEmail() {
  const [verified, setVerified] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { let active = true; getRecoveryEmail().then(r => { if (active) setVerified(r.email) }).catch(e => { if (active) setError(e.message) }); return () => { active = false } }, [])
  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.') } finally { setBusy(false) }
  }
  return <section className="panel">
    <h2>Recovery email</h2>
    <p>{verified ? `Verified: ${verified}` : 'No verified recovery email yet.'} Add or change your address to recover your account if you forget your password.</p>
    <form className="auth-form" onSubmit={e => { e.preventDefault(); void run(async () => { const result = await requestRecoveryEmail(email, password); setPassword(''); setNotice(result.message) }) }}>
      <label>Email address<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} disabled={busy} /></label>
      <label>Current password<input type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></label>
      <button type="submit" disabled={busy}>Send verification code</button>
    </form>
    <form className="auth-form" onSubmit={e => { e.preventDefault(); void run(async () => { const result = await confirmRecoveryEmail(code.trim()); setVerified(result.email); setCode(''); setNotice('Recovery email verified.') }) }}>
      <label>Verification code<input autoComplete="one-time-code" required minLength={43} maxLength={43} value={code} onChange={e => setCode(e.target.value)} disabled={busy} /></label>
      <button type="submit" disabled={busy}>Verify email</button>
    </form>
    {notice && <p role="status">{notice}</p>}{error && <p className="auth-error" role="alert">{error}</p>}
  </section>
}
