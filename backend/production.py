"""Cloud entry point: serve React and Flask together, behind HTTPS at the host."""
import os
from pathlib import Path
from flask import abort, send_from_directory
from preview_gate import PreviewGate

if not os.environ.get("DATABASE_URL"):
    raise RuntimeError("Cloud deployment requires DATABASE_URL")
if os.environ.get("SESSION_COOKIE_SECURE") != "1":
    raise RuntimeError("Cloud deployment requires SESSION_COOKIE_SECURE=1")

# app.py initializes the database; the preview deliberately uses one worker.
from app import app

DIST = Path(__file__).parent / "web"
if not (DIST / "index.html").is_file():
    raise RuntimeError("Missing compiled React application")

app.debug = False

def index():
    return send_from_directory(DIST, "index.html")

# Replace the existing API home page with the built React app.
app.view_functions["home"] = index

@app.get("/<path:filename>")
def frontend_file(filename):
    if filename == "api" or filename.startswith("api/"):
        abort(404)
    return send_from_directory(DIST, filename)

application = PreviewGate(app, os.environ.get("PREVIEW_PASSWORD"))
