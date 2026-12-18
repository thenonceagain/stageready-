from werkzeug.test import Client
from werkzeug.wrappers import Response

from preview_gate import PreviewGate, SecurityHeaders

def test_public_registration_requires_acknowledgement(raw_client, monkeypatch):
    monkeypatch.setenv("STAGEREADY_ACCESS_MODE", "public")
    data = {"username": "launch_musician", "password": "test-only-long-password"}
    assert raw_client.post("/api/auth/register", json=data).status_code == 400
    data["launch_acknowledged"] = "true"
    assert raw_client.post("/api/auth/register", json=data).status_code == 400
    data["launch_acknowledged"] = True
    assert raw_client.post("/api/auth/register", json=data).status_code == 201
    # Recovery enrollment remains optional.
    assert raw_client.get("/api/auth/recovery-email").json["email"] is None
    assert raw_client.get("/api/songs").status_code == 200


def test_preview_only_noindex():
    def app(environ, start_response):
        return Response("OK")(environ, start_response)
    preview = Client(PreviewGate(app, "a" * 48), Response)
    assert preview.get("/").headers["X-Robots-Tag"] == "noindex, nofollow"
    assert "X-Robots-Tag" not in Client(SecurityHeaders(app), Response).get("/").headers


def test_recovery_queue_is_bounded_and_releases_slots(monkeypatch):
    from threading import BoundedSemaphore
    import email_recovery
    pending = []

    class FakeExecutor:
        def submit(self, call):
            pending.append(call)

    monkeypatch.setattr(email_recovery, "_reset_executor", FakeExecutor())
    monkeypatch.setattr(email_recovery, "_reset_slots", BoundedSemaphore(8))

    def fail(_):
        raise RuntimeError("private data must not be logged")

    monkeypatch.setattr(email_recovery, "process_reset", fail)
    for _ in range(8):
        assert email_recovery.enqueue_reset("test_user") is True
    assert email_recovery.enqueue_reset("overflow") is False
    pending.pop(0)()
    assert email_recovery.enqueue_reset("new_request") is True
