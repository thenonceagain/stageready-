import './LandingPage.css'

export default function PrivacyNotice({ onBack }: { onBack: () => void }) {
  return <main className="sr-privacy">
    <button onClick={onBack}>← Back to StageReady</button>
    <h1>StageReady privacy notice</h1>
    <p><strong>Private preview · Draft notice</strong></p>
    <p>Operator: Thomas Lee Weems. Contact: <a href="mailto:support@thenonceagain.com">support@thenonceagain.com</a>.</p>
    <p>StageReady is a workspace for practicing and performing music. The current preview is intended for disposable test accounts and sample data only. Please do not enter sensitive personal information.</p>
    <h2>Information stored</h2>
    <p>Your account contains a username and a password hash, not your plain-text password. If you request recovery email enrollment, we store the pending address and short-lived hashed verification code; verified addresses are retained for recovery. We also store your songs, setlists, practice records, performance notes, locations and earnings that you choose to enter.</p>
    <h2>How information is used</h2>
    <p>We use this information to provide your workspace, authenticate your account, maintain security and deliver requested verification or recovery emails. Session cookies keep you signed in. Local browser storage remembers preferences such as your practice goal.</p>
    <h2>Microphone access</h2>
    <p>The guitar tuner requests microphone permission when activated. Pitch detection runs on your device; the tuner does not upload or save microphone recordings. You can deny or revoke microphone access in your browser.</p>
    <h2>Service providers</h2>
    <p>The hosted preview runs on Render with managed PostgreSQL. Resend delivers verification and password recovery messages, which requires transmitting the recipient address and message. Cloudflare Turnstile helps prevent automated abuse and may process browser, device and network information during security verification. These services may process operational and security information.</p>
    <h2>Export and deletion</h2>
    <p>From Account Settings, you can export your saved account data as JSON or delete your account. Account deletion removes your active account and associated records. Copies may remain in backups or service logs until their retention period ends.</p>
    <h2>Preview limitations</h2>
    <p>The hosted preview uses paid managed PostgreSQL. It remains a private preview for test accounts. Final retention periods and public-launch policies will be established before unrestricted registration is enabled.</p>
    <button onClick={onBack}>Back to StageReady</button>
  </main>
}
