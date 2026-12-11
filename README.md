# Event Ticket Booking System

A full-stack event ticket booking application built with **FastAPI, PostgreSQL, React, TypeScript, and Tailwind CSS**.

Users can discover upcoming events, search and filter listings, book tickets, and cancel eligible bookings. Administrators can create, update, and delete events and manage seat availability.

The application uses server-side authorization and transactional inventory updates to protect booking operations and prevent overselling.

## Features

### User features

- User registration and login with JWT bearer-token authentication.
- Password hashing using Argon2.
- Session restoration using a stored access token.
- Browse upcoming events.
- Search events by name and venue.
- Filter by category, date range, and price range.
- View event details and available seats.
- Book one or more tickets.
- View personal booking history.
- Cancel eligible confirmed bookings.
- View booking status, ticket quantity, and total price.

### Admin features

- Role-based admin authorization.
- Create, update, and delete events.
- Add seats to existing events.
- Manage event information, pricing, schedules, and availability.
- Protected admin routes and role-aware navigation.

### Engineering features

- REST API built with FastAPI.
- PostgreSQL relational database.
- SQLAlchemy ORM and Alembic migrations.
- JWT authentication and role-based access control.
- Argon2 password hashing.
- Database constraints and server-side validation.
- Transactional booking and cancellation operations.
- Row-level locking for concurrent inventory updates.
- Automated backend and frontend tests.
- Docker Compose development and test databases.
- Responsive React frontend with loading, empty, validation, and error states.

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Python 3.12, FastAPI |
| ORM | SQLAlchemy 2.x |
| Database | PostgreSQL 16 |
| Migrations | Alembic |
| Authentication | JWT, PyJWT, Argon2 |
| Backend testing | Pytest, HTTPX |
| Frontend | React 19, TypeScript |
| Build tool | Vite 7 |
| Styling | Tailwind CSS 4 |
| Routing | React Router |
| Frontend testing | Vitest, Testing Library, jsdom |
| Code quality | ESLint, TypeScript |
| Containerization | Docker Compose |

## Architecture

The application is organized into three main parts:

1. **React frontend:** Provides the user interface for authentication, event discovery, booking, cancellation, and administration.
2. **FastAPI backend:** Exposes REST endpoints, validates requests, enforces authorization, and manages business logic.
3. **PostgreSQL database:** Stores users, events, and bookings with relational constraints and transactional updates.

The frontend communicates with the backend through HTTP requests. Authentication is handled through JWT bearer tokens.

Booking and cancellation operations are handled by the backend using database transactions and row-level locking. The backend remains authoritative for seat availability and booking outcomes.

## Repository Structure

```text
.
├── backend/
│   ├── alembic/
│   │   └── versions/          # Database migrations
│   ├── app/
│   │   ├── api/               # API routes and dependencies
│   │   ├── core/              # Configuration and security
│   │   ├── db/                # Database models and sessions
│   │   └── schemas/           # Request and response schemas
│   ├── tests/                 # Backend integration tests
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── auth/              # Authentication context
│   │   ├── components/        # Shared UI components
│   │   ├── lib/               # API client and utilities
│   │   ├── pages/             # Application pages and tests
│   │   └── types/             # TypeScript API types
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
│
├── prompts/                   # Available AI conversation records
├── screenshots/               # Application screenshots
├── docker-compose.yml         # PostgreSQL development/test services
├── AI_USAGE.md                # Detailed AI assistance disclosure
├── TEST_REPORT.md              # Test and verification report
├── README.md
└── .gitignore
```

The backend also has its own setup and API documentation in [`backend/README.md`](backend/README.md).

## Prerequisites

Install the following before running the application:

- Python 3.12 or later.
- Node.js 20.19 or later (Node.js 22 LTS recommended).
- npm.
- Docker Desktop with the Linux container engine, or a local PostgreSQL 16+ installation.

The commands below use **Windows CMD**.

## Local Setup

### 1. Clone the repository

```cmd
git clone https://github.com/TusharNegi6986/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### 2. Start PostgreSQL

From the repository root:

```cmd
docker compose up -d --wait db
```

The development database is available with these default settings:

| Setting | Default |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Database | `event_ticket_booking` |
| Username | `postgres` |
| Password | `postgres` |

The development database uses a persistent Docker volume.

### 3. Configure and run the backend

Open a CMD terminal at the repository root:

```cmd
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
```

Generate a JWT signing secret:

```cmd
.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Copy the generated value into `backend/.env` as `JWT_SECRET_KEY`.

Check that the `DATABASE_URL` in `backend/.env` matches the PostgreSQL configuration. The default Docker Compose database uses port `5432`.

Apply database migrations:

