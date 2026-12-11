# Event Ticket Booking API — Backend

Backend for the Incubyte Event Ticket Booking System.

Stack: Python 3.12, FastAPI, SQLAlchemy 2.x, PostgreSQL, Alembic, Pytest, HTTPX,
PyJWT, and Argon2 password hashing.

Milestone 1 (health check and database foundation), Milestone 2
(authentication and authorization), Milestone 3 (event management), and
Milestone 4 (booking management) are implemented. The React frontend lives in
`../frontend/` and is documented in the root `README.md`.

## Layout

```
backend/
├── app/
│   ├── api/
│   │   ├── deps.py                 # Current-user and admin-only dependencies
│   │   ├── router.py               # Aggregates route modules
│   │   └── routes/
│   │       ├── admin.py            # Admin-only diagnostic endpoint
│   │       ├── auth.py             # Register, login, current user
│   │       ├── bookings.py         # Book, list own bookings, cancel
│   │       ├── events.py           # Event CRUD, search, seat allocation
│   │       └── health.py           # GET /health
│   ├── core/
│   │   ├── config.py               # Environment-backed settings
│   │   └── security.py             # Password hashing and JWT helpers
│   ├── db/
│   │   ├── models/
│   │   │   ├── booking.py          # Booking model and status enum
│   │   │   ├── event.py            # Event model and constraints
│   │   │   └── user.py             # User model and role enum
│   │   ├── base.py                 # SQLAlchemy declarative Base
│   │   └── session.py              # Lazy engine, session factory, get_db
│   ├── schemas/
│   │   ├── auth.py                 # Auth request/response schemas
│   │   ├── booking.py              # Booking request/response schemas
│   │   └── event.py                # Event request/response schemas
│   └── main.py                     # FastAPI application factory
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│       ├── 0001_create_users.py
│       ├── 0002_create_events.py
│       └── 0003_create_bookings.py
├── tests/
│   ├── conftest.py                 # PostgreSQL test database and client fixtures
│   ├── test_auth.py
│   ├── test_bookings.py
│   ├── test_events.py
│   └── test_health.py
├── alembic.ini
├── pytest.ini
├── requirements.txt
└── .env.example
```

## Setup

From the repository root:

```powershell
docker compose up -d db

cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

On macOS/Linux, use `source .venv/bin/activate` and `cp .env.example .env`.

Generate a real JWT secret and place it in `backend/.env`; the application
refuses to start with a missing or shorter-than-32-character secret:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Docker Compose uses the defaults in `docker-compose.yml`, which match
`.env.example`. To use a customized `backend/.env` for the database container,
start it with:

```powershell
docker compose --env-file backend/.env up -d db
```

## Run

From `backend/`:

```powershell
uvicorn app.main:app --reload --port 8000
```

- Health: <http://localhost:8000/health> → `{"status":"ok"}`
- API docs: <http://localhost:8000/docs>

Importing the application does not open a database connection. The SQLAlchemy
engine is created lazily on first use, and `/health` does not query the
database. Application settings, including `JWT_SECRET_KEY`, are required at
startup.

## Authentication and authorization

| Method | Path                 | Access        | Purpose                              |
| ------ | -------------------- | ------------- | ------------------------------------ |
| POST   | `/api/auth/register` | Public        | Create a `USER` account              |
| POST   | `/api/auth/login`    | Public        | Exchange credentials for a JWT       |
| GET    | `/api/auth/me`       | Authenticated | Return the current user              |
| GET    | `/api/admin/ping`    | Admin only    | Authorization smoke-test resource    |

Registration request:

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "StrongPass123!"
}
```

