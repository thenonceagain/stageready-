"""Verify Turnstile tokens on the server, never trusting the browser alone."""
import hashlib
import json
import os
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from flask import jsonify, request
from database import get_db_connection

KEYS = ("TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "TURNSTILE_HOSTNAME")


def configuration():
    site, secret, hostname = (os.environ.get(key, "").strip() for key in KEYS)
    if not any((site, secret, hostname)):
        return None
    if not all((site, secret, hostname)) or not re.fullmatch(
        r"[a-z0-9-]+(?:\.[a-z0-9-]+)+", hostname
    ):
        raise RuntimeError("Turnstile configuration is incomplete or invalid")
    # Never accept Cloudflare's public test credentials in a hosted public release.
    return site, secret, hostname


def siteverify(token, secret):
    data = urlencode({"secret": secret, "response": token}).encode()
    req = Request("https://challenges.cloudflare.com/turnstile/v0/siteverify",
                  data=data, method="POST")
    with urlopen(req, timeout=5) as response:
        return json.loads(response.read(16384))


def reserve_token(token):
    # Cloudflare redemption is eventually consistent. Enforce local single-use
    # atomically across workers using the existing expiring rate-limit table.
    scope = hashlib.sha256(("turnstile-token:" + token).encode()).hexdigest()
    now = int(time.time())
    db = get_db_connection()
    try:
        with db:
            db.execute("DELETE FROM auth_rate_limits WHERE expires_at <= ?", (now,))
            row = db.execute("""
                INSERT INTO auth_rate_limits(scope, bucket, expires_at, attempts)
                VALUES (?, 0, ?, 1)
                ON CONFLICT (scope, bucket) DO NOTHING
                RETURNING attempts
            """, (scope, now + 310)).fetchone()
        return row is not None
    finally:
        db.close()


def require_challenge(action, limiter):
    try:
        config = configuration()
    except RuntimeError:
        return jsonify(error="Security verification is unavailable. Try again later."), 503
    if config is None:
        return None
    _, secret, hostname = config
    body = request.get_json(silent=True)
    token = body.get("turnstile_token") if isinstance(body, dict) else None
    if not isinstance(token, str) or not token.strip() or len(token) > 2048:
        return jsonify(error="Complete the security verification first."), 400
    denied = limiter([("turnstile-global", 120, 60)])
    if denied is not None:
        return denied
    try:
        result = siteverify(token, secret)
        if not isinstance(result, dict):
            raise ValueError("Unexpected verification response")
    except Exception:
        return jsonify(error="Security verification is unavailable. Try again later."), 503
    if (result.get("success") is not True or result.get("hostname") != hostname
            or result.get("action") != action or not reserve_token(token)):
        return jsonify(error="Security verification failed or expired. Please try again."), 400
    return None
