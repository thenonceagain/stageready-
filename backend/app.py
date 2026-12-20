
from flask import Flask, jsonify, request
from auth import init_auth_db, install_auth

from database import (
    init_db,
    get_db_connection,
    insert_song,
    get_all_songs,
    get_song_by_id,
    update_song_fields,
    delete_song_by_id
)

from setlist_database import init_setlist_db
from setlist_routes import setlist_bp

from practice import init_practice_db, practice_bp
from performance import init_performance_db, performance_bp


# Initialize Flask

app = Flask(__name__)

install_auth(app)


# Register API Blueprints

app.register_blueprint(setlist_bp)
app.register_blueprint(practice_bp)
app.register_blueprint(performance_bp)


# Supported song fields

SONG_FIELDS = {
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


# Convert SQLite values to API values

def serialize_song(song):

    result = dict(song)
    result["ready"] = bool(result["ready"])

    return result


# Validate song information

def validate_song(data):

    if not isinstance(data, dict):
        return "Invalid request data"

    unknown_fields = set(data.keys()) - SONG_FIELDS

    if unknown_fields:
        return (
            "Unknown fields: "
            + ", ".join(sorted(unknown_fields))
        )

    for field in ["title", "artist"]:

        if field in data:

            value = data[field]

            if not isinstance(value, str) or not value.strip():
                return f"{field} cannot be empty"

    if "ready" in data:

        if type(data["ready"]) is not bool:
            return "Ready must be true or false"

    text_fields = {
        "musical_key": 30,
        "tuning": 60,
        "chords": 2000,
        "notes": 10000
    }

    for field, limit in text_fields.items():

        if field in data:

            value = data[field]

            if not isinstance(value, str):
                return f"{field} must be text"

            if len(value) > limit:
                return f"{field} exceeds maximum length"

    if "duration_seconds" in data:

        duration = data["duration_seconds"]

        if (
            type(duration) is not int
            or not 0 <= duration <= 86400
        ):
            return "Invalid song duration"

    if "capo" in data:

        capo = data["capo"]

        if (
            type(capo) is not int
            or not 0 <= capo <= 24
        ):
            return "Capo must be between 0 and 24"

    return None


# Home endpoint

@app.route("/", methods=["GET"])
def home():

    return jsonify({
        "application": "StageReady API",
        "version": "1.0.1",
        "status": "running"
    })


# Health endpoint

@app.route("/api/health", methods=["GET"])
def health():
    try:
        connection = get_db_connection()
        try:
            connection.execute("SELECT 1").fetchone()
        finally:
            connection.close()
    except Exception:
        app.logger.exception("Database health check failed")
        return jsonify(status="unhealthy"), 503
    return jsonify(status="healthy"), 200


# Retrieve all songs

@app.route("/api/songs", methods=["GET"])
def get_songs():

    songs = get_all_songs()

    return jsonify([
        serialize_song(song)
        for song in songs
    ]), 200


# Retrieve an individual song

@app.route("/api/songs/<int:song_id>", methods=["GET"])
def get_song(song_id):

    song = get_song_by_id(song_id)

    if song is None:
        return jsonify({
            "error": "Song not found"
        }), 404

    return jsonify(serialize_song(song)), 200


# Create a song

@app.route("/api/songs", methods=["POST"])
def add_song():

    data = request.get_json(silent=True)

    error = validate_song(data)

    if error:
        return jsonify({
            "error": error
        }), 400

    if not data.get("title") or not data.get("artist"):
        return jsonify({
            "error": "Title and artist are required"
        }), 400

    if set(data.keys()) - {"title", "artist"}:
        return jsonify({
            "error": "Create the song before editing its extended details"
        }), 400

    song_id = insert_song(
        data["title"].strip(),
        data["artist"].strip()
    )

    song = get_song_by_id(song_id)

    return jsonify(serialize_song(song)), 201


# Update a song

@app.route("/api/songs/<int:song_id>", methods=["PATCH"])
def update_song(song_id):

    data = request.get_json(silent=True)

    error = validate_song(data)

    if error:
        return jsonify({
            "error": error
        }), 400

    if not data:
        return jsonify({
            "error": "No song updates provided"
        }), 400

    existing_song = get_song_by_id(song_id)

    if existing_song is None:
        return jsonify({
            "error": "Song not found"
        }), 404

    # Clean text fields

    cleaned_data = {
        field: value.strip()
        if isinstance(value, str)
        else value

        for field, value in data.items()
    }

    # Update all supported song fields

    update_song_fields(
        song_id,
        cleaned_data
    )

    updated_song = get_song_by_id(song_id)

    if updated_song is None:
        return jsonify({
            "error": "Song not found"
        }), 404

    return jsonify(
        serialize_song(updated_song)
    ), 200


# Delete a song

@app.route("/api/songs/<int:song_id>", methods=["DELETE"])
def delete_song(song_id):

    deleted = delete_song_by_id(song_id)

    if not deleted:
        return jsonify({
            "error": "Song not found"
        }), 404

    return jsonify({
        "message": "Song deleted successfully"
    }), 200


# Initialize all database tables

init_db()
init_setlist_db()
init_practice_db()
init_performance_db()
init_auth_db()

import os
if os.getenv("STAGEREADY_LOCAL_MUSIC") == "1":
    import local_recordings
    if local_recordings.enabled():
        local_recordings.initialize()
        app.register_blueprint(local_recordings.recordings)


# Start Flask development server

if __name__ == "__main__":

    app.run(
        debug=True,
        port=5001
    )
