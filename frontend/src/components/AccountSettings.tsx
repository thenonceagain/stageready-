import { useState } from 'react'
import RecoveryEmail from './RecoveryEmail'
import type { FormEvent } from 'react'
import type { AuthUser } from '../api'
import { exportAccount, changePassword, deleteAccount } from '../api'

interface Props {
  user: AuthUser
  siteKey: string | null
  onBack: () => void
  onPrivacy: () => void
  onDeleted: () => void
}

export default function AccountSettings({ user, siteKey, onBack, onDeleted, onPrivacy }: Props) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteName, setDeleteName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try { await action() }
    catch (err) { setError(err instanceof Error ? err.message : 'Request failed.') }
    finally { setBusy(false) }
  }

  function download() {
    void run(async () => {
      const data = await exportAccount()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'stageready-account-export.json'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('Your export is ready. Store it privately.')
    })
  }

  function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (next !== confirm) { setError('New passwords do not match.'); return }
    void run(async () => {
      await changePassword(current, next)
      setCurrent(''); setNext(''); setConfirm('')
      setNotice('Password changed. Other sessions have been signed out.')
    })
  }

  function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (deleteName !== user.username) return
    if (!window.confirm('Permanently delete this account and its saved records?')) return
    void run(async () => {
      await deleteAccount(deleteName, deletePassword)
      try { localStorage.removeItem(`stageready-practice-goal-${user.id}`) } catch { /* optional preference */ }
      onDeleted()
    })
  }

  return <main className="app-container">
    <header className="app-header"><div><h1>Account settings</h1><p className="subtitle">{user.username}</p></div>
      <button disabled={busy} onClick={onBack}>Back to StageReady</button></header>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {notice && <p role="status" className="status-ready">{notice}</p>}
    <button onClick={onPrivacy} disabled={busy}>Privacy notice</button>
    <RecoveryEmail siteKey={siteKey} />
    <section className="panel">
      <h2>Export your data</h2><p>Download your account records, repertoire, setlists, practice logs and performance history as JSON.</p>
      <button disabled={busy} onClick={download}>Download my data</button>
    </section>
    <section className="panel">
      <h2>Change password</h2>
      <form className="auth-form" onSubmit={change}>
        <label>Current password<input type="password" autoComplete="current-password" required maxLength={128} value={current} onChange={e => setCurrent(e.target.value)} disabled={busy} /></label>
        <label>New password<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={next} onChange={e => setNext(e.target.value)} disabled={busy} /></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={e => setConfirm(e.target.value)} disabled={busy} /></label>
        <button className="btn-primary" type="submit" disabled={busy}>Change password</button>
      </form>
    </section>
    <section className="panel">
      <h2>Delete account</h2><p>This permanently deletes your active account and records. Export your data first if you want a copy. Backups may retain data until their retention period ends.</p>
      <form className="auth-form" onSubmit={remove}>
        <label>Type your username to confirm<input value={deleteName} onChange={e => setDeleteName(e.target.value)} required autoComplete="off" disabled={busy} /></label>
        <label>Current password<input type="password" autoComplete="current-password" value={deletePassword} onChange={e => setDeletePassword(e.target.value)} required maxLength={128} disabled={busy} /></label>
        <button type="submit" className="btn-danger" disabled={busy || deleteName !== user.username}>Permanently delete account</button>
      </form>
    </section>
  </main>
}
