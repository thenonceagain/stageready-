
from datetime import date

from flask import Blueprint, g, jsonify, request
from database import get_db_connection


performance_bp = Blueprint(
    "performances",
    __name__,
    url_prefix="/api/performances"
)


def init_performance_db():
    connection = get_db_connection()

    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS performances (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                location TEXT NOT NULL DEFAULT '',
                performed_on TEXT NOT NULL,
                duration_seconds INTEGER NOT NULL
                    CHECK (duration_seconds > 0),
                earnings_cents INTEGER NOT NULL DEFAULT 0
                    CHECK (earnings_cents >= 0),
                songs_performed TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
                    DEFAULT CURRENT_TIMESTAMP
            );

            CREATE INDEX IF NOT EXISTS idx_performance_date
                ON performances(performed_on);
        """)

        connection.commit()

    finally:
        connection.close()


# Validate performance information
def validate_performance(data):

    if not isinstance(data, dict):
        return "Invalid request data"

    name = data.get("name")

    if not isinstance(name, str) or not name.strip():
        return "A performance name is required"

    text_fields = {
        "name": 120,
        "location": 200,
        "songs_performed": 10000,
        "notes": 10000
    }

    for field, limit in text_fields.items():
        value = data.get(field, "")

        if not isinstance(value, str):
            return f"{field} must be text"

        if len(value) > limit:
            return f"{field} is too long"

    duration = data.get("duration_seconds")

    if type(duration) is not int or not 1 <= duration <= 86400:
        return "Duration must be between 1 second and 24 hours"

    earnings = data.get("earnings_cents", 0)

    if type(earnings) is not int or not 0 <= earnings <= 100000000:
        return "Invalid earnings amount"

    performed_on = data.get("performed_on")

    try:
        parsed_date = date.fromisoformat(performed_on)

        if parsed_date.isoformat() != performed_on:
            return "Use the date format YYYY-MM-DD"

    except (ValueError, TypeError):
        return "A valid performance date is required"

    return None


# Retrieve performance history
@performance_bp.route("", methods=["GET"])
def get_performances():

    connection = get_db_connection()

    try:
        rows = connection.execute("""
            SELECT * FROM performances
            WHERE user_id = ?
            ORDER BY performed_on DESC, id DESC
        """, (g.user_id,)).fetchall()

        return jsonify([
            dict(row) for row in rows
        ]), 200

    finally:
        connection.close()


# Save a performance
@performance_bp.route("", methods=["POST"])
def create_performance():

    data = request.get_json(silent=True)

    error = validate_performance(data)

    if error:
        return jsonify({"error": error}), 400

    connection = get_db_connection()

    try:
        with connection:

            cursor = connection.execute("""
                INSERT INTO performances (
                    name,
                    location,
                    performed_on,
                    duration_seconds,
                    earnings_cents,
                    songs_performed,
                    notes,
                    user_id
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
            """, (
                data["name"].strip(),
                data.get("location", "").strip(),
                data["performed_on"],
                data["duration_seconds"],
                data.get("earnings_cents", 0),
                data.get("songs_performed", "").strip(),
                data.get("notes", "").strip(),
                g.user_id
            ))

            performance_id = cursor.fetchone()["id"]

            row = connection.execute("""
                SELECT * FROM performances
                WHERE id = ? AND user_id = ?
            """, (performance_id, g.user_id)).fetchone()

        return jsonify(dict(row)), 201

    finally:
        connection.close()


# Delete a performance
@performance_bp.route(
    "/<int:performance_id>",
    methods=["DELETE"]
)
def delete_performance(performance_id):

    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            DELETE FROM performances
            WHERE id = ? AND user_id = ?
        """, (performance_id, g.user_id))

        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({
                "error": "Performance not found"
            }), 404

        return jsonify({
            "message": "Performance deleted"
        }), 200

    finally:
        connection.close()
