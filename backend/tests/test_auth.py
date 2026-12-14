import time
import pytest
from database import get_db_connection

PASSWORD = "test-only-long-password"
HEADERS = {"X-StageReady-Request": "1"}

def register(client, username):
    response = client.post("/api/auth/register", json={"username": username, "password": PASSWORD}, headers=HEADERS)
    assert response.status_code == 201
    return response

@pytest.mark.parametrize("path", ["songs", "setlists", "practice", "performances"])
def test_anonymous_denied(raw_client, path):
    assert raw_client.get(f"/api/{path}").status_code == 401
    assert raw_client.post(f"/api/{path}", json={}).status_code == 401

def test_register_login_logout(raw_client):
    response = register(raw_client, "alice")
    cookie = response.headers["Set-Cookie"]
    assert "HttpOnly" in cookie and "SameSite=Lax" in cookie
    assert response.get_json()["user"]["username"] == "alice"
    assert "password_hash" not in response.get_json()["user"]
    connection = get_db_connection()
    try:
        user = connection.execute("SELECT password_hash FROM users WHERE username = ?", ("alice",)).fetchone()
        assert user["password_hash"].startswith("scrypt:")
        assert PASSWORD not in user["password_hash"]
        digest = connection.execute("SELECT token_hash FROM auth_sessions").fetchone()["token_hash"]
        assert len(digest) == 64
        assert digest not in cookie
    finally:
        connection.close()
    assert raw_client.get("/api/auth/session").get_json()["user"]["username"] == "alice"
    assert raw_client.post("/api/auth/logout").status_code == 200
    assert raw_client.get("/api/auth/session").get_json() == {"user": None}
    assert raw_client.post("/api/auth/login", json={"username": "ALICE", "password": PASSWORD}).status_code == 200
    assert raw_client.get("/api/songs").status_code == 200

def test_invalid_and_duplicate_credentials(raw_client):
    assert raw_client.post("/api/auth/register", json={"username": "bad name", "password": "short"}).status_code == 400
    register(raw_client, "alice")
    assert raw_client.post("/api/auth/register", json={"username": "ALICE", "password": PASSWORD}).status_code == 409
    assert raw_client.post("/api/auth/login", json={"username": "alice", "password": "incorrect-long-password"}).status_code == 401

def test_missing_csrf_header(raw_client):
    register(raw_client, "alice")
    # Use the same cookie jar but override the fixture's default header.
    assert raw_client.post("/api/songs", json={"title": "X", "artist": "Y"}, headers={"X-StageReady-Request": ""}).status_code == 403
    assert raw_client.post("/api/auth/logout", headers={"Sec-Fetch-Site": "cross-site"}).status_code == 403

def test_logout_revokes_copied_token(raw_client):
    from auth import COOKIE
    register(raw_client, "alice")
    token = raw_client.get_cookie(COOKIE, path="/api").value
    assert raw_client.post("/api/auth/logout").status_code == 200
    raw_client.set_cookie(COOKIE, token, path="/api")
    assert raw_client.get("/api/songs").status_code == 401

def test_expired_session(raw_client):
    register(raw_client, "alice")
    connection = get_db_connection()
    try:
        connection.execute("UPDATE auth_sessions SET expires_at = ?", (int(time.time()) - 1,))
        connection.commit()
    finally:
        connection.close()
    assert raw_client.get("/api/songs").status_code == 401

def test_account_isolation(raw_client):
    from app import app
    register(raw_client, "alice")
    song = raw_client.post("/api/songs", json={"title": "Private song", "artist": "Alice"}).get_json()["id"]
    setlist = raw_client.post("/api/setlists", json={"name": "Private set"}).get_json()["id"]
    assert raw_client.put(f"/api/setlists/{setlist}/songs", json={"song_ids": [song]}).status_code == 200
    practice = raw_client.post("/api/practice", json={"song_id": song, "duration_seconds": 60}).get_json()["id"]
    performance = raw_client.post("/api/performances", json={"name": "Private gig", "performed_on": "2026-12-01", "duration_seconds": 60, "earnings_cents": 500}).get_json()["id"]
    with app.test_client() as bob:
        register(bob, "bob")
        for path in ("songs", "setlists", "practice", "performances"):
            assert bob.get(f"/api/{path}").get_json() == []
        for path in (f"songs/{song}", f"setlists/{setlist}"):
            assert bob.get(f"/api/{path}").status_code == 404
        assert bob.patch(f"/api/songs/{song}", json={"title": "Stolen"}, headers=HEADERS).status_code == 404
        assert bob.patch(f"/api/setlists/{setlist}", json={"name": "Stolen"}, headers=HEADERS).status_code == 404
        assert bob.put(f"/api/setlists/{setlist}/songs", json={"song_ids": []}, headers=HEADERS).status_code == 404
        for path in (f"songs/{song}", f"setlists/{setlist}", f"practice/{practice}", f"performances/{performance}"):
            assert bob.delete(f"/api/{path}", headers=HEADERS).status_code == 404
        own_song = bob.post("/api/songs", json={"title": "Bob song", "artist": "Bob"}, headers=HEADERS).get_json()["id"]
        own_set = bob.post("/api/setlists", json={"name": "Bob set"}, headers=HEADERS).get_json()["id"]
        assert bob.put(f"/api/setlists/{own_set}/songs", json={"song_ids": [own_song]}, headers=HEADERS).status_code == 200
        assert bob.put(f"/api/setlists/{own_set}/songs", json={"song_ids": [song]}, headers=HEADERS).status_code == 400
        assert [s["id"] for s in bob.get(f"/api/setlists/{own_set}").get_json()["songs"]] == [own_song]
        assert bob.post("/api/practice", json={"song_id": song, "duration_seconds": 60}, headers=HEADERS).status_code == 400
    assert raw_client.get(f"/api/songs/{song}").get_json()["title"] == "Private song"
    assert raw_client.get(f"/api/setlists/{setlist}").get_json()["song_count"] == 1
    assert len(raw_client.get("/api/practice").get_json()) == 1
    assert len(raw_client.get("/api/performances").get_json()) == 1

def test_legacy_data_requires_operator_claim(raw_client):
    from app import app
    connection = get_db_connection()
    try:
        connection.execute("INSERT INTO songs (title, artist) VALUES (?, ?)", ("Legacy song", "Legacy artist"))
        connection.commit()
    finally:
        connection.close()
    register(raw_client, "alice")
    assert raw_client.get("/api/songs").get_json() == []
    with app.test_client() as bob:
        register(bob, "bob")
        assert bob.get("/api/songs").get_json() == []
    result = app.test_cli_runner().invoke(args=["claim-legacy", "alice", "--yes"])
    assert result.exit_code == 0, result.output
    assert raw_client.get("/api/songs").get_json()[0]["title"] == "Legacy song"
