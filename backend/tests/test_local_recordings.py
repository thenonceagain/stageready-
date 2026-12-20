from contextlib import closing
from io import BytesIO
import os
import subprocess
import sys
from pathlib import Path
import wave


def test_local_recordings(tmp_path):
    # Separate app process so route registration cannot affect the normal test suite.
    env = dict(os.environ)
    for key in ("DATABASE_URL", "TEST_DATABASE_URL", "RENDER", "STAGEREADY_ACCESS_MODE",
                "TURNSTILE_SECRET_KEY", "TURNSTILE_SITE_KEY", "TURNSTILE_HOSTNAME"):
        env.pop(key, None)
    env["STAGEREADY_LOCAL_MUSIC"] = "1"
    backend = Path(__file__).resolve().parents[1]
    env["PYTHONPATH"] = str(backend) + os.pathsep + env.get("PYTHONPATH", "")
    subprocess.run([sys.executable, str(Path(__file__).resolve()), str(tmp_path / "test.db")],
                   cwd=backend, env=env, check=True)


if __name__ == "__main__":
    import database
    database.DB_PATH = Path(sys.argv[1])
    from app import app
    import local_recordings
    app.testing = True
    alice, bob = app.test_client(), app.test_client()
    path = "/api/recordings"
    assert alice.get(path).status_code == 401
    password = "testing-long-password"
    for client, username in [(alice, "alice"), (bob, "bob")]:
        client.environ_base["HTTP_X_STAGEREADY_REQUEST"] = "1"
        assert client.post("/api/auth/register", json={
            "username": username, "password": password}).status_code == 201
    song = alice.post("/api/songs", json={"title": "Demo", "artist": "Alice"}).json
    stream = BytesIO()
    with wave.open(stream, "wb") as wav:
        wav.setparams((1, 2, 8000, 0, "NONE", ""))
        wav.writeframes(bytes(300000))
    audio = stream.getvalue()

    def store(client, data=audio):
        return client.post(path, data={"audio": (BytesIO(data), "demo.wav"),
            "title": "Demo", "artist": "Alice", "song_id": str(song["id"])})

    assert store(bob).status_code == 404
    assert store(alice, b"not audio").status_code == 400
    saved = store(alice)
    assert saved.status_code == 201, saved.data
    url = path + "/" + str(saved.json["id"])
    assert alice.get(url).data == audio
    assert alice.get(url, headers={"Range": "bytes=0-3"}).data == b"RIFF"
    assert alice.get(url).headers["Cache-Control"] == "no-store"
    assert alice.get("/api/auth/export").json["recordings"] == [saved.json]
    assert bob.get(path).json == []
    assert bob.get(url).status_code == bob.delete(url).status_code == 404
    assert alice.delete(url, headers={"X-StageReady-Request": "0"}).status_code == 403
    assert alice.post("/api/auth/logout").status_code == 200
    assert alice.get(url).status_code == 401
    assert alice.post("/api/auth/login", json={"username": "alice", "password": password}).status_code == 200
    assert alice.get(path).json == [saved.json]
    assert alice.delete(url).status_code == 200
    assert alice.get(url).status_code == 404
    assert store(alice).status_code == 201
    assert alice.delete("/api/songs/" + str(song["id"])).status_code == 200
    assert alice.get(path).json[0]["song_id"] is None
    assert alice.post("/api/auth/delete-account", json={
        "confirm_username": "alice", "password": password}).status_code == 200
    with closing(database.get_db_connection()) as db:
        assert db.execute("SELECT count(*) FROM local_recordings").fetchone()[0] == 0
    os.environ["DATABASE_URL"] = "unused"
    assert not local_recordings.enabled()
