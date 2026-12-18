"""Verified recovery addresses and single-use recovery codes."""
import hashlib
import json
import logging
import os
import re
import secrets
import time
from concurrent.futures import ThreadPoolExecutor
from threading import BoundedSemaphore
from urllib.request import Request, urlopen
from flask import g, jsonify, request, current_app
from werkzeug.security import check_password_hash, generate_password_hash
from database import get_db_connection
from db_connection import INTEGRITY_ERRORS

EMAIL = re.compile(r"[a-z0-9.!#$%&'*+/=^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+", re.ASCII)
CODE = re.compile(r"[A-Za-z0-9_-]{43}")
TTL = 15 * 60
# Queued usernames only; recovery codes are generated inside the worker.
# A bounded queue holds at most eight running or pending tasks per process.
_reset_slots = BoundedSemaphore(8)
_reset_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="recovery")
_logger = logging.getLogger(__name__)



def init_recovery():
    db = get_db_connection()
    try:
        db.executescript('''
            CREATE TABLE IF NOT EXISTS recovery_emails (
                user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                email TEXT NOT NULL UNIQUE
            );
            CREATE TABLE IF NOT EXISTS recovery_codes (
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                purpose TEXT NOT NULL,
                email TEXT NOT NULL,
                digest TEXT NOT NULL UNIQUE,
                password_version TEXT NOT NULL,
                expires_at BIGINT NOT NULL,
                PRIMARY KEY (user_id, purpose)
            );
            CREATE INDEX IF NOT EXISTS idx_recovery_expiry ON recovery_codes(expires_at);
        ''')
        db.commit()
    finally:
        db.close()


def digest(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def normalize_email(value):
    if not isinstance(value, str):
        return None
    value = value.strip().lower()
    return value if len(value) <= 254 and EMAIL.fullmatch(value) else None


def send_code(email, purpose, code):
    key = os.environ.get('RESEND_API_KEY')
    if not key:
        raise RuntimeError('Email delivery is not configured')
    sender = os.environ.get('EMAIL_FROM', 'StageReady <onboarding@resend.dev>')
    subject = 'Verify your StageReady recovery email' if purpose == 'verify' else 'Reset your StageReady password'
    body = f'{subject}\n\nCopy this code into StageReady:\n\n{code}\n\nIt expires in 15 minutes and can only be used once. If you did not request this, ignore this email. Never share the code.'
    req = Request('https://api.resend.com/emails', data=json.dumps({'from': sender, 'to': [email], 'subject': subject, 'text': body}).encode(), headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'User-Agent': 'StageReady/1.0'}, method='POST')
    with urlopen(req, timeout=8) as response:
        if not 200 <= response.status < 300:
            raise RuntimeError('Email delivery failed')


def data():
    value = request.get_json(silent=True)
    return value if isinstance(value, dict) else {}


def issue(db, user, purpose, email):
    now = int(time.time())
    code = secrets.token_urlsafe(32)
    db.execute('DELETE FROM recovery_codes WHERE expires_at <= ?', (now,))
    db.execute('''INSERT INTO recovery_codes (user_id, purpose, email, digest, password_version, expires_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (user_id, purpose) DO UPDATE SET email = excluded.email, digest = excluded.digest,
        password_version = excluded.password_version, expires_at = excluded.expires_at''',
        (user['id'], purpose, email, digest(code), digest(user['password_hash']), now + TTL))
    db.commit()
    return code


def lock_user(db, user):
    return db.execute('UPDATE users SET password_hash = password_hash WHERE id = ? AND password_hash = ?', (user['id'], user['password_hash'])).rowcount == 1


def get_user(db, user_id):
    return db.execute('SELECT id, password_hash FROM users WHERE id = ?', (user_id,)).fetchone()


def consume(db, user, purpose, code):
    if not isinstance(code, str) or not CODE.fullmatch(code):
        return None
    return db.execute('''DELETE FROM recovery_codes WHERE user_id = ? AND purpose = ? AND digest = ?
        AND password_version = ? AND expires_at > ? RETURNING email''',
        (user['id'], purpose, digest(code), digest(user['password_hash']), int(time.time()))).fetchone()


def process_reset(username):
    # Run lookup, code issuance, and network delivery off the response path.
    db = get_db_connection()
    try:
        user = db.execute('''SELECT users.id, users.password_hash, recovery_emails.email FROM users
            JOIN recovery_emails ON recovery_emails.user_id = users.id WHERE users.username = ?''', (username,)).fetchone()
        if not user or not lock_user(db, user):
            return
        row = db.execute('SELECT email FROM recovery_emails WHERE user_id = ?', (user['id'],)).fetchone()
        if not row:
            return
        email = row['email']
        code = issue(db, user, 'reset', email)
    finally:
        db.close()
    send_code(email, 'reset', code)


def enqueue_reset(username):
    if not _reset_slots.acquire(blocking=False):
        return False

    def run():
        try:
            process_reset(username)
        except Exception:
            _logger.warning('Password recovery task failed')
        finally:
            _reset_slots.release()

    try:
        _reset_executor.submit(run)
    except RuntimeError:
        _reset_slots.release()
        return False
    return True


