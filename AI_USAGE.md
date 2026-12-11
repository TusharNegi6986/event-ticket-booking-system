# AI Usage Record

This document describes the use of AI tools during the development of the Incubyte Event Ticket Booking System assessment.

AI assistance was used as a development aid for planning, test authoring, implementation, debugging, documentation, and code review. The human author directed the work, reviewed implementation decisions, and remains responsible for the submitted application.

## AI Assistants and Tooling

### OpenCode

- Role: Primary AI coding assistant used during implementation.
- Model: DeepSeek V4.1 Flash Free, as reported by the OpenCode session.
- Usage: Repository inspection, test-driven development, implementation support, debugging, and code review.

### ChatGPT

- Role: Additional development and planning assistant.
- Usage: Assessment interpretation, architecture discussions, implementation planning, troubleshooting, documentation review, and submission preparation.

### Development Environment

- Operating system: Windows.
- Backend: Python 3.12, FastAPI, SQLAlchemy, PostgreSQL, and Alembic.
- Frontend: React, TypeScript, Vite, and Tailwind CSS.
- Verification: Pytest, HTTPX, PostgreSQL, Docker Compose, TypeScript, ESLint, Vitest, Testing Library, and Vite production build.

## Scope of AI Assistance

AI assistance was used across five development milestones:

1. **Backend foundation:** FastAPI application, health endpoint, SQLAlchemy/Alembic configuration, PostgreSQL Docker Compose service, and documentation.
2. **Authentication and authorization:** User model, registration/login, Argon2 password hashing, JWT access tokens, current-user and admin-only authorization, migration, and integration tests.
3. **Event management:** Event model, admin-only CRUD and seat allocation, public event discovery and search, validation, unique event codes, migration, and tests.
4. **Booking management:** Booking model and lifecycle, authenticated booking/cancellation, ownership checks, price snapshots, transactional inventory updates, migration, and concurrency tests.
5. **Frontend:** React, Vite, TypeScript, and Tailwind application with authentication, event discovery, booking, cancellation, admin management, protected routes, and frontend tests.

## Human Direction and Oversight

The human author supplied the assessment requirements and constraints, directed the milestone sequence, reviewed implementation decisions, and evaluated the resulting application.

Important development constraints included:

- Test-driven development, with failing tests before implementation.
- PostgreSQL integration testing rather than substituting SQLite.
- No Git commits until the implementation was reviewed.
- Admin-only event mutations and public event discovery.
- Authenticated booking and ownership-scoped cancellation.
- Atomic inventory updates to prevent overselling.
- A React frontend aligned with the backend API contracts.
- Environment-provided secrets and non-sensitive error responses.

## AI Contributions

AI assistance included repository inspection, test authoring, implementation support, debugging, documentation, and code review.

Specific contributions included:

- Authentication and authorization tests and implementation.
- User model, security helpers, JWT handling, routes, and migration.
- PostgreSQL test harness and database isolation.
- Event model, validation, routes, and migration.
- Booking model, transactional booking/cancellation logic, and migration.
- PostgreSQL concurrency tests using concurrent requests and a temporary trigger to widen the read-to-write window.
- Typed frontend API client and authentication context.
- Event discovery, filters, booking flows, cancellation, and admin dashboard.
- Frontend tests, CORS configuration, environment examples, and setup documentation.

Concurrency tests were also used to verify the importance of row-level locking: removing the locks caused overselling and duplicate inventory-restoration failures, while restoring the locking behavior allowed the tests to pass.

## Verification Results

The following local verification results were reported during development:

| Verification | Result |
|---|---|
| Backend automated tests | 73 passed |
| Frontend automated tests | 23 passed across 8 test files |
| TypeScript type-check | Passed |
| ESLint | Passed |
| Vite production build | Passed |
| PostgreSQL migration checks | Performed |
| PostgreSQL concurrency checks | Performed |
| CORS behavior checks | Performed |

These are local development and test results, not a claim of independent external certification.

## Known Limitations

- Event listings and booking history are unpaginated.
- Payment processing, refunds, rescheduling, and seat selection are not implemented.
- The event listing endpoint returns upcoming events only, so the admin dashboard also shows upcoming events only.
- JWTs are stored in browser `localStorage`; there is no refresh-token flow.
- Event deletion cascades to associated bookings.
- A dedicated delete-versus-cancel concurrency test is not included.
- Frontend tests use jsdom; a browser end-to-end or visual regression suite is not included.
- Prices are displayed as plain amounts because the API does not define a currency.

Six application screenshots are included in the `screenshots/` directory to document selected application workflows.

## AI Conversation Records

The `prompts/` directory contains the available AI conversation records and accompanying documentation.

- The OpenCode JSON submission is a redacted raw database-session export, not an official OpenCode transcript.
- The ChatGPT PDF is a print-to-PDF record of the assessment-related conversation, not a complete account-wide ChatGPT export.
- The accompanying `prompts/README.md` explains the available records and their limitations.

## Human Responsibility

AI-generated suggestions and code were reviewed during development. This record does not imply that every line was independently audited by another engineer.

The human author remains responsible for the submitted implementation, its correctness, and the final deliverables.