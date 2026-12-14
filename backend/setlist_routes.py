
from db_connection import INTEGRITY_ERRORS

from flask import Blueprint, jsonify, request

from setlist_database import (
    get_all_setlists,
    get_setlist_by_id,
    create_setlist,
    update_setlist,
    replace_setlist_songs,
    delete_setlist
)


setlist_bp = Blueprint(
    "setlists",
    __name__,
    url_prefix="/api/setlists"
)


# Validate setlist information
def validate_setlist(data):
    if not isinstance(data, dict):
        return "Invalid request data"

    name = data.get("name")
    target = data.get("target_minutes", 30)

    if not isinstance(name, str) or not name.strip():
        return "A setlist name is required"

    if len(name.strip()) > 120:
        return "Setlist name is too long"

    if type(target) is not int or not 1 <= target <= 1440:
        return "Target must be between 1 and 1440 minutes"

    return None


# GET all setlists
@setlist_bp.route("", methods=["GET"])
def list_setlists():
    return jsonify(get_all_setlists()), 200


# GET one setlist
@setlist_bp.route("/<int:setlist_id>", methods=["GET"])
def retrieve_setlist(setlist_id):
    setlist = get_setlist_by_id(setlist_id)

    if setlist is None:
        return jsonify({
            "error": "Setlist not found"
        }), 404

    return jsonify(setlist), 200


# POST a new setlist
@setlist_bp.route("", methods=["POST"])
def add_setlist():
    data = request.get_json(silent=True)

    error = validate_setlist(data)

    if error:
        return jsonify({"error": error}), 400

    setlist_id = create_setlist(
        data["name"].strip(),
        data.get("target_minutes", 30)
    )

    return jsonify(
        get_setlist_by_id(setlist_id)
    ), 201


# PATCH setlist information
@setlist_bp.route("/<int:setlist_id>", methods=["PATCH"])
def edit_setlist(setlist_id):
    existing = get_setlist_by_id(setlist_id)

    if existing is None:
        return jsonify({
            "error": "Setlist not found"
        }), 404

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data"
        }), 400

    merged_data = {
        "name": data.get("name", existing["name"]),
        "target_minutes": data.get(
            "target_minutes",
            existing["target_minutes"]
        )
    }

    error = validate_setlist(merged_data)

    if error:
        return jsonify({"error": error}), 400

    update_setlist(
        setlist_id,
        merged_data["name"].strip(),
        merged_data["target_minutes"]
    )

    return jsonify(
        get_setlist_by_id(setlist_id)
    ), 200


# PUT the complete ordered song list
@setlist_bp.route(
    "/<int:setlist_id>/songs",
    methods=["PUT"]
)
def save_setlist_songs(setlist_id):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data"
        }), 400

    song_ids = data.get("song_ids")

    if not isinstance(song_ids, list):
        return jsonify({
            "error": "song_ids must be a list"
        }), 400

    if any(
        type(song_id) is not int or song_id <= 0
        for song_id in song_ids
    ):
        return jsonify({
            "error": "Invalid song ID"
        }), 400

    try:
        updated = replace_setlist_songs(
            setlist_id,
            song_ids
        )

    except INTEGRITY_ERRORS + (ValueError,):
        return jsonify({
            "error": "One or more songs do not exist"
        }), 400

    if not updated:
        return jsonify({
            "error": "Setlist not found"
        }), 404

    return jsonify(
        get_setlist_by_id(setlist_id)
    ), 200


# DELETE a setlist
@setlist_bp.route("/<int:setlist_id>", methods=["DELETE"])
def remove_setlist(setlist_id):
    deleted = delete_setlist(setlist_id)

    if deleted == 0:
        return jsonify({
            "error": "Setlist not found"
        }), 404

    return jsonify({
        "message": "Setlist deleted"
    }), 200
