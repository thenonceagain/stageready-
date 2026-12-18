"""Temporary private-preview boundary. Not a substitute for public-launch controls."""
import base64
import binascii
import hmac
import os
import re
import time
from collections import deque
from threading import Lock

from werkzeug.wrappers import Response


class SecurityHeaders:
    def __init__(self, app, noindex=False):
        self.app = app
        self.noindex = noindex

    def __call__(self, environ, start_response):
        def secured(status, headers, exc_info=None):
            extra = {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "X-Frame-Options": "DENY",
                "Referrer-Policy": "no-referrer",
                "Strict-Transport-Security": "max-age=31536000",
                "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
                "Content-Security-Policy": "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
            }
            if self.noindex:
                extra["X-Robots-Tag"] = "noindex, nofollow"
            existing = {key.lower() for key in extra}
            headers = [(k, v) for k, v in headers if k.lower() not in existing]
            return start_response(status, headers + list(extra.items()), exc_info)

        return self.app(environ, secured)


class PreviewGate:
    def __init__(self, app, password, limit=12, window=60, clock=time.monotonic):
        if not re.fullmatch(r"[0-9a-f]{48}", password or ""):
            raise ValueError("PREVIEW_PASSWORD must be 48 lowercase hex characters")
        self.app = app
        self.secured_app = SecurityHeaders(self._dispatch, noindex=True)
        self.expected = ("preview:" + password).encode("ascii")
        self.limit, self.window, self.clock = limit, window, clock
        self.attempts = deque()
        self.lock = Lock()

    def authorized(self, environ):
        header = environ.get("HTTP_AUTHORIZATION", "")
        if len(header) > 512:
            return False
        scheme, _, token = header.partition(" ")
        if scheme.lower() != "basic":
            return False
        try:
            credentials = base64.b64decode(token, validate=True)
        except (ValueError, binascii.Error):
            return False
        return hmac.compare_digest(credentials, self.expected)

    def allow_attempt(self):
        with self.lock:
            now = self.clock()
            while self.attempts and self.attempts[0] <= now - self.window:
                self.attempts.popleft()
            if len(self.attempts) >= self.limit:
                return False
            self.attempts.append(now)
            return True

    def __call__(self, environ, start_response):
        return self.secured_app(environ, start_response)

    def _dispatch(self, environ, start_response):
        path = environ.get("PATH_INFO", "")
        method = environ.get("REQUEST_METHOD", "GET")

        health = path == "/api/health" and method in {"GET", "HEAD"}
        if not health and not self.authorized(environ):
            return Response("StageReady private preview", status=401,
                            headers={"WWW-Authenticate": 'Basic realm="StageReady preview", charset="UTF-8"'},
                            mimetype="text/plain")(environ, start_response)
        if method == "POST" and path in {"/api/auth/login", "/api/auth/register"}:
            if not self.allow_attempt():
                return Response('{"error":"Too many authentication attempts. Try again in a minute."}',
                                status=429, mimetype="application/json",
                                headers={"Retry-After": str(self.window)})(environ, start_response)
        return self.app(environ, start_response)


def production_boundary(app):
    """Default to private preview. Explicit public mode requires live settings."""
    from turnstile import configuration

    mode = os.environ.get("STAGEREADY_ACCESS_MODE", "preview")
    config = configuration()
    if mode == "preview":
        return PreviewGate(app, os.environ.get("PREVIEW_PASSWORD"))
    if mode != "public":
        raise RuntimeError("STAGEREADY_ACCESS_MODE must be preview or public")
    if config is None:
        raise RuntimeError("Public mode requires Turnstile")
    site, secret, _ = config
    if re.fullmatch(r"[123]x0{10,}[A-Za-z0-9]*", site) or re.fullmatch(r"[123]x0{10,}[A-Za-z0-9]*", secret):
        raise RuntimeError("Public mode requires non-test Turnstile credentials")
    sender = os.environ.get("EMAIL_FROM", "").strip()
    if not os.environ.get("RESEND_API_KEY", "").strip() or not sender or "resend.dev" in sender.lower():
        raise RuntimeError("Public mode requires configured production email")
    return SecurityHeaders(app)
