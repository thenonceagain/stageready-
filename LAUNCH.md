# StageReady RC3 launch checklist

This release candidate adds a landing page, draft privacy notice, and metadata. It does not disable the preview gate or change authentication, database storage or email delivery. The sample setlist on the homepage is decorative and not read from a user account.

Before unrestricted public registration:
- Finish verification with a verified Resend sending domain and a real sender; test against independent recipient addresses. Review abuse controls, recovery enumeration/timing, verified recovery enrollment and concurrent account operations.
- Choose a support contact, retention periods, operator identity and applicable privacy/terms requirements; revise the draft notice to reflect the actual operating practices and applicable law. Do not present the draft as a finalized privacy policy.
- Configure a non-expiring database and documented backups; perform a restore exercise using isolated data, not the live database. Confirm costs and monitoring.
- Verify production migrations, dependency/security checks, ownership and authentication tests, HTTPS cookies and mobile UX.
- Remove the preview password only after implementing and testing the public production boundary and explicitly approving launch. Remove the noindex metadata at that time. Keep all secrets outside Git.

## RC5 — security verification and public-access boundary

- Turnstile is optional only when all three variables are absent in local/private testing. Partial configuration fails closed. Set TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY and TURNSTILE_HOSTNAME in Render, never Git. Only the public site key is sent to the browser.
- Login, registration, password recovery and recovery-email enrollment require a valid challenge when configured. The server checks the action, hostname, success and local token redemption; existing account and mail budgets still apply.
- The Blueprint explicitly uses STAGEREADY_ACCESS_MODE=preview. Do not remove PREVIEW_PASSWORD or noindex yet. Public mode requires configured non-test Turnstile keys and production email settings; that startup guard is not a complete launch readiness audit.
- After deploying RC5, use the actual HTTPS custom domain, pass the preview gate, test registration, sign-in, both recovery flows, invalid/missing challenge rejection and mobile/tuner behavior. Verify successful email delivery to independent recipients.
- Restore rehearsal and paid DB upgrade completed by operator; confirm backup cadence, retention, cost and monitoring. Close the remaining privacy/terms, recovery timing, abuse and operational review items before approving a public launch. Global request budgets can cause temporary denial of service; monitor them and consider edge rate limits.
