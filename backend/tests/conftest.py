import os
import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

# Test settings must be installed before app.core.config is imported.
os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+psycopg2://postgres:postgres@localhost:5433/event_ticket_booking_test",
)
os.environ["JWT_SECRET_KEY"] = secrets.token_urlsafe(48)
os.environ["JWT_ACCESS_TOKEN_EXPIRE_MINUTES"] = "30"

from app.db import models  # noqa: E402, F401
from app.db.base import Base  # noqa: E402
from app.db.session import get_engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def database_schema():
    engine = get_engine()
    database_name = engine.url.database or ""

    assert engine.dialect.name == "postgresql", (
        "Integration tests require PostgreSQL; "
        f"configured dialect is {engine.dialect.name!r}"
    )
    assert database_name.endswith("_test"), (
        "Refusing to run integration tests against a non-test database: "
        f"{database_name!r}"
    )

    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS bookings CASCADE"))
        connection.execute(text("DROP TABLE IF EXISTS events CASCADE"))
        connection.execute(text("DROP TABLE IF EXISTS users CASCADE"))
        connection.execute(text("DROP TYPE IF EXISTS booking_status CASCADE"))
        connection.execute(text("DROP TYPE IF EXISTS user_role CASCADE"))

    Base.metadata.create_all(bind=engine)
    yield

    with engine.begin() as connection:
        connection.execute(text("DROP TABLE IF EXISTS bookings CASCADE"))
        connection.execute(text("DROP TABLE IF EXISTS events CASCADE"))
        connection.execute(text("DROP TABLE IF EXISTS users CASCADE"))
        connection.execute(text("DROP TYPE IF EXISTS booking_status CASCADE"))
        connection.execute(text("DROP TYPE IF EXISTS user_role CASCADE"))


@pytest.fixture(autouse=True)
def clean_database(database_schema):
    yield
    with get_engine().begin() as connection:
        connection.execute(text("TRUNCATE TABLE bookings, events, users"))


@pytest.fixture
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client
