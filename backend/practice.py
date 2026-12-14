
from db_connection import INTEGRITY_ERRORS
from datetime import datetime, timezone

from flask import Blueprint, g, jsonify, request
from database import get_db_connection


practice_bp = Blueprint(
    "practice",
    __name__,
    url_prefix="/api/practice"
)


# Initialize practice table
def init_practice_db():
    connection = get_db_connection()

    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS practice_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                song_id INTEGER NOT NULL,
                duration_seconds INTEGER NOT NULL
                    CHECK (duration_seconds > 0),
                notes TEXT NOT NULL DEFAULT '',
                practiced_at TEXT NOT NULL,

                FOREIGN KEY (song_id)
                    REFERENCES songs(id)
                    ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_practice_song
                ON practice_sessions(song_id);

            CREATE INDEX IF NOT EXISTS idx_practice_date
                ON practice_sessions(practiced_at);
        """)

        connection.commit()

    finally:
        connection.close()


# Retrieve practice history
@practice_bp.route("", methods=["GET"])
def get_practice_sessions():
    connection = get_db_connection()

    try:
        rows = connection.execute("""
            SELECT
                practice_sessions.*,
                songs.title,
                songs.artist
            FROM practice_sessions
            JOIN songs
                ON songs.id = practice_sessions.song_id AND songs.user_id = practice_sessions.user_id
            WHERE practice_sessions.user_id = ?
            ORDER BY practiced_at DESC, practice_sessions.id DESC
        """, (g.user_id,)).fetchall()

        return jsonify([
            dict(row) for row in rows
        ]), 200

    finally:
        connection.close()


# Save a practice session
@practice_bp.route("", methods=["POST"])
def create_practice_session():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data"
        }), 400

    song_id = data.get("song_id")
    duration = data.get("duration_seconds")
    notes = data.get("notes", "")

    if type(song_id) is not int or song_id <= 0:
        return jsonify({
            "error": "Invalid song ID"
        }), 400

    if type(duration) is not int or not 1 <= duration <= 86400:
        return jsonify({
            "error": "Duration must be between 1 and 86400 seconds"
        }), 400

    if not isinstance(notes, str) or len(notes) > 2000:
        return jsonify({
            "error": "Notes must contain no more than 2000 characters"
        }), 400

    practiced_at = datetime.now(timezone.utc).isoformat()

    connection = get_db_connection()

    try:
        with connection:
            if connection.execute(
                "SELECT id FROM songs WHERE id = ? AND user_id = ?",
                (song_id, g.user_id)
            ).fetchone() is None:
                return jsonify(error="Song not available."), 400

            cursor = connection.execute("""
                INSERT INTO practice_sessions (
                    song_id,
                    duration_seconds,
                    notes,
                    practiced_at,
                    user_id
                )
                VALUES (?, ?, ?, ?, ?)
                RETURNING id
            """, (
                song_id,
                duration,
                notes.strip(),
                practiced_at,
                g.user_id
            ))

            session_id = cursor.fetchone()["id"]

            row = connection.execute("""
                SELECT
                    practice_sessions.*,
                    songs.title,
                    songs.artist
                FROM practice_sessions
                JOIN songs
                    ON songs.id = practice_sessions.song_id AND songs.user_id = practice_sessions.user_id
                WHERE practice_sessions.id = ? AND practice_sessions.user_id = ?
            """, (session_id, g.user_id)).fetchone()

        return jsonify(dict(row)), 201

    except INTEGRITY_ERRORS:
        return jsonify({
            "error": "Unable to save practice session. Check the song ID."
        }), 400

    finally:
        connection.close()


# Delete a practice session
@practice_bp.route("/<int:session_id>", methods=["DELETE"])
def delete_practice_session(session_id):
    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            DELETE FROM practice_sessions
            WHERE id = ? AND user_id = ?
        """, (session_id, g.user_id))

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({
                "error": "Practice session not found"
            }), 404

        return jsonify({
            "message": "Practice session deleted"
        }), 200

    finally:
        connection.close()
