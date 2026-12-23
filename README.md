# StageReady

As a guitarist and singer, I need to know which songs I can perform today and which ones still need work. I built StageReady to take that decision from practice through to a live set.

![Dashboard showing seven of nine songs ready for performance](docs/screenshots/dashboard.png)

## From rehearsal to performance

1. **Review the repertoire.** Add songs, mark performance readiness and filter the list to find songs that need practice.
2. **Practice.** Tune the guitar with the built-in tuner and log practice sessions.
3. **Build a set.** Arrange songs in playing order and save the setlist.
4. **Perform.** Follow the set in performance mode and review performance history afterward.

### Planning a San Francisco set

I open with *Psycho Killer* and *Heaven*. For a 30-minute slot, the six songs below take 29 minutes, leaving one minute for transitions.

| Repertoire and song notes | Setlist and running time |
| --- | --- |
| ![Psycho Killer expanded with chords and performance notes](docs/screenshots/repertoire.png) | ![Six songs arranged for a 30-minute set](docs/screenshots/setlist.png) |

### Performance mode

On stage, I can see the chords, tuning and time remaining without leaving the current song.

![Full-screen view of Psycho Killer with song and set timers and navigation](docs/screenshots/performance.png)

## How it works

The [React frontend](frontend/src) uses TypeScript and JavaScript. Components share an [API client](frontend/src/api.ts) that communicates with the [Flask backend](backend). The backend supports SQLite for local development and PostgreSQL for the Docker setup.

**One design decision:** I wanted to review recordings without sending audio to the hosted service. The [My Music API](backend/local_recordings.py) stores recordings in a local SQLite database. It requires explicit opt-in with `STAGEREADY_LOCAL_MUSIC=1` and disables itself when a database URL, Render environment or access mode is configured. The default Docker setup does not enable this feature.

## Run locally

Install Git and Docker with Compose. From a fresh checkout, follow the [first-time setup](DOCKER.md#first-time-setup) to create a local database password. Keep any existing `.env` file.

```sh
docker compose up --build --wait
curl http://localhost:8080/api/health
```

Open [StageReady on localhost](http://localhost:8080). Run `docker compose down` when finished.

## Tests

From the repository root, with Node.js, npm and Python available, use an activated Python virtual environment for the backend.

```sh
(cd frontend && npm ci && npm run typecheck && npm test)
(cd backend && python -m pip install -r requirements.txt -r requirements-dev.txt && python -m pytest)
```

The frontend tests cover workflows including performance mode and saved recordings. The [backend tests](backend/tests) cover API behavior, authentication, account recovery and local audio storage.

## Next steps

Artist roles and publishing externally recorded songs for approved artists are planned features.

## Documentation

[Authentication](AUTH.md) · [Docker](DOCKER.md) · [Deployment](DEPLOY.md) · [MIT license](LICENSE)
