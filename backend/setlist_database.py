
from database import get_db_connection


# Initialize setlist tables
def init_setlist_db():
    connection = get_db_connection()

    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS setlists (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                target_minutes INTEGER NOT NULL DEFAULT 30,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS setlist_songs (
                setlist_id INTEGER NOT NULL,
                song_id INTEGER NOT NULL,
                position INTEGER NOT NULL,

                PRIMARY KEY (setlist_id, position),

                FOREIGN KEY (setlist_id)
                    REFERENCES setlists(id)
                    ON DELETE CASCADE,

                FOREIGN KEY (song_id)
                    REFERENCES songs(id)
                    ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_setlist_song
                ON setlist_songs(song_id);
        """)

        connection.commit()

    finally:
        connection.close()


# Retrieve all setlists
def get_all_setlists():
    connection = get_db_connection()

    try:
        rows = connection.execute("""
            SELECT
                setlists.*,
                COUNT(songs.id) AS song_count,
                COALESCE(
                    SUM(songs.duration_seconds), 0
                ) AS total_duration
            FROM setlists
            LEFT JOIN setlist_songs
                ON setlists.id = setlist_songs.setlist_id
            LEFT JOIN songs
                ON setlist_songs.song_id = songs.id
            GROUP BY setlists.id
            ORDER BY setlists.id DESC
        """).fetchall()

        return [dict(row) for row in rows]

    finally:
        connection.close()


# Retrieve one setlist
def get_setlist_by_id(setlist_id):
    connection = get_db_connection()

    try:
        row = connection.execute("""
            SELECT * FROM setlists
            WHERE id = ?
        """, (setlist_id,)).fetchone()

        if row is None:
            return None

        setlist = dict(row)

        songs = connection.execute("""
            SELECT songs.*, setlist_songs.position
            FROM setlist_songs
            JOIN songs
                ON songs.id = setlist_songs.song_id
            WHERE setlist_songs.setlist_id = ?
            ORDER BY setlist_songs.position
        """, (setlist_id,)).fetchall()

        setlist["songs"] = []

        for row in songs:
            song = dict(row)
            song["ready"] = bool(song["ready"])
            setlist["songs"].append(song)

        setlist["song_count"] = len(setlist["songs"])

        setlist["total_duration"] = sum(
            song["duration_seconds"]
            for song in setlist["songs"]
        )

        return setlist

    finally:
        connection.close()


# Create a setlist
def create_setlist(name, target_minutes):
    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            INSERT INTO setlists (name, target_minutes)
            VALUES (?, ?)
            RETURNING id
        """, (name, target_minutes))

        setlist_id = cursor.fetchone()["id"]

        connection.commit()

        return setlist_id

    finally:
        connection.close()


# Update a setlist
def update_setlist(setlist_id, name, target_minutes):
    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            UPDATE setlists
            SET name = ?, target_minutes = ?
            WHERE id = ?
        """, (name, target_minutes, setlist_id))

        connection.commit()

        return cursor.rowcount

    finally:
        connection.close()


# Save songs in performance order
def replace_setlist_songs(setlist_id, song_ids):
    connection = get_db_connection()

    try:
        with connection:

            existing = connection.execute("""
                SELECT id FROM setlists
                WHERE id = ?
            """, (setlist_id,)).fetchone()

            if existing is None:
                return False

            connection.execute("""
                DELETE FROM setlist_songs
                WHERE setlist_id = ?
            """, (setlist_id,))

            connection.executemany("""
                INSERT INTO setlist_songs (
                    setlist_id,
                    song_id,
                    position
                )
                VALUES (?, ?, ?)
            """, [
                (setlist_id, song_id, position)
                for position, song_id in enumerate(song_ids)
            ])

        return True

    finally:
        connection.close()


# Delete a setlist
def delete_setlist(setlist_id):
    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            DELETE FROM setlists
            WHERE id = ?
        """, (setlist_id,))

        connection.commit()

        return cursor.rowcount

    finally:
        connection.close()
