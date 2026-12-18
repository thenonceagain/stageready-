# StageReady account recovery

Recovery email is optional. Users may verify an address in Account Settings.
A current password and, when configured, Turnstile are required for enrollment.
Only confirmed addresses receive recovery codes. If a user forgets their password
without a verified address, access to their account may be permanently lost.
The previous verified address stays active until a new one is verified.

Codes are random 256-bit secrets, stored as SHA-256 digests, single-use and expire
after 15 minutes. Password changes invalidate outstanding codes; recovery resets
revoke all sign-in sessions. Recovery request lookup and delivery run in a
bounded in-memory worker queue with generic HTTP responses. Queued requests may
be lost during a restart; retry if a code does not arrive. These controls reduce
enumeration and abuse risks but do not guarantee constant-time responses or
uninterrupted delivery. Username availability is visible at registration.

Resend receives addresses and recovery messages. Never commit or print the
RESEND_API_KEY or Turnstile secret. Use a verified sending domain in EMAIL_FROM
for real recipients. Tests mock email delivery. Test actual delivery after each
production change affecting recovery and verify that old codes and sessions fail.
