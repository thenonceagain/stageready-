import base64
import pytest
from werkzeug.test import Client
from werkzeug.wrappers import Response
from preview_gate import PreviewGate, SecurityHeaders

PASSWORD = "a" * 48
AUTH = {"Authorization": "Basic " + base64.b64encode(("preview:" + PASSWORD).encode()).decode()}


def fake_app(environ, start_response):
    return Response("upstream OK")(environ, start_response)


def test_requires_valid_secret():
    with pytest.raises(ValueError):
        PreviewGate(fake_app, "weak")


@pytest.mark.parametrize("path", ["/", "/assets/index.js", "/api/songs", "/api/auth/session"])
def test_gate_blocks_unauthorized_requests(path):
    client = Client(PreviewGate(fake_app, PASSWORD), Response)
    response = client.get(path)
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"].startswith("Basic")
    assert client.get(path, headers=AUTH).status_code == 200


def test_health_public_and_malformed_credentials_rejected():
    client = Client(PreviewGate(fake_app, PASSWORD), Response)
    assert client.get("/api/health").status_code == 200
    assert client.post("/api/health").status_code == 401
    assert client.get("/", headers={"Authorization": "Basic ???"}).status_code == 401


def test_security_headers():
    response = Client(PreviewGate(fake_app, PASSWORD), Response).get("/", headers=AUTH)
    assert response.headers["Cache-Control"] == "no-store"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "microphone=(self)" in response.headers["Permissions-Policy"]
    assert "frame-ancestors 'none'" in response.headers["Content-Security-Policy"]


def test_auth_budget_and_recovery():
    now = [0]
    client = Client(PreviewGate(fake_app, PASSWORD, limit=2, clock=lambda: now[0]), Response)
    assert client.post("/api/auth/login", headers=AUTH).status_code == 200
    assert client.post("/api/auth/register", headers=AUTH).status_code == 200
    response = client.post("/api/auth/login", headers=AUTH)
    assert response.status_code == 429
    assert response.headers["Retry-After"] == "60"
    assert client.get("/api/health").status_code == 200
    now[0] = 61
    assert client.post("/api/auth/login", headers=AUTH).status_code == 200


def test_security_headers_without_preview_password():
    response = Client(SecurityHeaders(fake_app), Response).get("/")
    assert response.status_code == 200
    assert "WWW-Authenticate" not in response.headers
    assert response.headers["Cache-Control"] == "no-store"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["Strict-Transport-Security"] == "max-age=31536000"
    assert "frame-ancestors 'none'" in response.headers["Content-Security-Policy"]
    assert "microphone=(self)" in response.headers["Permissions-Policy"]


def test_preview_denial_keeps_security_headers():
    response = Client(PreviewGate(fake_app, PASSWORD), Response).get("/")
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"].startswith("Basic")
    assert "Content-Security-Policy" in response.headers
    assert response.headers["Cache-Control"] == "no-store"
