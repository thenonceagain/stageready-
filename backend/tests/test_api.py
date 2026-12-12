
# SERVER HEALTH

def test_health_endpoint(client):

    response = client.get("/api/health")

    assert response.status_code == 200


# SONG MANAGEMENT

def test_empty_repertoire(client):

    response = client.get("/api/songs")

    assert response.status_code == 200
    assert response.get_json() == []


def test_create_song(client):

    response = client.post(
        "/api/songs",
        json={
            "title": "Heaven",
            "artist": "Talking Heads"
        }
    )

    assert response.status_code == 201

    song = response.get_json()

    assert song["title"] == "Heaven"
    assert song["artist"] == "Talking Heads"
    assert song["ready"] is False


def test_reject_empty_song_title(client):

    response = client.post(
        "/api/songs",
        json={
            "title": "",
            "artist": "Talking Heads"
        }
    )

    assert response.status_code == 400


def test_retrieve_song(client, sample_song):

    song_id = sample_song["id"]

    response = client.get(
        f"/api/songs/{song_id}"
    )

    assert response.status_code == 200
    assert response.get_json()["id"] == song_id


def test_mark_song_ready(client, sample_song):

    song_id = sample_song["id"]

    response = client.patch(
        f"/api/songs/{song_id}",
        json={"ready": True}
    )

    assert response.status_code == 200
    assert response.get_json()["ready"] is True


def test_update_song_details(client, sample_song):

    song_id = sample_song["id"]

    response = client.patch(
        f"/api/songs/{song_id}",
        json={
            "musical_key": "Am",
            "duration_seconds": 250,
            "tuning": "Standard",
            "capo": 0,
            "chords": "Am G F",
            "notes": "Practice the bridge"
        }
    )

    assert response.status_code == 200

    song = response.get_json()

    assert song["musical_key"] == "Am"
    assert song["duration_seconds"] == 250
    assert song["chords"] == "Am G F"


def test_reject_invalid_capo(client, sample_song):

    response = client.patch(
        f"/api/songs/{sample_song['id']}",
        json={"capo": -1}
    )

    assert response.status_code == 400


def test_song_not_found(client):

    response = client.get("/api/songs/999999")

    assert response.status_code == 404


def test_delete_song(client, sample_song):

    song_id = sample_song["id"]

    response = client.delete(
        f"/api/songs/{song_id}"
    )

    assert response.status_code == 200

    response = client.get(
        f"/api/songs/{song_id}"
    )

    assert response.status_code == 404


# SETLIST MANAGEMENT

def test_create_setlist(client):

    response = client.post(
        "/api/setlists",
        json={
            "name": "Saturday Busking",
            "target_minutes": 120
        }
    )

    assert response.status_code == 201

    setlist = response.get_json()

    assert setlist["name"] == "Saturday Busking"
    assert setlist["target_minutes"] == 120
    assert setlist["songs"] == []


def test_setlist_song_order(client, sample_song):

    second_response = client.post(
        "/api/songs",
        json={
            "title": "Heaven",
            "artist": "Talking Heads"
        }
    )

    assert second_response.status_code == 201

    second_song = second_response.get_json()

    response = client.post(
        "/api/setlists",
        json={
            "name": "Test Set",
            "target_minutes": 30
        }
    )

    assert response.status_code == 201

    setlist_id = response.get_json()["id"]

    expected_order = [
        sample_song["id"],
        second_song["id"]
    ]

    response = client.put(
        f"/api/setlists/{setlist_id}/songs",
        json={"song_ids": expected_order}
    )

    assert response.status_code == 200

    actual_order = [
        song["id"]
        for song in response.get_json()["songs"]
    ]

    assert actual_order == expected_order

    # Retrieve the setlist again to verify persistence.
    response = client.get(
        f"/api/setlists/{setlist_id}"
    )

    saved_order = [
        song["id"]
        for song in response.get_json()["songs"]
    ]

    assert saved_order == expected_order


