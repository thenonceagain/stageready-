
import os
import sqlite3
from flask import g
from db_connection import PostgresConnection
from pathlib import Path

DB_PATH = Path(__file__).parent / "stageready.db"


# Database connection
def get_db_connection():
    database_url = os.environ.get('DATABASE_URL')

    if database_url:
        return PostgresConnection(database_url)

    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


# Create the database table
def init_db():
    connection = get_db_connection()

    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS songs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                artist TEXT NOT NULL,
                ready INTEGER NOT NULL DEFAULT 0,
                musical_key TEXT NOT NULL DEFAULT '',
                duration_seconds INTEGER NOT NULL DEFAULT 0,
                tuning TEXT NOT NULL DEFAULT 'Standard',
                capo INTEGER NOT NULL DEFAULT 0,
                chords TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT ''
            )
        """)

        connection.commit()
    finally:
        connection.close()

    if not os.environ.get('DATABASE_URL'):
        migrate_song_details()


# Upgrade existing database tables
def migrate_song_details():
    connection = get_db_connection()

    try:
        columns = connection.execute(
            "PRAGMA table_info(songs)"
        ).fetchall()

        existing_columns = {
            column["name"] for column in columns
        }

        new_columns = {
            "musical_key": "TEXT NOT NULL DEFAULT ''",
            "duration_seconds": "INTEGER NOT NULL DEFAULT 0",
            "tuning": "TEXT NOT NULL DEFAULT 'Standard'",
            "capo": "INTEGER NOT NULL DEFAULT 0",
            "chords": "TEXT NOT NULL DEFAULT ''",
            "notes": "TEXT NOT NULL DEFAULT ''"
        }

        for name, definition in new_columns.items():
            if name not in existing_columns:
                connection.execute(
                    f"ALTER TABLE songs ADD COLUMN {name} {definition}"
                )

        connection.commit()
    finally:
        connection.close()


# Insert a song
def insert_song(title, artist, ready=False):
    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            INSERT INTO songs (title, artist, ready, user_id)
            VALUES (?, ?, ?, ?)
            RETURNING id
        """, (title, artist, int(ready), g.user_id))

        song_id = cursor.fetchone()["id"]

        connection.commit()

        return song_id
    finally:
        connection.close()


# Retrieve all songs
def get_all_songs():
    connection = get_db_connection()

    try:
        rows = connection.execute("""
            SELECT * FROM songs
            WHERE user_id = ?
            ORDER BY id
        """, (g.user_id,)).fetchall()

        return [dict(row) for row in rows]
    finally:
        connection.close()


# Retrieve one song
def get_song_by_id(song_id):
    connection = get_db_connection()

    try:
        row = connection.execute("""
            SELECT * FROM songs
            WHERE id = ? AND user_id = ?
        """, (song_id, g.user_id)).fetchone()

        if row is None:
            return None

        return dict(row)
    finally:
        connection.close()


# Update any supported song fields
def update_song_fields(song_id, changes):
    allowed_fields = {
        "title",
        "artist",
        "ready",
        "musical_key",
        "duration_seconds",
        "tuning",
        "capo",
        "chords",
        "notes"
    }

    fields = []
    values = []

    for field, value in changes.items():
        if field not in allowed_fields:
            raise ValueError("Unsupported song field")

        fields.append(f"{field} = ?")

        if field == "ready":
            value = int(value)

        values.append(value)

    if not fields:
        return 0

    values.extend([song_id, g.user_id])

    connection = get_db_connection()

    try:
        cursor = connection.execute(
            f"""
            UPDATE songs
            SET {", ".join(fields)}
            WHERE id = ? AND user_id = ?
            """,
            values
        )

        connection.commit()

        return cursor.rowcount
    finally:
        connection.close()


# Update readiness
def update_song_ready(song_id, ready):
    return update_song_fields(
        song_id,
        {"ready": ready}
    )


# Update basic song details
def update_song_details(song_id, title, artist):
    return update_song_fields(
        song_id,
        {
            "title": title,
            "artist": artist
        }
    )


# Delete a song
def delete_song_by_id(song_id):
    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            DELETE FROM songs
            WHERE id = ? AND user_id = ?
        """, (song_id, g.user_id))

        connection.commit()

        return cursor.rowcount
    finally:
        connection.close()