def register_routes(bp):
    # Imported lazily to avoid circular imports during blueprint setup.
    from auth import limited, valid_password, USERNAME, COOKIE

    def mail_budget(scope, recipient=None):
        limits = [('mail-global-minute', 8, 60), ('mail-global-day', 80, 86400), (scope, 3, 3600)]
        if recipient:
            limits.append(('verify-recipient:' + recipient, 3, 3600))
        return limited(limits)

    @bp.get('/recovery-email')
    def recovery_email():
        db = get_db_connection()
        try:
            row = db.execute('SELECT email FROM recovery_emails WHERE user_id = ?', (g.user_id,)).fetchone()
            return jsonify(email=row['email'] if row else None)
        finally:
            db.close()

    @bp.post('/recovery-email/request')
    def request_email():
        denied = limited([('account-sensitive:' + str(g.user_id), 10, 600)])
        if denied is not None:
            return denied
        body = data()
        email, password = normalize_email(body.get('email')), body.get('password')
        if email is None or not valid_password(password):
            return jsonify(error='Enter a valid email and your current password.'), 400
        db = get_db_connection()
        try:
            user = get_user(db, g.user_id)
            if not user or not check_password_hash(user['password_hash'], password):
                return jsonify(error='Current password is incorrect.'), 403
            # Consume limits before taking a write lock on the separate DB connection.
            db.close()
            db = None
            denied = mail_budget('verify-user:' + str(g.user_id), email)
            if denied is not None:
                return denied
            db = get_db_connection()
            if not lock_user(db, user):
                return jsonify(error='Account changed. Please retry.'), 409
            code = issue(db, user, 'verify', email)
        finally:
            if db is not None:
                db.close()
        try:
            send_code(email, 'verify', code)
        except Exception:
            current_app.logger.warning('Recovery verification email delivery failed')
            return jsonify(error='Email could not be sent. Check your address or try later.'), 503
        return jsonify(message='Check your inbox for the verification code.')

    @bp.post('/recovery-email/confirm')
    def confirm_email():
        denied = limited([('verify-code:' + str(g.user_id), 10, 900)])
        if denied is not None:
            return denied
        db = get_db_connection()
        try:
            with db:
                user = get_user(db, g.user_id)
                if not user or not lock_user(db, user):
                    return jsonify(error='Account changed. Please retry.'), 409
                row = consume(db, user, 'verify', data().get('code'))
                if not row:
                    return jsonify(error='Invalid or expired code.'), 400
                db.execute('''INSERT INTO recovery_emails (user_id, email) VALUES (?, ?)
                    ON CONFLICT (user_id) DO UPDATE SET email = excluded.email''', (g.user_id, row['email']))
                db.execute("DELETE FROM recovery_codes WHERE user_id = ? AND purpose = 'reset'", (g.user_id,))
            return jsonify(email=row['email'])
        except INTEGRITY_ERRORS:
            db.rollback()
            return jsonify(error='That recovery address is unavailable.'), 409
        finally:
            db.close()

    @bp.post('/forgot-password')
    def forgot_password():
        username = data().get('username')
        username = username.strip().lower() if isinstance(username, str) else ''
        if not USERNAME.fullmatch(username):
            username = 'invalid'
        denied = mail_budget('reset-name:' + username)
        if denied is not None:
            return denied
        generic = 'If that account has a verified recovery email, a code will be sent.'
        if not enqueue_reset(username):
            return jsonify(error='Recovery is temporarily busy. Please try again later.'), 503
        return jsonify(message=generic)

    @bp.post('/reset-password')
    def reset_password():
        body = data()
        username = body.get('username')
        username = username.strip().lower() if isinstance(username, str) else ''
        denied = limited([('reset-global', 40, 60), ('reset-code:' + (username if USERNAME.fullmatch(username) else 'invalid'), 10, 900)])
        if denied is not None:
            return denied
        if not USERNAME.fullmatch(username) or not valid_password(body.get('password')) or not isinstance(body.get('code'), str) or not CODE.fullmatch(body['code']):
            return jsonify(error='Enter your username, recovery code and a new password of at least 12 characters.'), 400
        db = get_db_connection()
        try:
            with db:
                user = db.execute('SELECT id, password_hash FROM users WHERE username = ?', (username,)).fetchone()
                if not user or not lock_user(db, user):
                    return jsonify(error='Invalid or expired code.'), 400
                row = consume(db, user, 'reset', body['code'])
                if not row:
                    return jsonify(error='Invalid or expired code.'), 400
                db.execute('UPDATE users SET password_hash = ? WHERE id = ?', (generate_password_hash(body['password'], method='scrypt'), user['id']))
                db.execute('DELETE FROM recovery_codes WHERE user_id = ?', (user['id'],))
                db.execute('DELETE FROM auth_sessions WHERE user_id = ?', (user['id'],))
            response = jsonify(message='Password reset. Sign in with your new password.')
            response.delete_cookie(COOKIE, path='/api', httponly=True, samesite='Lax', secure=os.environ.get('SESSION_COOKIE_SECURE') == '1')
            return response
        finally:
            db.close()
