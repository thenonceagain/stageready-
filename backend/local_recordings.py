"""Opt-in SQLite demo only. Keep audio out of the production database."""
import os
from contextlib import closing
from io import BytesIO

from flask import Blueprint, g, jsonify, request, send_file
from database import get_db_connection

recordings = Blueprint("local_recordings", __name__, url_prefix="/api/recordings")
LIMIT = 50 * 1024 * 1024
FIELDS = "id, title, artist, song_id, kind, created_at, length(audio) AS size"


def enabled():
    return (os.getenv("STAGEREADY_LOCAL_MUSIC") == "1"
            and not os.getenv("DATABASE_URL") and not os.getenv("RENDER")
            and not os.getenv("STAGEREADY_ACCESS_MODE"))


def initialize():
    with closing(get_db_connection()) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS local_recordings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            song_id INTEGER REFERENCES songs(id) ON DELETE SET NULL,
            title TEXT NOT NULL, artist TEXT NOT NULL, kind TEXT NOT NULL,
            audio BLOB NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )""")
        db.execute("CREATE INDEX IF NOT EXISTS recordings_owner ON local_recordings(user_id)")


def metadata(db, owner):
    return [dict(row) for row in db.execute(
        f"SELECT {FIELDS} FROM local_recordings WHERE user_id = ? ORDER BY id DESC",
        (owner,)).fetchall()]


@recordings.get("")
def listing():
    with closing(get_db_connection()) as db:
        return jsonify(metadata(db, g.user_id))


@recordings.post("")
def save():
    request.max_content_length = LIMIT + 65536
    if request.mimetype != "multipart/form-data":
        return jsonify(error="Choose an MP3 or WAV."), 400
    upload = request.files.get("audio")
    title = request.form.get("title", "").strip()
    artist = request.form.get("artist", "").strip()
    song = request.form.get("song_id", "")
    if not upload or not (1 <= len(title) <= 160 and 1 <= len(artist) <= 160):
        return jsonify(error="Choose audio and enter a title and artist (1–160 characters)."), 400
    if song and (not song.isascii() or not song.isdigit() or len(song) > 18):
        return jsonify(error="Invalid repertoire song."), 400
    data = upload.read(LIMIT + 1)
    if len(data) > LIMIT:
        return jsonify(error="Maximum recording size is 50 MiB."), 413
    name = (upload.filename or "").lower()
    if name.endswith(".wav") and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        kind = "wav"
    elif name.endswith(".mp3") and len(data) > 4 and (
            data.startswith(b"ID3") or (data[0] == 255 and data[1] & 0xe6 == 0xe2)):
        kind = "mp3"
    else:
        return jsonify(error="Check the file format. Choose an MP3 or WAV."), 400
    with closing(get_db_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        if song and not db.execute("SELECT 1 FROM songs WHERE id = ? AND user_id = ?",
                                   (int(song), g.user_id)).fetchone():
            return jsonify(error="Repertoire song no longer available."), 404
        row = db.execute("""INSERT INTO local_recordings
            (user_id, song_id, title, artist, kind, audio) VALUES (?, ?, ?, ?, ?, ?)""",
            (g.user_id, int(song) if song else None, title, artist, kind, data))
        result = db.execute(f"SELECT {FIELDS} FROM local_recordings WHERE id = ? AND user_id = ?",
                            (row.lastrowid, g.user_id)).fetchone()
        return jsonify(dict(result)), 201


@recordings.get("/<int:recording_id>")
def play(recording_id):
    with closing(get_db_connection()) as db:
        row = db.execute("SELECT kind, audio FROM local_recordings WHERE id = ? AND user_id = ?",
                         (recording_id, g.user_id)).fetchone()
    if not row:
        return jsonify(error="Recording not found."), 404
    response = send_file(BytesIO(row["audio"]), conditional=True,
                         mimetype="audio/wav" if row["kind"] == "wav" else "audio/mpeg",
                         download_name=f"recording-{recording_id}.{row['kind']}")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'; sandbox"
    return response


@recordings.delete("/<int:recording_id>")
def remove(recording_id):
    with closing(get_db_connection()) as db, db:
        deleted = db.execute("DELETE FROM local_recordings WHERE id = ? AND user_id = ?",
                             (recording_id, g.user_id))
        if not deleted.rowcount:
            return jsonify(error="Recording not found."), 404
    return jsonify(message="Recording deleted")
