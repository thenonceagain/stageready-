import hashlib
import os
import re
import secrets
import time

import click
from flask import Blueprint, g, jsonify, request
from werkzeug.security import generate_password_hash, check_password_hash

from database import get_db_connection
from db_connection import INTEGRITY_ERRORS

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")
COOKIE = "stageready_session"
TTL = 7 * 24 * 60 * 60
OWNED_TABLES = ("songs", "setlists", "practice_sessions", "performances")
USERNAME = re.compile(r"[a-z0-9_]{3,32}")
TOKEN = re.compile(r"[A-Za-z0-9_-]{43}")
DUMMY_HASH = generate_password_hash(secrets.token_urlsafe(24), method="scrypt")


def init_auth_db():
    connection = get_db_connection()
    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS auth_sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at BIGINT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_auth_expiry ON auth_sessions(expires_at);
        """)
        # Existing records remain unowned until an operator explicitly claims them.
        for table in OWNED_TABLES:
            if os.environ.get("DATABASE_URL"):
                rows = connection.execute("""
                    SELECT column_name FROM information_schema.columns
                    WHERE table_schema = current_schema() AND table_name = ?
                """, (table,)).fetchall()
                columns = {row["column_name"] for row in rows}
            else:
                columns = {row["name"] for row in connection.execute(
                    f"PRAGMA table_info({table})").fetchall()}
            if "user_id" not in columns:
                connection.execute(f"ALTER TABLE {table} ADD COLUMN user_id INTEGER REFERENCES users(id)")
            connection.execute(f"CREATE INDEX IF NOT EXISTS idx_{table}_owner ON {table}(user_id)")
        connection.commit()
    finally:
        connection.close()


def token_hash():
    token = request.cookies.get(COOKIE, "")
    if not TOKEN.fullmatch(token):
        return None
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def read_user():
    digest = token_hash()
    if digest is None:
        return None
    connection = get_db_connection()
    try:
        row = connection.execute("""
            SELECT users.id, users.username FROM auth_sessions
            JOIN users ON users.id = auth_sessions.user_id
            WHERE token_hash = ? AND expires_at > ?
        """, (digest, int(time.time()))).fetchone()
        return dict(row) if row else None
    finally:
        connection.close()


def credentials():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return None, None
    username = data.get("username")
    password = data.get("password")
    if not isinstance(username, str) or not isinstance(password, str):
        return None, None
    username = username.strip().lower()
    if not USERNAME.fullmatch(username) or not 12 <= len(password) <= 128:
        return None, None
    # Reject invalid Unicode and bound hashing input.
    try:
        if len(password.encode("utf-8")) > 512:
            return None, None
    except UnicodeError:
        return None, None
    return username, password


def new_session(connection, user, status):
    token = secrets.token_urlsafe(32)
    digest = hashlib.sha256(token.encode("ascii")).hexdigest()
    old_digest = token_hash()
    if old_digest:
        connection.execute("DELETE FROM auth_sessions WHERE token_hash = ?", (old_digest,))
    connection.execute("DELETE FROM auth_sessions WHERE expires_at <= ?", (int(time.time()),))
    connection.execute("INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                       (digest, user["id"], int(time.time()) + TTL))
    connection.commit()
    response = jsonify(user={"id": user["id"], "username": user["username"]})
    response.status_code = status
    response.set_cookie(COOKIE, token, max_age=TTL, httponly=True,
                        secure=os.environ.get("SESSION_COOKIE_SECURE") == "1",
                        samesite="Lax", path="/api")
    return response


@auth_bp.post("/register")
def register():
    username, password = credentials()
    if username is None:
        return jsonify(error="Use a 3–32 character username (letters, numbers, underscores) and a 12–128 character password."), 400
    password_hash = generate_password_hash(password, method="scrypt")
    connection = get_db_connection()
    try:
        row = connection.execute("""
            INSERT INTO users (username, password_hash) VALUES (?, ?) RETURNING id
        """, (username, password_hash)).fetchone()
        return new_session(connection, {"id": row["id"], "username": username}, 201)
    except INTEGRITY_ERRORS:
        connection.rollback()
        return jsonify(error="That username is unavailable."), 409
    finally:
        connection.close()


@auth_bp.post("/login")
def login():
    username, password = credentials()
    if username is None:
        return jsonify(error="Invalid username or password."), 401
    connection = get_db_connection()
    try:
        row = connection.execute("SELECT id, username, password_hash FROM users WHERE username = ?", (username,)).fetchone()
        valid = check_password_hash(row["password_hash"] if row else DUMMY_HASH, password)
        if not row or not valid:
            return jsonify(error="Invalid username or password."), 401
        return new_session(connection, row, 200)
    finally:
        connection.close()


@auth_bp.get("/session")
def session_info():
    return jsonify(user=g.user)


@auth_bp.post("/logout")
def logout():
    digest = token_hash()
    if digest:
        connection = get_db_connection()
        try:
            connection.execute("DELETE FROM auth_sessions WHERE token_hash = ?", (digest,))
            connection.commit()
        finally:
            connection.close()
    response = jsonify(message="Signed out")
    response.delete_cookie(COOKIE, path="/api", httponly=True, samesite="Lax",
                           secure=os.environ.get("SESSION_COOKIE_SECURE") == "1")
    return response


def install_auth(app):
    app.register_blueprint(auth_bp)
    app.config["MAX_CONTENT_LENGTH"] = 256 * 1024

    @app.before_request
    def protect_api():
        if not request.path.startswith("/api/"):
            return None
        # All browser requests are same-origin (Vite proxy or Nginx).
        # Cross-origin HTML forms cannot set this custom header, and CORS is disabled.
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            if request.headers.get("X-StageReady-Request") != "1" or request.headers.get("Sec-Fetch-Site") == "cross-site":
                return jsonify(error="Invalid request origin."), 403
        if request.endpoint in {"health", "auth.register", "auth.login"}:
            return None
        g.user = read_user()
        if request.endpoint in {"auth.session_info", "auth.logout"}:
            return None
        if g.user is None:
            return jsonify(error="Please sign in."), 401
        g.user_id = g.user["id"]
        return None

    @app.after_request
    def prevent_private_caching(response):
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.cli.command("claim-legacy")
    @click.argument("username")
    @click.confirmation_option(prompt="Assign all unowned legacy records in this database to this account?")
    def claim_legacy(username):
        # Operator-only CLI, never exposed as an HTTP route.
        connection = get_db_connection()
        try:
            user = connection.execute("SELECT id FROM users WHERE username = ?", (username.strip().lower(),)).fetchone()
            if user is None:
                raise click.ClickException("Account not found. Register it first.")
            counts = {}
            with connection:
                for table in OWNED_TABLES:
                    cursor = connection.execute(f"UPDATE {table} SET user_id = ? WHERE user_id IS NULL", (user["id"],))
                    counts[table] = cursor.rowcount
            for table, count in counts.items():
                click.echo(f"{table}: {count} claimed")
        finally:
            connection.close()
