import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "stageready.db"


def get_db_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS songs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            artist TEXT NOT NULL,
            ready INTEGER NOT NULL DEFAULT 0
        )
    """)

    connection.commit()
    connection.close()


def insert_song(title, artist, ready=False):
    connection = get_db_connection()

    cursor = connection.execute("""
        INSERT INTO songs (title, artist, ready)
        VALUES (?, ?, ?)
    """, (title, artist, int(ready)))

    connection.commit()
    song_id = cursor.lastrowid
    connection.close()

    return song_id

def get_all_songs():
    connection = get_db_connection()

    rows = connection.execute("""
        SELECT * FROM songs
        ORDER BY id
    """).fetchall()

    connection.close()

    return [dict(row) for row in rows]

def get_song_by_id(song_id):
    connection = get_db_connection()

    row = connection.execute("""
        SELECT * FROM songs
        WHERE id = ?
    """, (song_id,)).fetchone()

    connection.close()

    if row is None:
        return None

    return dict(row)

def update_song_ready(song_id, ready):
    connection = get_db_connection()

    cursor = connection.execute("""
        UPDATE songs
        SET ready = ?
        WHERE id = ?
    """, (int(ready), song_id))

    connection.commit()
    updated = cursor.rowcount
    connection.close()

    return updated

def delete_song_by_id(song_id):
    connection = get_db_connection()

    cursor = connection.execute("""
        DELETE FROM songs
        WHERE id = ?
    """, (song_id,))

    connection.commit()
    deleted = cursor.rowcount
    connection.close()

    return deleted

def update_song_details(song_id, title, artist):
    connection = get_db_connection()

    cursor = connection.execute("""
        UPDATE songs
        SET title = ?, artist = ?
        WHERE id = ?
    """, (title, artist, song_id))

    connection.commit()
    updated = cursor.rowcount
    connection.close()

    return updated