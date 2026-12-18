# StageReady RC3 launch checklist

This release candidate adds a landing page, draft privacy notice, and metadata. It does not disable the preview gate or change authentication, database storage or email delivery. The sample setlist on the homepage is decorative and not read from a user account.

Before unrestricted public registration:
- Finish verification with a verified Resend sending domain and a real sender; test against independent recipient addresses. Review abuse controls, recovery enumeration/timing, verified recovery enrollment and concurrent account operations.
- Choose a support contact, retention periods, operator identity and applicable privacy/terms requirements; revise the draft notice to reflect the actual operating practices and applicable law. Do not present the draft as a finalized privacy policy.
- Configure a non-expiring database and documented backups; perform a restore exercise using isolated data, not the live database. Confirm costs and monitoring.
- Verify production migrations, dependency/security checks, ownership and authentication tests, HTTPS cookies and mobile UX.
- Remove the preview password only after implementing and testing the public production boundary and explicitly approving launch. Remove the noindex metadata at that time. Keep all secrets outside Git.
