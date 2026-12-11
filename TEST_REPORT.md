# Test and Verification Report

## 1. Backend Tests

**Framework:** Pytest
**Database:** PostgreSQL
**Result:** 73 passed

The backend test suite covers:

- Health endpoint.
- User registration and login.
- Password hashing and authentication.
- JWT validation and authorization.
- Admin-only access.
- Event creation, updates, deletion, and discovery.
- Event filtering and validation.
- Booking creation and cancellation.
- Booking ownership and lifecycle rules.
- Inventory consistency and concurrency behavior.

**Command** (run from `backend/`):

```cmd
.venv\Scripts\python.exe -m pytest tests -v
```

One Starlette/AnyIO deprecation warning was reported; it did not cause a test failure.

## 2. Frontend Tests

**Framework:** Vitest and Testing Library
**Result:** 23 passed across 8 test files.

The frontend tests cover:

- API client behavior.
- Protected routes.
- Authentication flows.
- Event discovery and filtering.
- Event details and booking.
- Booking history and cancellation.
- Admin event management.

**Command** (run from `frontend/`):

```cmd
npm test
```

## 3. Static Checks and Production Build

The following frontend checks completed successfully:

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | Passed |
| ESLint | `npm run lint` | Passed |
| Production build | `npm run build` | Passed |

The production build completed with Vite 7.3.8 and 61 transformed modules.

Reported bundle sizes:

- JavaScript: 299.91 kB (92.70 kB gzip).
- CSS: 20.14 kB.

## 4. Database and Concurrency Verification

PostgreSQL migrations and integration tests were performed against PostgreSQL rather than SQLite.

Concurrency checks used concurrent requests and a temporary PostgreSQL trigger to widen the read-to-write window.

Additional mutation checks demonstrated:

- Removing the booking row lock caused overselling test failures.
- Restoring the booking lock allowed the concurrency checks to pass.
- Removing cancellation locking exposed duplicate inventory-restoration failures.
- Restoring cancellation locking allowed the checks to pass.

The temporary test trigger was cleaned up after the checks.

## 5. Additional Verification

The following checks were also performed:

- Python compile checks using `compileall`.
- Python dependency consistency using `pip check`.
- Docker Compose configuration validation.
- CORS checks for allowed origins and preflight requests.
- Frontend dependency installation and audit; no vulnerabilities were reported.

## 6. Overall Result

| Area | Passed |
|---|---:|
| Backend tests | 73 |
| Frontend tests | 23 |
| **Total automated tests** | **96** |

The backend and frontend test suites were run separately. The total is their combined count, not the result of a single test command.

## 7. Testing Limitations

- No browser-based end-to-end automation suite is included.
- No visual regression testing is included.
- A dedicated delete-versus-cancel concurrency test is not included.
- Manual application screenshots are provided separately in `screenshots/`.

These results represent local development verification and do not constitute independent external certification.
