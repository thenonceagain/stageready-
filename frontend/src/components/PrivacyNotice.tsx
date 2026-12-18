import './LandingPage.css'

export default function PrivacyNotice({ onBack }: { onBack: () => void }) {
  return <main className="sr-privacy">
    <button onClick={onBack}>← Back to StageReady</button>
    <h1>StageReady privacy notice</h1>
    <p>Effective date: December 17, 2026.</p>
    <p>Operator: Thomas Lee Weems. Contact: <a href="mailto:support@thenonceagain.com">support@thenonceagain.com</a>.</p>
    <p>StageReady is a workspace for adults in the United States who practice and perform music. Please do not enter sensitive personal information about yourself or others that is unnecessary for your music records.</p>
    <h2>Information stored</h2>
    <p>Your account contains a username and a password hash, not your plain-text password. Recovery email is optional. If you enroll, we store the address and a short-lived hashed verification code; verified addresses are retained for recovery. We store the songs, setlists, practice records, performance notes, locations and earnings you choose to enter. Our hosting and security providers may also receive network, browser and request information, such as IP addresses, to operate and protect the service.</p>
    <h2>How information is used</h2>
    <p>We use this information to provide your workspace, authenticate your account, maintain security and deliver requested verification or recovery emails. Session cookies keep you signed in. Local browser storage remembers preferences such as your practice goal. StageReady does not sell account data or use it for targeted advertising. StageReady does not change its behavior in response to browser Do Not Track signals; operational and abuse-prevention systems remain necessary.</p>
    <h2>Microphone access</h2>
    <p>The guitar tuner requests microphone permission when activated. Pitch detection runs on your device; the tuner does not upload or save microphone recordings. You can deny or revoke microphone access in your browser.</p>
    <h2>Service providers</h2>
    <p>The hosted service uses <a href="https://render.com/privacy">Render</a> and managed PostgreSQL. <a href="https://resend.com/legal/privacy-policy">Resend</a> delivers verification and password recovery messages, which requires transmitting the recipient address and message. <a href="https://developers.cloudflare.com/turnstile/reference/turnstile-privacy-addendum/">Cloudflare Turnstile</a> helps prevent automated abuse and processes browser and network signals for security. These providers process information as necessary to operate their services. Information may also be disclosed if required by law.</p>
    <h2>Retention</h2>
    <p>Active account records remain until you delete them or your account, subject to legal obligations. Sessions expire after seven days and recovery codes after fifteen minutes; expired database entries are cleaned up during normal application activity. Manual database backup copies kept by the operator are retained for up to 90 days. Provider-managed backups, mail data and logs follow the providers' configured retention periods. This means deleted data may persist temporarily in backups or logs.</p>
    <h2>Export and deletion</h2>
    <p>From Account Settings, you can export your saved account data as JSON, change your recovery address or delete your account. Account deletion removes your active account and associated records. You can correct your music records in the workspace or contact the operator about access, correction, deletion or other privacy requests. If data must be restored from a backup, we will take reasonable steps to honor prior deletion requests.</p>
    <h2>Changes to this notice</h2>
    <p>We will publish changes here with an updated effective date and notify users of material changes through the website. Contact the operator with questions or concerns.</p>
    <h2>Terms of use</h2>
    <p>StageReady is intended for adults aged 18 or older in the United States. Keep your credentials private, use the service lawfully, and only store material you have the right to use. Do not abuse the service, interfere with other users or attempt unauthorized access. You retain your rights to the records you enter and may export or delete them. We may restrict abuse or change or discontinue the service. Availability and recovery are not guaranteed: keep copies of important records. If you forget your password without a verified recovery email, you may lose access to your account.</p>
    <button onClick={onBack}>Back to StageReady</button>
  </main>
}
