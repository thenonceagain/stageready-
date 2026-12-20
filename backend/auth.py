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
from rate_limit import init_rate_limits, consume_limits
from email_recovery import init_recovery, register_routes
from turnstile import configuration, require_challenge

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


    init_rate_limits()
    init_recovery()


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
    if os.environ.get("STAGEREADY_ACCESS_MODE") == "public":
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or body.get("launch_acknowledged") is not True:
            return jsonify(error="Confirm eligibility and read the privacy notice and terms."), 400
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
        cursor = connection.execute("UPDATE users SET password_hash = password_hash WHERE id = ? AND password_hash = ?",
                                    (row["id"], row["password_hash"]))
        if cursor.rowcount != 1:
            connection.rollback()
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


def limited(limits):
    allowed, retry = consume_limits(limits)
    if not allowed:
        response = jsonify(error="Too many attempts. Please try again later.")
        response.headers["Retry-After"] = str(retry)
        return response, 429
    return None


def auth_attempt_limit():
    data = request.get_json(silent=True)
    username = data.get("username") if isinstance(data, dict) else None
    if not isinstance(username, str) or not USERNAME.fullmatch(username.strip().lower()):
        username = "invalid"
    else:
        username = username.strip().lower()
    return limited([
        ("auth-global", 60, 60),
        ("auth-name:" + username, 12, 600),
    ])


def valid_password(value):
    if not isinstance(value, str) or not 12 <= len(value) <= 128:
        return False
    try:
        return len(value.encode("utf-8")) <= 512
    except UnicodeError:
        return False


@auth_bp.get("/export")
def export_account():
    connection = get_db_connection()
    try:
        # Every query is scoped to the authenticated user. Never export hashes,
        # session tokens or records belonging to other accounts.
        email = connection.execute("SELECT email FROM recovery_emails WHERE user_id = ?", (g.user_id,)).fetchone()
        result = {"account": {**g.user, "recovery_email": email["email"] if email else None}, "format_version": 1}
        for table in OWNED_TABLES:
            rows = connection.execute(
                f"SELECT * FROM {table} WHERE user_id = ? ORDER BY id",
                (g.user_id,)
            ).fetchall()
            result[table] = [dict(row) for row in rows]
        links = connection.execute("""
            SELECT ss.setlist_id, ss.song_id, ss.position
            FROM setlist_songs ss
            JOIN setlists s ON s.id = ss.setlist_id
            JOIN songs song ON song.id = ss.song_id
            WHERE s.user_id = ? AND song.user_id = ?
            ORDER BY ss.setlist_id, ss.position
        """, (g.user_id, g.user_id)).fetchall()
        if not os.getenv("DATABASE_URL") and connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='local_recordings'").fetchone():
            from local_recordings import metadata
            result["recordings"] = metadata(connection, g.user_id)
        result["setlist_songs"] = [dict(row) for row in links]
        return jsonify(result)
    finally:
        connection.close()


@auth_bp.post("/change-password")
def change_password():
    denied = limited([("account-sensitive:" + str(g.user_id), 10, 600)])
    if denied is not None:
        return denied
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Invalid request data."), 400
    old, new = data.get("current_password"), data.get("new_password")
    if not valid_password(old) or not valid_password(new) or old == new:
        return jsonify(error="Use a different new password with 12–128 characters."), 400
    connection = get_db_connection()
    try:
        row = connection.execute("SELECT password_hash FROM users WHERE id = ?", (g.user_id,)).fetchone()
        if not row or not check_password_hash(row["password_hash"], old):
            return jsonify(error="Current password is incorrect."), 403
        # Conditional update avoids two simultaneous changes using the same old hash.
        cursor = connection.execute("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?",
                                    (generate_password_hash(new, method="scrypt"), g.user_id, row["password_hash"]))
        if cursor.rowcount != 1:
            connection.rollback()
            return jsonify(error="Account changed. Please retry."), 409
        connection.execute("DELETE FROM auth_sessions WHERE user_id = ?", (g.user_id,))
        return new_session(connection, g.user, 200)
    finally:
        connection.close()


@auth_bp.post("/delete-account")
def delete_account():
    denied = limited([("account-sensitive:" + str(g.user_id), 10, 600)])
    if denied is not None:
        return denied
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or data.get("confirm_username") != g.user["username"] or not valid_password(data.get("password")):
        return jsonify(error="Enter your username and current password to confirm deletion."), 400
    connection = get_db_connection()
    try:
        with connection:
            row = connection.execute("SELECT password_hash FROM users WHERE id = ?", (g.user_id,)).fetchone()
            if not row or not check_password_hash(row["password_hash"], data["password"]):
                return jsonify(error="Current password is incorrect."), 403
            # Acquire the user row's write lock and guard against a concurrent password change.
            cursor = connection.execute("UPDATE users SET password_hash = password_hash WHERE id = ? AND password_hash = ?",
                                        (g.user_id, row["password_hash"]))
            if cursor.rowcount != 1:
                return jsonify(error="Account changed. Please retry."), 409
            for table in ("practice_sessions", "setlists", "performances", "songs"):
                connection.execute(f"DELETE FROM {table} WHERE user_id = ?", (g.user_id,))
            connection.execute("DELETE FROM users WHERE id = ?", (g.user_id,))
        response = jsonify(message="Account deleted")
        response.delete_cookie(COOKIE, path="/api", httponly=True, samesite="Lax",
                               secure=os.environ.get("SESSION_COOKIE_SECURE") == "1")
        return response
    finally:
        connection.close()


@auth_bp.get("/challenge-config")
def challenge_config():
    try:
        config = configuration()
    except RuntimeError:
        return jsonify(error="Security verification is unavailable. Try again later."), 503
    return jsonify(site_key=config[0] if config else None)


def install_auth(app):
    register_routes(auth_bp)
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
        actions = {
            "auth.register": "register", "auth.login": "login",
            "auth.forgot_password": "forgot_password",
            "auth.reset_password": "reset_password",
        }
        if request.method == "POST" and request.endpoint in actions:
            denied = require_challenge(actions[request.endpoint], limited)
            if denied is not None:
                return denied
        if request.endpoint in {"auth.register", "auth.login"}:
            return auth_attempt_limit()
        if request.endpoint in {"health", "auth.forgot_password", "auth.reset_password", "auth.challenge_config"}:
            return None
        g.user = read_user()
        if request.endpoint in {"auth.session_info", "auth.logout"}:
            return None
        if g.user is None:
            return jsonify(error="Please sign in."), 401
        g.user_id = g.user["id"]
        if request.endpoint == "auth.request_email" and request.method == "POST":
            return require_challenge("recovery_email", limited)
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
