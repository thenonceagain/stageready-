
from flask import Flask, jsonify, request
from flask_cors import CORS
from database import (
    init_db,
    insert_song,
    get_all_songs,
    get_song_by_id,
    update_song_ready,
    update_song_details,
    delete_song_by_id
)

app = Flask(__name__)

CORS(app, origins=["http://localhost:5173"])


# Home endpoint
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "StageReady API is running",
        "version": "0.1.0"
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

    for song in songs:
        song["ready"] = bool(song["ready"])

    return jsonify(songs)

# Retrieve a specific song by ID
@app.route("/api/songs/<int:song_id>", methods=["GET"])
def get_song(song_id):
    song = get_song_by_id(song_id)

    if song is None:
        return jsonify({"error": "Song not found"}), 404

    song["ready"] = bool(song["ready"])

    return jsonify(song), 200



# Create a new song
@app.route("/api/songs", methods=["POST"])
def add_song():
    data = request.get_json()

    if not data or not data.get("title") or not data.get("artist"):
        return jsonify({
            "error": "Title and artist are required"
        }), 400

    song_id = insert_song(data["title"], data["artist"])

    new_song = get_song_by_id(song_id)
    new_song["ready"] = bool(new_song["ready"])

    return jsonify(new_song), 201
## Update an existing song
@app.route("/api/songs/<int:song_id>", methods=["PATCH"])
def update_song(song_id):
    data = request.get_json()
    song = get_song_by_id(song_id)

    if song is None:
        return jsonify({"error": "Song not found"}), 404

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request data"}), 400

    if "title" in data or "artist" in data:
        title = data.get("title", song["title"])
        artist = data.get("artist", song["artist"])

        update_song_details(song_id, title, artist)

    if "ready" in data:
        update_song_ready(song_id, data["ready"])

    updated_song = get_song_by_id(song_id)
    updated_song["ready"] = bool(updated_song["ready"])

    return jsonify(updated_song), 200

# Delete an existing song
@app.route("/api/songs/<int:song_id>", methods=["DELETE"])
def delete_song(song_id):
    deleted = delete_song_by_id(song_id)

    if deleted == 0:
        return jsonify({"error": "Song not found"}), 404

    return jsonify({"message": "Song deleted"}), 200


# Start the Flask server
if __name__ == "__main__":
    init_db()
    app.run(debug=True, port=5001)