# Running StageReady with Docker

## Requirements

- Docker Desktop or Docker Engine with Compose
- Git

## First-time setup

Generate a local database password:

    (umask 077; printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 16)" > .env)

Do not overwrite an existing .env file or commit it.

## Start StageReady

    docker compose up --build --wait

Open http://localhost:8080

## Check services

    docker compose ps
    docker compose logs

## Check the API

    curl http://localhost:8080/api/health
    curl http://localhost:8080/api/songs

## Stop StageReady

    docker compose down

PostgreSQL data persists in the named Docker volume.

Do not use docker compose down -v unless you intend
to permanently delete the container database.

## Existing local data

The Docker database is independent of any SQLite or
Homebrew PostgreSQL databases already on your computer.

Existing records are not imported automatically.

## Continuous integration

GitHub Actions runs SQLite and PostgreSQL regression tests,
frontend tests, TypeScript checks, production builds
and Docker integration checks on pushes and pull requests.
