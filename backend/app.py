
from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)

CORS(app, origins=["http://localhost:5173"])

# Song data
songs = [
    {
        "id": 1,
        "title": "Psycho Killer",
        "artist": "Talking Heads",
        "ready": True
    },
    {
        "id": 2,
        "title": "Heaven",
        "artist": "Talking Heads",
        "ready": True
    },
    {
        "id": 3,
        "title": "Dreams",
        "artist": "Fleetwood Mac",
        "ready": False
    }
]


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
    return jsonify(songs)


# Retrieve an individual song
@app.route("/api/songs/<int:song_id>", methods=["GET"])
def get_song(song_id):
    for song in songs:
        if song["id"] == song_id:
            return jsonify(song)

    return jsonify({"error": "Song not found"}), 404


# Create a new song
@app.route("/api/songs", methods=["POST"])
def add_song():
    data = request.get_json()

    if not data or not data.get("title") or not data.get("artist"):
        return jsonify({
            "error": "Title and artist are required"
        }), 400

    new_song = {
        "id": max((song["id"] for song in songs), default=0) + 1,
        "title": data["title"],
        "artist": data["artist"],
        "ready": False
    }

    songs.append(new_song)

    return jsonify(new_song), 201
# Update an existing song
@app.route("/api/songs/<int:song_id>", methods=["PATCH"])
def update_song(song_id):
    data = request.get_json()

    for song in songs:
        if song["id"] == song_id:

            if "title" in data:
                song["title"] = data["title"]

            if "artist" in data:
                song["artist"] = data["artist"]

            if "ready" in data:
                song["ready"] = data["ready"]

            return jsonify(song), 200

    return jsonify({"error": "Song not found"}), 404

# Delete an existing song
@app.route("/api/songs/<int:song_id>", methods=["DELETE"])
def delete_song(song_id):
    for song in songs:
        if song["id"] == song_id:
            songs.remove(song)
            return jsonify({"message": "Song deleted"}), 200

    return jsonify({"error": "Song not found"}), 404


# Start the Flask server
if __name__ == "__main__":
    app.run(debug=True, port=5001)