def test_reject_invalid_setlist_duration(client):

    response = client.post(
        "/api/setlists",
        json={
            "name": "Invalid Set",
            "target_minutes": -30
        }
    )

    assert response.status_code == 400


# PRACTICE TRACKING

def test_create_practice_session(client, sample_song):

    response = client.post(
        "/api/practice",
        json={
            "song_id": sample_song["id"],
            "duration_seconds": 1800,
            "notes": "Worked on the chorus"
        }
    )

    assert response.status_code == 201

    session = response.get_json()

    assert session["duration_seconds"] == 1800
    assert session["song_id"] == sample_song["id"]
    assert session["notes"] == "Worked on the chorus"


def test_reject_invalid_practice_duration(
    client,
    sample_song
):

    response = client.post(
        "/api/practice",
        json={
            "song_id": sample_song["id"],
            "duration_seconds": 0
        }
    )

    assert response.status_code == 400


def test_practice_history(client, sample_song):

    for duration in [600, 1200, 1800]:

        response = client.post(
            "/api/practice",
            json={
                "song_id": sample_song["id"],
                "duration_seconds": duration
            }
        )

        assert response.status_code == 201

    response = client.get("/api/practice")

    assert response.status_code == 200

    sessions = response.get_json()

    assert len(sessions) == 3

    total = sum(
        session["duration_seconds"]
        for session in sessions
    )

    assert total == 3600


def test_delete_practice_session(client, sample_song):

    response = client.post(
        "/api/practice",
        json={
            "song_id": sample_song["id"],
            "duration_seconds": 600
        }
    )

    assert response.status_code == 201

    session_id = response.get_json()["id"]

    response = client.delete(
        f"/api/practice/{session_id}"
    )

    assert response.status_code == 200
    assert client.get("/api/practice").get_json() == []


# PERFORMANCE HISTORY

def test_create_performance(client):

    response = client.post(
        "/api/performances",
        json={
            "name": "Saturday Busking",
            "location": "Market & Powell",
            "performed_on": "2026-12-01",
            "duration_seconds": 3600,
            "earnings_cents": 4250,
            "songs_performed": "Psycho Killer, Heaven",
            "notes": "Good audience response"
        }
    )

    assert response.status_code == 201

    performance = response.get_json()

    assert performance["earnings_cents"] == 4250
    assert performance["duration_seconds"] == 3600
    assert performance["location"] == "Market & Powell"


def test_reject_negative_earnings(client):

    response = client.post(
        "/api/performances",
        json={
            "name": "Test Performance",
            "performed_on": "2026-12-01",
            "duration_seconds": 3600,
            "earnings_cents": -100
        }
    )

    assert response.status_code == 400


def test_reject_invalid_performance_date(client):

    response = client.post(
        "/api/performances",
        json={
            "name": "Test Performance",
            "performed_on": "not-a-date",
            "duration_seconds": 3600,
            "earnings_cents": 1000
        }
    )

    assert response.status_code == 400


def test_performance_history(client):

    for earnings in [1000, 2000, 3000]:

        response = client.post(
            "/api/performances",
            json={
                "name": "Busking Session",
                "performed_on": "2026-12-01",
                "duration_seconds": 3600,
                "earnings_cents": earnings
            }
        )

        assert response.status_code == 201

    response = client.get("/api/performances")

    assert response.status_code == 200

    records = response.get_json()

    assert len(records) == 3

    total_earnings = sum(
        record["earnings_cents"]
        for record in records
    )

    assert total_earnings == 6000


def test_delete_performance(client):

    response = client.post(
        "/api/performances",
        json={
            "name": "Temporary Performance",
            "performed_on": "2026-12-01",
            "duration_seconds": 600,
            "earnings_cents": 500
        }
    )

    assert response.status_code == 201

    performance_id = response.get_json()["id"]

    response = client.delete(
        f"/api/performances/{performance_id}"
    )

    assert response.status_code == 200

    assert (
        client.get("/api/performances").get_json()
        == []
    )
