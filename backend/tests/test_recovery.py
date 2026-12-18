import email_recovery
from database import get_db_connection

PASSWORD = 'test-only-long-password'
NEW = 'new-test-only-long-password'


def register(client, name='alice'):
    assert client.post('/api/auth/register', json={'username': name, 'password': PASSWORD}).status_code == 201


def verified(client, monkeypatch):
    sent = []
    monkeypatch.setattr(email_recovery, 'send_code', lambda *args: sent.append(args))
    register(client)
    assert client.post('/api/auth/recovery-email/request', json={'email': 'alice@example.com', 'password': PASSWORD}).status_code == 200
    assert client.get('/api/auth/recovery-email').json == {'email': None}
    code = sent[-1][2]
    assert client.post('/api/auth/recovery-email/confirm', json={'code': code}).status_code == 200
    assert client.post('/api/auth/recovery-email/confirm', json={'code': code}).status_code == 400
    assert client.get('/api/auth/recovery-email').json == {'email': 'alice@example.com'}
    return sent


def test_verify_email(raw_client, monkeypatch):
    verified(raw_client, monkeypatch)


def test_verification_requires_password(raw_client, monkeypatch):
    register(raw_client)
    monkeypatch.setattr(email_recovery, 'send_code', lambda *args: (_ for _ in ()).throw(AssertionError('unexpected mail')))
    assert raw_client.post('/api/auth/recovery-email/request', json={'email': 'alice@example.com', 'password': NEW}).status_code == 403


def test_reset_revokes_sessions_and_consumes_code(raw_client, monkeypatch):
    sent = verified(raw_client, monkeypatch)
    from auth import COOKIE
    from app import app
    other = app.test_client()
    other.set_cookie(COOKIE, raw_client.get_cookie(COOKIE, path='/api').value, path='/api')
    assert other.get('/api/songs').status_code == 200
    assert raw_client.post('/api/auth/forgot-password', json={'username': 'alice'}).status_code == 200
    code = sent[-1][2]
    assert sent[-1][:2] == ('alice@example.com', 'reset')
    db = get_db_connection()
    try:
        assert db.execute("SELECT digest FROM recovery_codes WHERE purpose = 'reset'").fetchone()['digest'] != code
    finally:
        db.close()
    payload = {'username': 'alice', 'code': code, 'password': NEW}
    assert raw_client.post('/api/auth/reset-password', json=payload).status_code == 200
    assert other.get('/api/songs').status_code == 401
    assert raw_client.post('/api/auth/reset-password', json=payload).status_code == 400
    assert raw_client.post('/api/auth/login', json={'username': 'alice', 'password': PASSWORD}).status_code == 401
    assert raw_client.post('/api/auth/login', json={'username': 'alice', 'password': NEW}).status_code == 200


def test_reset_unknown_generic(raw_client, monkeypatch):
    sent = []
    monkeypatch.setattr(email_recovery, 'send_code', lambda *args: sent.append(args))
    register(raw_client)
    a = raw_client.post('/api/auth/forgot-password', json={'username': 'alice'})
    b = raw_client.post('/api/auth/forgot-password', json={'username': 'unknown'})
    assert a.status_code == b.status_code == 200 and a.json == b.json and sent == []


def test_expired_code(raw_client, monkeypatch):
    sent = verified(raw_client, monkeypatch)
    assert raw_client.post('/api/auth/forgot-password', json={'username': 'alice'}).status_code == 200
    db = get_db_connection()
    try:
        db.execute('UPDATE recovery_codes SET expires_at = 0')
        db.commit()
    finally:
        db.close()
    assert raw_client.post('/api/auth/reset-password', json={'username': 'alice', 'code': sent[-1][2], 'password': NEW}).status_code == 400


def test_forgot_password_queues_both_names_without_sending_inline(raw_client, monkeypatch):
    verified(raw_client, monkeypatch)
    jobs = []
    monkeypatch.setattr(email_recovery, 'enqueue_reset', lambda name: jobs.append(name) or True)
    a = raw_client.post('/api/auth/forgot-password', json={'username': 'alice'})
    b = raw_client.post('/api/auth/forgot-password', json={'username': 'unknown'})
    assert a.status_code == b.status_code == 200 and a.json == b.json
    assert jobs == ['alice', 'unknown']


def test_recovery_queue_busy_returns_generic_error(raw_client, monkeypatch):
    monkeypatch.setattr(email_recovery, 'enqueue_reset', lambda name: False)
    a = raw_client.post('/api/auth/forgot-password', json={'username': 'alice'})
    b = raw_client.post('/api/auth/forgot-password', json={'username': 'unknown'})
    assert a.status_code == b.status_code == 503 and a.json == b.json
