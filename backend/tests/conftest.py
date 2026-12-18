
import os
from uuid import uuid4

import pytest
import psycopg
from psycopg import sql
from psycopg.conninfo import make_conninfo

import database


def build_client(monkeypatch):

    from app import app
    from auth import init_auth_db
    import email_recovery

    # Keep existing recovery tests deterministic; queue behavior has separate tests.
    def inline_reset(username):
        email_recovery.process_reset(username)
        return True
    monkeypatch.setattr(email_recovery, 'enqueue_reset', inline_reset)
    from setlist_database import init_setlist_db
    from practice import init_practice_db
    from performance import init_performance_db

    database.init_db()
    init_setlist_db()
    init_practice_db()
    init_performance_db()
    init_auth_db()

    monkeypatch.setitem(
        app.config,
        "TESTING",
        True
    )

    test_client = app.test_client()
    test_client.environ_base["HTTP_X_STAGEREADY_REQUEST"] = "1"
    yield test_client


@pytest.fixture
def raw_client(tmp_path, monkeypatch):

    test_url = os.environ.get("TEST_DATABASE_URL")
    monkeypatch.delenv("STAGEREADY_ACCESS_MODE", raising=False)
    # Unit tests must never contact the production challenge provider.
    for key in ("TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "TURNSTILE_HOSTNAME"):
        monkeypatch.delenv(key, raising=False)

    # Never use the regular application database for tests.
    monkeypatch.delenv(
        "DATABASE_URL",
        raising=False
    )

    monkeypatch.setattr(
        database,
        "DB_PATH",
        tmp_path / "test_stageready.db"
    )

    # Default to isolated SQLite testing.
    if not test_url:

        yield from build_client(monkeypatch)
        return

    # Each PostgreSQL test receives its own temporary schema.
    schema = f"test_{uuid4().hex}"

    with psycopg.connect(
        test_url,
        autocommit=True
    ) as admin:

        admin.execute(
            sql.SQL("CREATE SCHEMA {}").format(
                sql.Identifier(schema)
            )
        )

        try:

            isolated_url = make_conninfo(
                test_url,
                options=f"-c search_path={schema}"
            )

            monkeypatch.setenv(
                "DATABASE_URL",
                isolated_url
            )

            yield from build_client(monkeypatch)

        finally:

            admin.execute(
                sql.SQL("DROP SCHEMA {} CASCADE").format(
                    sql.Identifier(schema)
                )
            )


@pytest.fixture
def client(raw_client):
    response = raw_client.post("/api/auth/register", json={
        "username": "test_musician", "password": "test-only-long-password"
    })
    assert response.status_code == 201
    return raw_client


@pytest.fixture
def sample_song(client):

    response = client.post(
        "/api/songs",
        json={
            "title": "Psycho Killer",
            "artist": "Talking Heads"
        }
    )

    assert response.status_code == 201

    return response.get_json()
