from database import get_db_connection
from rate_limit import consume_limits
from auth import COOKIE

PASSWORD = "test-only-long-password"
NEW_PASSWORD = "different-long-password"
HEADERS = {"X-StageReady-Request": "1"}


def register(client, name):
    response = client.post('/api/auth/register', json={'username': name, 'password': PASSWORD}, headers=HEADERS)
    assert response.status_code == 201


def song(client, title):
    result = client.post('/api/songs', json={'title': title, 'artist': 'Test'}, headers=HEADERS)
    assert result.status_code == 201
    return result.get_json()['id']


def test_persistent_rate_limit(raw_client):
    limits = [('test-scope', 2, 60)]
    assert consume_limits(limits, now=600) == (True, 0)
    assert consume_limits(limits, now=601) == (True, 0)
    assert consume_limits(limits, now=602) == (False, 58)
    assert consume_limits(limits, now=660) == (True, 0)


def test_rate_limit_enforced_on_login(raw_client):
    import time
    # Freeze the limiter clock so the test cannot cross a window boundary.
    from unittest.mock import patch
    now = int(time.time())
    with patch('rate_limit.time.time', return_value=now):
        # Exhaust this account bucket without doing expensive password hashing.
        for _ in range(12):
            consume_limits([('auth-name:alice', 12, 600)])
        response = raw_client.post('/api/auth/login', json={'username': 'alice', 'password': PASSWORD})
        assert response.status_code == 429
        assert int(response.headers['Retry-After']) > 0


def test_account_export_is_private(raw_client):
    from app import app
    register(raw_client, 'alice')
    own = song(raw_client, 'Alice song')
    setlist = raw_client.post('/api/setlists', json={'name': 'Alice set'}).get_json()['id']
    assert raw_client.put(f'/api/setlists/{setlist}/songs', json={'song_ids': [own]}).status_code == 200
    bob = app.test_client()
    register(bob, 'bob')
    song(bob, 'Bob song')
    data = raw_client.get('/api/auth/export').get_json()
    assert data['account']['username'] == 'alice'
    assert [item['title'] for item in data['songs']] == ['Alice song']
    assert data['setlist_songs'] == [{'setlist_id': setlist, 'song_id': own, 'position': 0}]
    assert 'password_hash' not in str(data)
    assert 'token_hash' not in str(data)


def test_account_routes_require_session(raw_client):
    assert raw_client.get('/api/auth/export').status_code == 401
    assert raw_client.post('/api/auth/change-password', json={}).status_code == 401
    assert raw_client.post('/api/auth/delete-account', json={}).status_code == 401


def test_change_password_revokes_sessions(raw_client):
    from app import app
    register(raw_client, 'alice')
    other = app.test_client()
    assert other.post('/api/auth/login', json={'username': 'alice', 'password': PASSWORD}, headers=HEADERS).status_code == 200
    token = other.get_cookie(COOKIE, path='/api').value
    response = raw_client.post('/api/auth/change-password', json={'current_password': PASSWORD, 'new_password': NEW_PASSWORD})
    assert response.status_code == 200
    assert raw_client.get('/api/songs').status_code == 200
    other.set_cookie(COOKIE, token, path='/api')
    assert other.get('/api/songs').status_code == 401
    assert other.post('/api/auth/login', json={'username': 'alice', 'password': PASSWORD}, headers=HEADERS).status_code == 401
    assert other.post('/api/auth/login', json={'username': 'alice', 'password': NEW_PASSWORD}, headers=HEADERS).status_code == 200


def test_delete_requires_password_and_preserves_other_users(raw_client):
    from app import app
    register(raw_client, 'alice')
    own = song(raw_client, 'Alice song')
    setlist = raw_client.post('/api/setlists', json={'name': 'Alice set'}).get_json()['id']
    assert raw_client.put(f'/api/setlists/{setlist}/songs', json={'song_ids': [own]}).status_code == 200
    assert raw_client.post('/api/practice', json={'song_id': own, 'duration_seconds': 60}).status_code == 201
    assert raw_client.post('/api/performances', json={'name': 'Alice gig', 'performed_on': '2026-12-01', 'duration_seconds': 60}).status_code == 201
    with app.test_client() as bob:
        register(bob, 'bob')
        song(bob, 'Bob song')
        assert raw_client.post('/api/auth/delete-account', json={'confirm_username': 'alice', 'password': 'wrong-long-password'}).status_code == 403
        assert raw_client.post('/api/auth/delete-account', json={'confirm_username': 'alice', 'password': PASSWORD}).status_code == 200
        assert raw_client.get('/api/songs').status_code == 401
        assert [item['title'] for item in bob.get('/api/songs').get_json()] == ['Bob song']
        connection = get_db_connection()
        try:
            assert connection.execute('SELECT id FROM users WHERE username = ?', ('alice',)).fetchone() is None
            for table in ('setlists', 'setlist_songs', 'practice_sessions', 'performances'):
                assert connection.execute(f'SELECT COUNT(*) AS n FROM {table}').fetchone()['n'] == 0
        finally:
            connection.close()
