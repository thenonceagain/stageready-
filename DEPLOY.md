# StageReady v0.14: cloud preview

This is an internet-accessible, password-gated preview, NOT the official public launch.
Use disposable test accounts and synthetic data only. The free Render database expires
30 days after creation; the free web service can sleep after 15 minutes of inactivity.
No local data is transferred. Do not restore a personal database into this preview.

## Local cloud-image check

From the repository root, with Docker Desktop running and the local `.env` in place:

```sh
export PREVIEW_PASSWORD="$(openssl rand -hex 24)"
docker compose -p stageready-cloud-test -f compose.preview.yaml up -d --build --wait
bash scripts/smoke-preview.sh
docker compose -p stageready-cloud-test -f compose.preview.yaml down
unset PREVIEW_PASSWORD
```

This uses a separate database volume and port 8081. Your existing Compose application
at port 8080 is not changed. The local smoke test uses localhost's secure-cookie
exception; the cloud browser test must use actual HTTPS.

## Deploy on Render

Merge only after CI passes. Go to https://dashboard.render.com/ and create a Blueprint
from the StageReady GitHub repository, branch main, render.yaml. Review the service
and database plans before creating them. Supply a 48-character lowercase hex preview
password (generate with `openssl rand -hex 24` and store privately in a password manager).
Never put this password in Git, a URL, or a chat. Render injects DATABASE_URL from the
managed private PostgreSQL connection and sets SESSION_COOKIE_SECURE=1. The database
has external connections disabled. Use the assigned HTTPS URL in the Render dashboard.
At the browser's first password prompt, use username `preview` and the preview password.
Then register a separate StageReady test account through the normal application screen.

## Release gates

The password gate is temporary; do not remove it yet. The single-worker in-memory
12-attempts/minute limit is a coarse preview-only budget, not durable per-user or
per-IP abuse control. It resets on restarts and can temporarily block all testers.
Before unrestricted public signup: add durable rate limits, verified account recovery,
account deletion, a privacy notice, dependency review, backup and restore testing,
production migration procedures, logging/monitoring, and deployed cross-account tests.
Upgrade to a non-expiring database and verify actual billing before storing real data.
