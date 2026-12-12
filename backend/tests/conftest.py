
import pytest
import database


@pytest.fixture
def client(tmp_path, monkeypatch):

    # Redirect all database operations to a temporary database.
    test_database = tmp_path / "test_stageready.db"

    monkeypatch.setattr(
        database,
        "DB_PATH",
        test_database
    )

    # Import Flask only after redirecting the database.
    from app import app
    from setlist_database import init_setlist_db
    from practice import init_practice_db
    from performance import init_performance_db

    database.init_db()
    init_setlist_db()
    init_practice_db()
    init_performance_db()

    monkeypatch.setitem(
        app.config,
        "TESTING",
        True
    )

    with app.test_client() as test_client:
        yield test_client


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
