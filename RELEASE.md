# StageReady 1.0 RC1

This is a release candidate; the cloud preview gate remains mandatory. No real
customer data should be stored in the temporary preview database.

Account settings provide JSON export, current-password-confirmed password changes
and current-password/username-confirmed deletion. Password changes revoke existing
sessions and issue a new one. Deletion removes active account records and sessions;
backup copies may persist according to retention policies. JSON export omits password
hashes and session credentials. The local practice goal remains a device preference.

Authentication limits are persisted in SQLite or PostgreSQL with atomic upserts.
The current fixed windows apply a shared global budget and a normalized username
budget, plus an account budget for sensitive mutations. These limits do not replace
per-client controls: fixed-window bursts and deliberate username lockouts remain
possible. The preview middleware's existing in-memory gate also remains active.

Before removing the preview gate: configure verified email recovery, production
per-client abuse controls with a trusted proxy configuration, privacy and retention
policies, production database backups/restores, dependency review, monitoring,
mobile testing and a final cross-account security test. Keep credentials out of Git.