```cmd
.venv\Scripts\alembic.exe upgrade head
```

Start the backend:

```cmd
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Backend endpoints:

| Resource | URL |
|---|---|
| API | http://localhost:8000 |
| Health check | http://localhost:8000/health |
| Swagger API documentation | http://localhost:8000/docs |

### 4. Configure and run the frontend

Open a second CMD terminal at the repository root:

```cmd
cd frontend
copy .env.example .env
npm install
npm run dev
```

The frontend is available at:

http://localhost:5173

The frontend environment variable `VITE_API_BASE_URL` defaults to:

```text
http://localhost:8000
```

If the backend runs on a different address or port, update this variable in `frontend/.env`.

### 5. Create an administrator account

Registration creates a regular `USER` account by default.

To create an administrator:

1. Register an account through the frontend.
2. Open a CMD terminal at the repository root.
3. Run the following SQL command, replacing the email with the registered account's email address.

```cmd
docker compose exec db psql -U postgres -d event_ticket_booking -c "UPDATE users SET role = 'ADMIN' WHERE email = 'admin@example.com';"
```

4. Log out and log back in, or reload the application, so the frontend retrieves the updated account role.

### 6. CORS configuration

During development, the frontend and backend run on different origins:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`

The backend uses the `CORS_ORIGINS` environment variable to determine allowed origins.

The default is:

```text
http://localhost:5173
```

For multiple origins, provide a comma-separated list. Update this setting when changing the frontend origin or deploying the application.

## Environment Variables

### Backend: `backend/.env`

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | SQLAlchemy PostgreSQL connection URL | `postgresql+psycopg2://postgres:postgres@localhost:5432/event_ticket_booking` |
| `JWT_SECRET_KEY` | JWT signing secret | Required |
| `JWT_ALGORITHM` | JWT signing algorithm | `HS256` |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | Access-token lifetime | `30` |
| `CORS_ORIGINS` | Comma-separated allowed origins | `http://localhost:5173` |
| `POSTGRES_USER` | Development database username | `postgres` |
| `POSTGRES_PASSWORD` | Development database password | `postgres` |
| `POSTGRES_DB` | Development database name | `event_ticket_booking` |
| `POSTGRES_PORT` | Development database host port | `5432` |
| `POSTGRES_TEST_PORT` | Test database host port | `5433` |

### Frontend: `frontend/.env`

| Variable | Purpose | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Backend API origin | `http://localhost:8000` |

Do not put secrets in frontend environment variables. Vite exposes variables prefixed with `VITE_` to browser-side code.

Never commit real `.env` files, database credentials, or JWT signing secrets.

## API Overview

The backend exposes the following main endpoints:

### Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register a user |
| POST | `/api/auth/login` | Public | Authenticate and obtain a JWT |
| GET | `/api/auth/me` | Authenticated | Retrieve the current user |

### Events

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/events` | Public | List and search upcoming events |
| GET | `/api/events/{event_id}` | Public | Retrieve event details |
| POST | `/api/events` | Admin | Create an event |
| PATCH | `/api/events/{event_id}` | Admin | Update an event |
| DELETE | `/api/events/{event_id}` | Admin | Delete an event |
| POST | `/api/events/{event_id}/seats` | Admin | Add seats to an event |

### Bookings

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/events/{event_id}/book` | Authenticated | Book event tickets |
| GET | `/api/bookings/me` | Authenticated | List the current user's bookings |
| POST | `/api/bookings/{booking_id}/cancel` | Authenticated | Cancel an eligible booking |

### Admin

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/admin/ping` | Admin | Verify admin access |

For request and response schemas, use the Swagger documentation at `http://localhost:8000/docs` after starting the backend.

## Booking and Inventory Consistency

Booking operations are handled on the server rather than relying on frontend calculations.

The booking workflow:

1. Authenticates the user.
2. Locks the relevant event row within a database transaction.
3. Checks available inventory.
4. Creates the booking and records a total-price snapshot.
5. Decrements available seats.
6. Commits the transaction.

Cancellation similarly checks booking ownership and status, locks the relevant records, and restores inventory within a transaction.

Repeated or concurrent cancellation must not restore the same seats more than once.

These safeguards are intended to prevent overselling and inconsistent inventory when multiple users attempt to book or cancel at the same time.

## Tests and Quality Checks

### Backend tests

The backend test suite uses PostgreSQL rather than substituting SQLite.

Start the disposable test database:

```cmd
docker compose --profile test up -d --wait db-test
```

The test database uses:

| Setting | Default |
|---|---|
| Host | `localhost` |
| Port | `5433` |
| Database | `event_ticket_booking_test` |
| Username | `postgres` |
| Password | `postgres` |

From the repository root:

