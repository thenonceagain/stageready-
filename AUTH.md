# StageReady authentication (v0.13)

Accounts use normalized usernames and passwords hashed with Werkzeug scrypt.
Sessions use random opaque tokens, stored only as SHA-256 digests in the database,
with a seven-day expiration and server-side logout revocation. The browser receives
an HttpOnly, SameSite=Lax, host-only cookie scoped to `/api`.
Vite and Nginx serve the API through a same-origin proxy; CORS is disabled.
Mutation requests require the X-StageReady-Request header. Private API responses
are not cacheable. User ownership is checked on all domain queries and song links.

## Local data migration

Back up each existing database before upgrading. Existing rows receive a nullable
user_id and are hidden from everyone until explicitly assigned by the operator.
Register your intended account, then for the local Docker database run:

```sh
docker compose exec backend flask --app app claim-legacy YOUR_USERNAME
```

Confirm only if ALL unowned records belong to this account. This command is not
exposed via HTTP. It does not change already owned rows. SQLite and host PostgreSQL
are separate databases and must be migrated separately if used. The prior global
browser practice-goal preference is intentionally not imported into new accounts.

## Before public deployment

This milestone is local-first, not a production security sign-off. Enable HTTPS
and SESSION_COOKIE_SECURE=1; disable Flask debug mode on public servers; implement
server-side abuse/rate limiting for auth endpoints; add account recovery, deletion,
privacy terms, backup/restore procedures and dependency/security checks. Audit
ownership queries and repeat two-account tests on the deployed environment. Keep
the database private and avoid logging request bodies, passwords, or cookies.
Use a deliberate migration step before starting multiple production workers.
