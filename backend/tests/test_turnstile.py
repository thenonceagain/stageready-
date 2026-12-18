import pytest
from werkzeug.test import Client
from werkzeug.wrappers import Response
import turnstile
import email_recovery
from preview_gate import production_boundary

HOST = "stageready.example.com"
PASSWORD = "test-only-long-password"
PATHS = [
    ("register", "register"), ("login", "login"),
    ("forgot-password", "forgot_password"), ("reset-password", "reset_password"),
]


def configured(monkeypatch):
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "test-site-key")
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "test-secret-key")
    monkeypatch.setenv("TURNSTILE_HOSTNAME", HOST)


def accepted(action):
    return {"success": True, "hostname": HOST, "action": action}


def test_config_is_public_but_secret_is_not(raw_client, monkeypatch):
    assert raw_client.get("/api/auth/challenge-config").json == {"site_key": None}
    configured(monkeypatch)
    assert raw_client.get("/api/auth/challenge-config").json == {"site_key": "test-site-key"}


@pytest.mark.parametrize("path,action", PATHS)
def test_missing_challenge_rejected(raw_client, monkeypatch, path, action):
    configured(monkeypatch)
    calls = []
    monkeypatch.setattr(turnstile, "siteverify", lambda *args: calls.append(args))
    for token in (None, "", "a" * 2049, 123):
        res = raw_client.post("/api/auth/" + path, json={"turnstile_token": token})
        assert res.status_code == 400
    assert not calls


@pytest.mark.parametrize("result", [
    {"success": False, "error-codes": ["timeout-or-duplicate"]},
    {"success": True, "hostname": "wrong.example.com", "action": "register"},
    {"success": True, "hostname": HOST, "action": "login"},
    {"success": "true", "hostname": HOST, "action": "register"},
])
def test_invalid_provider_response(raw_client, monkeypatch, result):
    configured(monkeypatch)
    monkeypatch.setattr(turnstile, "siteverify", lambda *_: result)
    response = raw_client.post("/api/auth/register", json={
        "username": "musician", "password": PASSWORD, "turnstile_token": "invalid"})
    assert response.status_code == 400
    assert raw_client.get("/api/auth/session").json["user"] is None


def test_good_challenge_and_atomic_replay_rejection(raw_client, monkeypatch):
    configured(monkeypatch)
    calls = []
    def verify(token, secret):
        calls.append((token, secret))
        return accepted("register")
    monkeypatch.setattr(turnstile, "siteverify", verify)
    payload = {"username": "musician", "password": PASSWORD, "turnstile_token": "valid-once"}
    assert raw_client.post("/api/auth/register", json=payload).status_code == 201
    assert calls == [("valid-once", "test-secret-key")]
    # Simulate the provider erroneously returning success twice.
    payload["username"] = "second_musician"
    assert raw_client.post("/api/auth/register", json=payload).status_code == 400
    assert len(calls) == 2


def test_provider_outage_fails_closed(raw_client, monkeypatch):
    configured(monkeypatch)
    def offline(*_):
        raise OSError("private upstream detail")
    monkeypatch.setattr(turnstile, "siteverify", offline)
    response = raw_client.post("/api/auth/login", json={"turnstile_token": "x"})
    assert response.status_code == 503
    assert b"private upstream detail" not in response.data


def test_partial_configuration_fails_closed(raw_client, monkeypatch):
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "only-site-key")
    assert raw_client.get("/api/auth/challenge-config").status_code == 503
    assert raw_client.post("/api/auth/login", json={}).status_code == 503


def test_recovery_enrollment_requires_challenge_and_auth(client, monkeypatch):
    configured(monkeypatch)
    sent = []
    monkeypatch.setattr(email_recovery, "send_code", lambda *args: sent.append(args))
    body = {"email": "user@example.com", "password": PASSWORD}
    assert client.post("/api/auth/recovery-email/request", json=body).status_code == 400
    assert not sent
    monkeypatch.setattr(turnstile, "siteverify", lambda *_: accepted("recovery_email"))
    body["turnstile_token"] = "recovery-pass"
    assert client.post("/api/auth/recovery-email/request", json=body).status_code == 200
    assert len(sent) == 1
    assert client.post("/api/auth/logout").status_code == 200
    assert client.post("/api/auth/recovery-email/request", json=body).status_code == 401


def test_recovery_recipient_budget_across_accounts(raw_client, monkeypatch):
    import rate_limit
    consume = rate_limit.consume_limits
    monkeypatch.setattr("auth.consume_limits", lambda limits: consume(limits, now=1700000000))
    sent = []
    monkeypatch.setattr(email_recovery, "send_code", lambda *args: sent.append(args))
    for n in range(4):
        raw_client.post("/api/auth/logout")
        assert raw_client.post("/api/auth/register", json={
            "username": f"test_user_{n}", "password": PASSWORD}).status_code == 201
        result = raw_client.post("/api/auth/recovery-email/request", json={
            "email": "same@example.com", "password": PASSWORD})
        assert result.status_code == (200 if n < 3 else 429)
    assert len(sent) == 3


def fake_app(environ, start_response):
    return Response("OK")(environ, start_response)


def test_boundary_defaults_to_preview_and_requires_settings(raw_client, monkeypatch):
    monkeypatch.delenv("STAGEREADY_ACCESS_MODE", raising=False)
    monkeypatch.setenv("PREVIEW_PASSWORD", "a" * 48)
    configured(monkeypatch)
    preview = Client(production_boundary(fake_app), Response)
    assert preview.get("/").status_code == 401
    monkeypatch.setenv("STAGEREADY_ACCESS_MODE", "typo")
    with pytest.raises(RuntimeError):
        production_boundary(fake_app)
    monkeypatch.setenv("STAGEREADY_ACCESS_MODE", "public")
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    with pytest.raises(RuntimeError):
        production_boundary(fake_app)
    monkeypatch.setenv("RESEND_API_KEY", "test-key")
    monkeypatch.setenv("EMAIL_FROM", "StageReady <no-reply@example.com>")
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "1x00000000000000000000AA")
    with pytest.raises(RuntimeError):
        production_boundary(fake_app)
    configured(monkeypatch)
    response = Client(production_boundary(fake_app), Response).get("/")
    assert response.status_code == 200
    assert "WWW-Authenticate" not in response.headers
    assert "frame-src https://challenges.cloudflare.com" in response.headers["Content-Security-Policy"]
    monkeypatch.delenv("TURNSTILE_SECRET_KEY")
    with pytest.raises(RuntimeError):
        production_boundary(fake_app)