```cmd
cd backend
set TEST_DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5433/event_ticket_booking_test
.venv\Scripts\python.exe -m pytest tests -v
```

The backend tests cover:

- Authentication and authorization.
- User registration and login.
- Event creation, updates, deletion, and validation.
- Booking creation and cancellation.
- Booking ownership and access control.
- Price snapshots.
- Inventory restoration.
- Concurrent booking and cancellation behavior.

### Frontend tests

From the frontend directory:

```cmd
npm run typecheck
npm run lint
npm test
npm run build
```

The frontend tests cover:

- API client behavior and bearer-token authentication.
- Query serialization and validation errors.
- Authentication and session handling.
- Login and registration.
- Event discovery and filters.
- Booking confirmation and error handling.
- Booking cancellation.
- Admin event creation and seat allocation.
- Role-based route protection.
- Loading and empty states.

For the detailed test results, see [`TEST_REPORT.md`](TEST_REPORT.md).

## Screenshots

The `screenshots/` directory contains screenshots captured from the running application.

| Screenshot | Description |
|---|---|
| `01-public-events-and-search.png` | Public events dashboard and search/filter controls |
| `02-event-details-insufficient-seats-validation.png` | Event details and insufficient-seat validation |
| `03-event-details-booking-form.png` | Event details and booking form |
| `04-my-bookings-confirmed-and-cancelled.png` | Booking history showing confirmed and cancelled bookings |
| `05-admin-dashboard-create-event.png` | Admin dashboard and event creation form |
| `06-admin-event-management.png` | Admin event management actions |

## Known Limitations

The current implementation has the following limitations:

- Event listings and booking history are not paginated.
- Payment processing, refunds, rescheduling, and seat selection are not implemented.
- The event listing endpoint returns upcoming events only, so the admin dashboard also shows upcoming events only.
- JWT access tokens are stored in browser `localStorage`. A production deployment may prefer HttpOnly cookies with appropriate CSRF protection.
- Access tokens expire after 30 minutes by default; refresh-token functionality is not implemented.
- Prices are displayed as plain amounts because the API does not define a currency.
- Event deletion cascades to associated bookings.
- Frontend automated tests use jsdom; a browser-based end-to-end test suite and visual regression suite are not included.

## My AI Usage

I used AI tools as development assistants throughout this assessment, primarily **ChatGPT** and **OpenCode**.

### AI Tools and How I Used Them

**ChatGPT**

I used ChatGPT for:

- Understanding and interpreting the assessment requirements.
- Discussing backend and frontend architecture.
- Planning development milestones.
- Reviewing implementation decisions.
- Troubleshooting development issues.
- Improving documentation and preparing submission deliverables.

**OpenCode**

I used OpenCode as my primary AI coding assistant during implementation.

I used it for:

- Repository inspection and codebase analysis.
- Test-driven development and test authoring.
- Backend and frontend implementation support.
- Debugging and resolving implementation issues.
- Code review and refactoring suggestions.
- Documentation and development workflow assistance.

The OpenCode session used DeepSeek V4.1 Flash Free, as reported by the session.

### Development Workflow and Human Oversight

I directed the development process milestone by milestone, starting with the backend foundation, followed by authentication, event management, booking management, and the React frontend.

I used a test-first approach for the main backend features, reviewed implementation decisions, and ran automated tests against PostgreSQL.

I also performed concurrency checks to verify that booking and cancellation operations maintained inventory consistency.

AI-generated suggestions were treated as assistance rather than automatically accepted solutions. I reviewed the resulting code and used automated tests, type-checking, linting, and production builds to verify the application.

### My Reflection

AI tools significantly accelerated development by helping me explore implementation approaches, generate and improve tests, debug issues, and work through unfamiliar problems.

However, using AI also required careful review. Generated code was not assumed to be correct simply because it compiled or passed an initial test.

I had to understand the database transactions, authorization rules, API behavior, and concurrency requirements to evaluate whether the implementation was reliable.

The most valuable outcome was not simply faster code generation, but using AI as a development partner while retaining responsibility for technical decisions, verification, and the final application.

For a more detailed breakdown of AI contributions, verification results, limitations, and conversation records, see [`AI_USAGE.md`](AI_USAGE.md).

## AI Conversation Records

The `prompts/` directory contains the AI conversation records available at the time of submission.

It includes:

- A redacted raw database-session export from OpenCode.
- A print-to-PDF record of the available ChatGPT assessment conversation.
- A README explaining the scope, format, and limitations of these records.

These files should not be interpreted as complete account-wide exports or a complete history of every AI interaction. The accompanying [`prompts/README.md`](prompts/README.md) documents the available records and their limitations.

## License

No open-source license has been specified for this repository.