# StageReady 1.0.0 launch runbook

## Stage the release (private)
The operator approved a public launch for U.S. adults 18+, optional recovery email
with a clear loss-of-access warning, and 90-day retention of operator-created
manual database backup copies. This update stages version 1.0.0 behind the existing
preview gate. It changes the privacy notice and terms, registration acknowledgement,
and password-recovery request path. This is not a certification of legal compliance.

- Review the actual privacy notice and terms, including operator/support contact and
  effective date, for accuracy. Confirm the support mailbox can receive messages and
  the sending domain reaches at least two independent recipient addresses.
- Run the whole backend suite against isolated SQLite and local/test PostgreSQL.
  Run frontend typecheck, tests, build, production dependency audit and CI.
- Deploy this version with STAGEREADY_ACCESS_MODE=preview. Verify HTTPS, noindex
  response header, Turnstile success and missing/invalid token rejection, registration
  acknowledgement, optional recovery warning, mail delivery, password reset,
  cross-account isolation, export/deletion, mobile UI and tuner.
- The recovery request now queues a username (not a code) for background processing,
  avoiding the direct network-time difference in the response path. The queue is
  bounded and process-local; a restart can lose pending requests. The user can retry.
  This reduces a timing leak, not a guarantee of constant-time behavior. Usernames
  are not secret (registration can indicate unavailability).
- Verify Render's managed recovery window under the database Recovery page.
  Suggested operational cadence: manual backup weekly and before significant changes;
  keep private copies on encrypted storage with restricted permissions for at most
  90 days, and periodically restore into an isolated database. Keep external DB access
  disabled except for narrowly scoped backups. Before promoting a restored backup,
  reconcile known intervening account deletion requests against support records.
  There is not a separate durable ledger of self-service deletions; assess the risk
  of restoring deleted accounts before reopening service. Do not restore directly
  over production. Remove old copies and isolated restored databases.
- Review service metrics and error logs daily initially; set available failure and
  billing notifications. Monitor mail rate limits and recovery delivery failures.
  The free web service may sleep; the database is on paid persistent compute.
- Configure one per-client edge rate-limiting rule for auth submission paths on
  Cloudflare if the domain is proxied (verify current plan, DNS and TLS settings).
  Do not trust caller-supplied forwarding headers. Global application rate budgets
  remain in effect and can temporarily affect everyone. Direct origin bypass
  resistance and availability under distributed traffic are not guaranteed.
  Render docs: https://render.com/docs/custom-domains
  Cloudflare docs: https://developers.cloudflare.com/waf/rate-limiting-rules/

## Explicit public activation
After the above checks and operator review, make a separate small PR setting
STAGEREADY_ACCESS_MODE to "public" in render.yaml. Preserve all Turnstile/Resend
settings and PREVIEW_PASSWORD as a rollback secret. If the verified custom domain
is working and no integrations need the default domain, configure
renderSubdomainPolicy: disabled to retire the onrender.com URL.
Private mode emits X-Robots-Tag: noindex, nofollow; public mode allows indexing.
Public startup checks require production Turnstile and email configuration.
The registration acknowledgement is self-attestation, not identity/age verification
or geofencing. Do not represent the app as suitable for children or target other
jurisdictions without review.

Verify the actual custom domain in a fresh browser with no preview credentials:
home and privacy notice, registration acknowledgement, login, recovery with
verified address, workspace, export/deletion, health endpoint and token enforcement.
Confirm an anonymous request for account data still returns 401.
If any check fails, revert the activation commit to preview and redeploy. Do not
disable the preview secret until rollback is no longer needed. Tag v1.0.0 from the
confirmed live commit and publish the GitHub release only after all checks pass.
