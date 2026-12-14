"""Database-backed fixed-window limits; shared across processes and restarts."""
import hashlib
import time
from database import get_db_connection


def init_rate_limits():
    connection = get_db_connection()
    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS auth_rate_limits (
                scope TEXT NOT NULL,
                bucket BIGINT NOT NULL,
                expires_at BIGINT NOT NULL,
                attempts INTEGER NOT NULL,
                PRIMARY KEY (scope, bucket)
            );
            CREATE INDEX IF NOT EXISTS idx_rate_expiry ON auth_rate_limits(expires_at);
        """)
        connection.commit()
    finally:
        connection.close()


def consume_limits(limits, now=None):
    """Each entry is (scope, maximum attempts, window seconds).

    One atomic upsert per bucket prevents concurrent lost updates. A denied
    attempt can still consume earlier applicable budgets; they are committed.
    """
    now = int(time.time()) if now is None else int(now)
    connection = get_db_connection()
    allowed = True
    retry_after = 0
    try:
        with connection:
            connection.execute('DELETE FROM auth_rate_limits WHERE expires_at <= ?', (now,))
            for scope, limit, window in limits:
                bucket = now // window
                expiry = (bucket + 1) * window
                digest = hashlib.sha256(scope.encode('utf-8')).hexdigest()
                row = connection.execute("""
                    INSERT INTO auth_rate_limits (scope, bucket, expires_at, attempts)
                    VALUES (?, ?, ?, 1)
                    ON CONFLICT (scope, bucket) DO UPDATE
                    SET attempts = auth_rate_limits.attempts + 1
                    WHERE auth_rate_limits.attempts < ?
                    RETURNING attempts
                """, (digest, bucket, expiry, limit)).fetchone()
                if row is None:
                    allowed = False
                    retry_after = max(retry_after, expiry - now)
                    # Stop after a denied broader budget to avoid creating
                    # unbounded account buckets during global throttling.
                    break
        return allowed, retry_after
    finally:
        connection.close()