Login uses the same email/password JSON shape. A successful login returns:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer"
}
```

Send it as `Authorization: Bearer <jwt>` to protected endpoints.

Behavior:

- Emails are stripped and lowercased before validation and storage.
- Duplicate emails return `409`.
- Invalid request bodies return `422`.
- Missing or invalid/expired tokens return `401` with
  `WWW-Authenticate: Bearer`.
- Authenticated non-admin users receive `403` on admin resources.
- Passwords are hashed with Argon2; hashes are never returned by the API.
- Login failures use the generic message `Invalid email or password`.
- The JWT contains `sub`, `iat`, `exp`, and `type=access`; expiry is controlled
  by `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`.

## Event management

| Method | Path                        | Access | Purpose                              |
| ------ | --------------------------- | ------ | ------------------------------------ |
| POST   | `/api/events`               | Admin  | Create an event                      |
| GET    | `/api/events`               | Public | List and search upcoming events      |
| GET    | `/api/events/{event_id}`    | Public | Read one event                       |
| PATCH  | `/api/events/{event_id}`    | Admin  | Update event details                 |
| DELETE | `/api/events/{event_id}`    | Admin  | Delete an event                      |
| POST   | `/api/events/{id}/seats`    | Admin  | Add seats to an event                |

Create example:

```json
{
  "code": "PYCON-2027",
  "name": "Python Summit",
  "description": "A conference for Python engineers",
  "venue": "Grand Hall",
  "category": "Technology",
  "starts_at": "2027-03-12T09:00:00+00:00",
  "ends_at": "2027-03-13T18:00:00+00:00",
  "price": "100.00",
  "total_seats": 200
}
```

Adding seats uses `POST /api/events/{event_id}/seats` with:

```json
{"seats": 25}
```

`GET /api/events` returns only events whose `starts_at` is now or in the future,
ordered by start time. It supports these optional query parameters:

| Parameter    | Behavior                                                    |
| ------------ | ----------------------------------------------------------- |
| `name`       | Case-insensitive partial match on event name                |
| `venue`      | Case-insensitive partial match on venue                     |
| `category`   | Case-insensitive exact match on category                    |
| `start_from` | Inclusive lower bound on `starts_at` (timezone required)    |
| `start_to`   | Inclusive upper bound on `starts_at` (timezone required)    |
| `min_price`  | Inclusive minimum price (`>= 0`)                            |
| `max_price`  | Inclusive maximum price (`>= 0`)                            |

Behavior and validation:

- Event codes are trimmed and uppercased and must be unique; duplicates return
  `409`.
- `starts_at` must be timezone-aware and in the future on creation/update.
- `ends_at` must be timezone-aware and after `starts_at`.
- Prices must be non-negative decimals with at most two decimal places. Event
  responses serialize `price` as a decimal string (for example `"100.00"`).
- `total_seats` must be between 1 and 1,000,000. Adding seats requires a
  positive count, and new seats become available immediately.
- Required fields cannot be set to `null` through an update.
- Event code, total seats, and available seats are not changed through `PATCH`;
  use the seat-allocation endpoint for capacity changes.
- Unauthenticated mutations return `401`; non-admin mutations return `403`.
- Unknown event IDs return `404`.
- Event listing is currently unpaginated.

## Booking management

| Method | Path                                  | Access        | Purpose                     |
| ------ | ------------------------------------- | ------------- | --------------------------- |
| POST   | `/api/events/{event_id}/book`         | Authenticated | Book tickets for an event   |
| GET    | `/api/bookings/me`                    | Authenticated | List the caller's bookings  |
| POST   | `/api/bookings/{booking_id}/cancel`   | Authenticated | Cancel the caller's booking |

Booking request:

```json
{"ticket_quantity": 2}
```

A successful booking returns `201` with a body such as:

```json
{
  "id": "b0f0c6d8-3d8c-4a4f-9b0c-2b2c0f9c1a11",
  "user_id": "6b0c3d3e-8a17-4b7a-9f5a-4f0b0f0c2c22",
  "event_id": "e7f4c9d2-6f01-4f6b-8b0a-1c2d3e4f5a6b",
  "ticket_quantity": 2,
  "total_price": "200.00",
  "status": "CONFIRMED",
  "created_at": "2026-12-11T09:00:00+00:00",
  "cancelled_at": null
}
```

Behavior and validation:

- All booking endpoints require a bearer token; missing or invalid tokens
  return `401`.
- `ticket_quantity` must be an integer `>= 1`; invalid values return `422`.
- Unknown event IDs return `404`.
- Booking an event that has already started returns `409`.
- Booking more tickets than `available_seats` returns `409` with
  `Not enough seats available`.
- `total_price` is `event.price * ticket_quantity` captured at booking time.
  Later event price changes do not alter existing bookings.
- Booking creation locks the event row (`SELECT ... FOR UPDATE`) and decrements
  inventory in the same transaction as the booking insert. If either fails,
  both roll back. A PostgreSQL concurrency test verifies that parallel bookings
  cannot oversell inventory.
- `GET /api/bookings/me` returns only the caller's bookings, newest first,
  including cancelled bookings.
- Cancellation re-checks ownership, status, and event start time under row
  locks. Another user's booking returns `404`; an already-cancelled booking
  returns `409`; cancelling after the event start returns `409`.
- Successful cancellation sets `status` to `CANCELLED`, records `cancelled_at`,
  and restores the seats exactly once. A concurrency test verifies that
  parallel cancellation attempts do not restore inventory twice.
- Deleting an event cascades to its bookings.
- Booking listing is currently unpaginated.

## Configuration

Settings are read from environment variables, falling back to `backend/.env`.
See `.env.example` for all variables.

| Variable                         | Default                                                                  |
| -------------------------------- | ------------------------------------------------------------------------ |
| `APP_NAME`                       | `Event Ticket Booking API`                                               |
| `ENVIRONMENT`                    | `development`                                                            |
| `DEBUG`                          | `false`                                                                  |
| `DATABASE_URL`                   | `postgresql+psycopg2://postgres:postgres@localhost:5432/event_ticket_booking` |
| `JWT_SECRET_KEY`                 | Required; minimum 32 characters                                          |
| `JWT_ALGORITHM`                  | `HS256`                                                                  |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`| `30`                                                                     |
| `CORS_ORIGINS`                   | `http://localhost:5173` (comma-separated browser origins)                |

## Migrations

Run from `backend/` with the virtual environment active and PostgreSQL running:

```powershell
alembic upgrade head
alembic revision --autogenerate -m "describe change"
```

`alembic/env.py` reads the database URL from application settings; it is not
hardcoded in `alembic.ini`.

## Tests

Integration tests require PostgreSQL. They refuse to run against SQLite or a
database whose name does not end in `_test`.

Start the isolated test database:

```powershell
docker compose --profile test up -d db-test
```

Then, from `backend/`:

```powershell
python -m pytest -v
```

The test configuration defaults to:

```
postgresql+psycopg2://postgres:postgres@localhost:5433/event_ticket_booking_test
```

Override it with `TEST_DATABASE_URL` when needed:

```powershell
$env:TEST_DATABASE_URL = "postgresql+psycopg2://postgres:postgres@localhost:5433/event_ticket_booking_test"
python -m pytest -v
```

`tests/conftest.py` installs an ephemeral JWT secret for the test process, so
test configuration never reads production credentials. It creates the schema
for the test session and truncates `bookings`, `events`, and `users` after each
test.

## Database lifecycle

```powershell
docker compose ps
docker compose logs db
docker compose down            # keep data
docker compose down -v         # remove the PostgreSQL volume
docker compose --profile test down
```

## AI usage

See [`../AI_USAGE.md`](../AI_USAGE.md) for the AI-assistance record.
