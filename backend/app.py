from practice import init_practice_db, practice_bp
from flask import Flask, jsonify, request
from flask_cors import CORS
from performance import init_performance_db, performance_bp

from database import (
    init_db,
    insert_song,
    get_all_songs,
    get_song_by_id,
    update_song_fields,
    delete_song_by_id
)

from setlist_database import init_setlist_db
from setlist_routes import setlist_bp


# Initialize Flask
app = Flask(__name__)


# Configure CORS
CORS(app, origins=["http://localhost:5173"])


# Register setlist routes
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


# Convert database records into JSON-friendly data
def serialize_song(song):
    result = dict(song)
    result["ready"] = bool(result["ready"])
    return result


# Validate song fields
def validate_song(data):
    if not isinstance(data, dict):
        return "Invalid request data"

    for field in data:
        if field not in SONG_FIELDS:
            return f"Unsupported field: {field}"

    for field in ["title", "artist"]:
        if field in data:
            value = data[field]

            if not isinstance(value, str) or not value.strip():
                return f"A valid {field} is required"

    if "ready" in data:
        if not isinstance(data["ready"], bool):
            return "Ready must be a boolean"

    text_fields = {
        "musical_key": 30,
        "tuning": 60,
        "chords": 2000,
        "notes": 10000
    }

    for field, max_length in text_fields.items():
        if field in data:
            value = data[field]

            if not isinstance(value, str):
                return f"{field} must be text"

            if len(value) > max_length:
                return f"{field} is too long"

    if "duration_seconds" in data:
        duration = data["duration_seconds"]

        if type(duration) is not int or not 0 <= duration <= 86400:
            return "Duration must be between 0 and 86400 seconds"

    if "capo" in data:
        capo = data["capo"]

        if type(capo) is not int or not 0 <= capo <= 24:
            return "Capo must be between 0 and 24"

    return None


# Home endpoint
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "StageReady API is running",
        "version": "0.7.0"
    })


# Health endpoint
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "healthy"
    })


# Retrieve all songs
@app.route("/api/songs", methods=["GET"])
def get_songs():
    songs = get_all_songs()

    return jsonify([
        serialize_song(song)
        for song in songs
    ]), 200


# Retrieve a specific song
@app.route("/api/songs/<int:song_id>", methods=["GET"])
def get_song(song_id):
    song = get_song_by_id(song_id)

    if song is None:
        return jsonify({
            "error": "Song not found"
        }), 404

    return jsonify(serialize_song(song)), 200


# Create a new song
@app.route("/api/songs", methods=["POST"])
def add_song():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data"
        }), 400

    title = data.get("title")
    artist = data.get("artist")

    if not isinstance(title, str) or not title.strip():
        return jsonify({
            "error": "A valid title is required"
        }), 400

    if not isinstance(artist, str) or not artist.strip():
        return jsonify({
            "error": "A valid artist is required"
        }), 400

    if set(data) - {"title", "artist"}:
        return jsonify({
            "error": "Create the song before editing its extended details"
        }), 400

    song_id = insert_song(
        title.strip(),
        artist.strip()
    )

    new_song = get_song_by_id(song_id)

    return jsonify(serialize_song(new_song)), 201


# Update an existing song
@app.route("/api/songs/<int:song_id>", methods=["PATCH"])
def update_song(song_id):
    data = request.get_json(silent=True)

    error = validate_song(data)

    if error:
        return jsonify({
            "error": error
        }), 400

    song = get_song_by_id(song_id)

    if song is None:
        return jsonify({
            "error": "Song not found"
        }), 404

    cleaned_data = {
        field: value.strip() if isinstance(value, str) else value
        for field, value in data.items()
    }

    if cleaned_data:
        updated = update_song_fields(
            song_id,
            cleaned_data
        )

        if updated == 0:
            return jsonify({
                "error": "Song not found"
            }), 404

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

    if deleted == 0:
        return jsonify({
            "error": "Song not found"
        }), 404

    return jsonify({
        "message": "Song deleted"
    }), 200


# Initialize database tables
init_db()
init_setlist_db()
init_practice_db()
init_performance_db()


# Start Flask
if __name__ == "__main__":
    app.run(debug=True, port=5001)
