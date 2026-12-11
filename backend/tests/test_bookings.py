import asyncio
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import httpx
import pytest
from sqlalchemy import text

from app.db.session import get_engine
from app.main import app

EVENTS_URL = "/api/events"
BOOKINGS_URL = "/api/bookings"
REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"
PASSWORD = "StrongPass123!"


def unique_email(prefix: str = "booking-user") -> str:
    return f"{prefix}-{uuid.uuid4().hex}@example.com"


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register(client, email: str) -> dict:
    response = client.post(
        REGISTER_URL,
        json={"name": "Booking Tester", "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201, response.text
    return response.json()


def login(client, email: str) -> str:
    response = client.post(LOGIN_URL, json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def create_user(client, prefix: str = "attendee") -> tuple[str, dict[str, str]]:
    email = unique_email(prefix)
    body = register(client, email)
    return body["id"], auth_header(login(client, email))


def promote_to_admin(email: str) -> None:
    with get_engine().begin() as connection:
        result = connection.execute(
            text("UPDATE users SET role = 'ADMIN' WHERE email = :email"),
            {"email": email},
        )
        assert result.rowcount == 1


def admin_headers(client) -> dict[str, str]:
    email = unique_email("booking-admin")
    register(client, email)
    promote_to_admin(email)
    return auth_header(login(client, email))


def future_iso(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def event_payload(**overrides) -> dict:
    payload = {
        "code": f"EVT-{uuid.uuid4().hex[:8].upper()}",
        "name": "Python Summit",
        "description": "A conference for Python engineers",
        "venue": "Grand Hall",
        "category": "Technology",
        "starts_at": future_iso(7),
        "ends_at": future_iso(8),
        "price": "100.00",
        "total_seats": 100,
    }
    payload.update(overrides)
    return payload


def create_event(client, headers: dict[str, str], **overrides) -> dict:
    response = client.post(EVENTS_URL, json=event_payload(**overrides), headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def book(
    client,
    event_id: str,
    headers: dict[str, str],
    ticket_quantity: object = 1,
):
    return client.post(
        f"{EVENTS_URL}/{event_id}/book",
        json={"ticket_quantity": ticket_quantity},
        headers=headers,
    )


def book_ok(client, event_id: str, headers: dict[str, str], **kwargs) -> dict:
    response = book(client, event_id, headers, **kwargs)
    assert response.status_code == 201, response.text
    return response.json()


def fetch_available_seats(event_id: str) -> int:
    with get_engine().connect() as connection:
        return connection.execute(
            text("SELECT available_seats FROM events WHERE id = :event_id"),
            {"event_id": event_id},
        ).scalar_one()


def fetch_booking(booking_id: str):
    with get_engine().connect() as connection:
        return connection.execute(
            text(
                "SELECT user_id, event_id, ticket_quantity, total_price, status, "
                "cancelled_at FROM bookings WHERE id = :booking_id"
            ),
            {"booking_id": booking_id},
        ).one()


def booking_rows(event_id: str | None = None) -> list:
    statement = (
        "SELECT id, user_id, event_id, ticket_quantity, total_price, status, "
        "cancelled_at FROM bookings"
    )
    params: dict[str, object] = {}
    if event_id is not None:
        statement += " WHERE event_id = :event_id"
        params["event_id"] = event_id
    statement += " ORDER BY created_at, id"
    with get_engine().connect() as connection:
        return list(connection.execute(text(statement), params).all())


def move_event_to_past(event_id: str) -> None:
    now = datetime.now(timezone.utc)
    with get_engine().begin() as connection:
        connection.execute(
            text(
                "UPDATE events SET starts_at = :starts_at, ends_at = :ends_at "
                "WHERE id = :event_id"
            ),
            {
                "starts_at": now - timedelta(hours=1),
                "ends_at": now + timedelta(hours=1),
                "event_id": event_id,
            },
        )


@contextmanager
def slow_event_updates(delay_seconds: float = 0.05):
    """Widen the read-to-write window so a lock-free booking oversells.

    This is a real PostgreSQL trigger, not a mock. With row-level locking the
    first transaction holds the event row and the others wait; without it every
    concurrent request can pass the availability check from the same snapshot.
    """
    engine = get_engine()
    with engine.begin() as connection:
        connection.execute(
            text(
                f"""
                CREATE OR REPLACE FUNCTION test_slow_event_update()
                RETURNS trigger
                LANGUAGE plpgsql AS $$
                BEGIN
                    PERFORM pg_sleep({delay_seconds});
                    RETURN NEW;
                END;
                $$;
                """
            )
        )
        connection.execute(
            text(
                "CREATE TRIGGER test_slow_event_update_trigger "
                "BEFORE UPDATE ON events FOR EACH ROW "
                "EXECUTE FUNCTION test_slow_event_update()"
            )
        )
    try:
        yield
    finally:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "DROP TRIGGER IF EXISTS test_slow_event_update_trigger "
                    "ON events"
                )
            )
            connection.execute(
                text("DROP FUNCTION IF EXISTS test_slow_event_update()")
            )


@pytest.fixture
def admin(client) -> dict[str, str]:
    return admin_headers(client)


@pytest.fixture
def user(client) -> tuple[str, dict[str, str]]:
    return create_user(client)


def test_authenticated_user_can_book_an_event(client, admin, user) -> None:
    user_id, headers = user
    event = create_event(client, admin, total_seats=10, price="125.50")

    response = book(client, event["id"], headers, ticket_quantity=3)

    assert response.status_code == 201, response.text
    body = response.json()
    assert uuid.UUID(body["id"])
    assert body["user_id"] == user_id
    assert body["event_id"] == event["id"]
    assert body["ticket_quantity"] == 3
    assert Decimal(str(body["total_price"])) == Decimal("376.50")
    assert body["status"] == "CONFIRMED"
    assert body["cancelled_at"] is None
    assert datetime.fromisoformat(body["created_at"]).tzinfo is not None

    assert fetch_available_seats(event["id"]) == 7


def test_unauthenticated_user_cannot_book_list_or_cancel(
    client, admin, user
) -> None:
    _, headers = user
    event = create_event(client, admin)
    booking = book_ok(client, event["id"], headers)

    book_response = book(client, event["id"], {})
    list_response = client.get(f"{BOOKINGS_URL}/me")
    cancel_response = client.post(f"{BOOKINGS_URL}/{booking['id']}/cancel")

    assert book_response.status_code == 401
    assert list_response.status_code == 401
    assert cancel_response.status_code == 401
    assert book_response.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize("ticket_quantity", [0, -1, -100, 1.5, None])
def test_booking_rejects_invalid_ticket_quantities(
    client, admin, user, ticket_quantity
) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=10)

    response = book(client, event["id"], headers, ticket_quantity=ticket_quantity)

    assert response.status_code == 422
    assert fetch_available_seats(event["id"]) == 10
    assert booking_rows(event["id"]) == []


def test_booking_rejects_missing_ticket_quantity(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=10)

    response = client.post(f"{EVENTS_URL}/{event['id']}/book", json={}, headers=headers)

    assert response.status_code == 422
    assert fetch_available_seats(event["id"]) == 10
    assert booking_rows(event["id"]) == []


def test_booking_more_seats_than_available_is_rejected(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=5)

    response = book(client, event["id"], headers, ticket_quantity=6)

    assert response.status_code == 409
    assert response.json()["detail"] == "Not enough seats available"
    assert fetch_available_seats(event["id"]) == 5
    assert booking_rows(event["id"]) == []


def test_booking_a_started_event_is_rejected(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=5)
    move_event_to_past(event["id"])

    response = book(client, event["id"], headers, ticket_quantity=1)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    assert fetch_available_seats(event["id"]) == 5
    assert booking_rows(event["id"]) == []


def test_booking_unknown_event_returns_404(client, user) -> None:
    _, headers = user

    response = book(client, str(uuid.uuid4()), headers)

    assert response.status_code == 404


def test_booking_stores_user_event_quantity_total_price_and_status(
    client, admin, user
) -> None:
    user_id, headers = user
    event = create_event(client, admin, total_seats=10, price="42.25")

    booking = book_ok(client, event["id"], headers, ticket_quantity=4)

    row = fetch_booking(booking["id"])
    assert str(row.user_id) == user_id
    assert str(row.event_id) == event["id"]
    assert row.ticket_quantity == 4
    assert Decimal(str(row.total_price)) == Decimal("169.00")
    assert row.status == "CONFIRMED"
    assert row.cancelled_at is None


def test_total_price_uses_event_price_at_booking_time(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=10, price="100.00")
    booking = book_ok(client, event["id"], headers, ticket_quantity=2)

    update = client.patch(
        f"{EVENTS_URL}/{event['id']}",
        json={"price": "250.00"},
        headers=admin,
    )
    assert update.status_code == 200, update.text

    row = fetch_booking(booking["id"])
    assert Decimal(str(row.total_price)) == Decimal("200.00")

    listed = client.get(f"{BOOKINGS_URL}/me", headers=headers)
    assert listed.status_code == 200, listed.text
    assert Decimal(str(listed.json()[0]["total_price"])) == Decimal("200.00")


def test_user_lists_only_their_own_bookings(client, admin) -> None:
    first_id, first_headers = create_user(client, "first")
    second_id, second_headers = create_user(client, "second")
    first_event = create_event(client, admin, total_seats=10)
    second_event = create_event(client, admin, total_seats=10)

    first_booking = book_ok(client, first_event["id"], first_headers)
    second_booking = book_ok(client, second_event["id"], second_headers)

    first_list = client.get(f"{BOOKINGS_URL}/me", headers=first_headers)
    second_list = client.get(f"{BOOKINGS_URL}/me", headers=second_headers)

    assert first_list.status_code == 200, first_list.text
    assert second_list.status_code == 200, second_list.text
    assert [item["id"] for item in first_list.json()] == [first_booking["id"]]
    assert [item["id"] for item in second_list.json()] == [second_booking["id"]]
    assert first_list.json()[0]["user_id"] == first_id
    assert second_list.json()[0]["user_id"] == second_id


def test_user_cannot_cancel_another_users_booking(client, admin) -> None:
    _, owner_headers = create_user(client, "owner")
    _, other_headers = create_user(client, "other")
    event = create_event(client, admin, total_seats=10)
    booking = book_ok(client, event["id"], owner_headers, ticket_quantity=2)

    response = client.post(
        f"{BOOKINGS_URL}/{booking['id']}/cancel",
        headers=other_headers,
    )

    assert response.status_code == 404
    row = fetch_booking(booking["id"])
    assert row.status == "CONFIRMED"
    assert row.cancelled_at is None
    assert fetch_available_seats(event["id"]) == 8


def test_cancellation_before_event_start_restores_seats(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=10)
    booking = book_ok(client, event["id"], headers, ticket_quantity=3)
    assert fetch_available_seats(event["id"]) == 7

    response = client.post(
        f"{BOOKINGS_URL}/{booking['id']}/cancel",
        headers=headers,
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "CANCELLED"
    assert body["cancelled_at"] is not None
    assert fetch_available_seats(event["id"]) == 10

    row = fetch_booking(booking["id"])
    assert row.status == "CANCELLED"
    assert row.cancelled_at is not None


def test_cancellation_after_event_start_is_rejected(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=10)
    booking = book_ok(client, event["id"], headers, ticket_quantity=2)
    move_event_to_past(event["id"])

    response = client.post(
        f"{BOOKINGS_URL}/{booking['id']}/cancel",
        headers=headers,
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    row = fetch_booking(booking["id"])
    assert row.status == "CONFIRMED"
    assert row.cancelled_at is None
    assert fetch_available_seats(event["id"]) == 8


def test_repeated_cancellation_does_not_restore_seats_twice(
    client, admin, user
) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=10)
    booking = book_ok(client, event["id"], headers, ticket_quantity=2)

    first = client.post(f"{BOOKINGS_URL}/{booking['id']}/cancel", headers=headers)
    second = client.post(f"{BOOKINGS_URL}/{booking['id']}/cancel", headers=headers)

    assert first.status_code == 200, first.text
    assert second.status_code == 409
    assert second.json()["detail"] == "Booking is already cancelled"
    assert fetch_available_seats(event["id"]) == 10


def test_cancelling_unknown_booking_returns_404(client, user) -> None:
    _, headers = user

    response = client.post(
        f"{BOOKINGS_URL}/{uuid.uuid4()}/cancel",
        headers=headers,
    )

    assert response.status_code == 404


def test_concurrent_bookings_cannot_oversell_inventory(client, admin) -> None:
    _, headers = create_user(client, "concurrent")
    event = create_event(client, admin, total_seats=5)
    attempts = 20

    async def run_attempts() -> list[int]:
        async def attempt() -> int:
            transport = httpx.ASGITransport(
                app=app,
                raise_app_exceptions=False,
            )
            async with httpx.AsyncClient(
                transport=transport,
                base_url="http://testserver",
                timeout=30.0,
            ) as async_client:
                response = await async_client.post(
                    f"{EVENTS_URL}/{event['id']}/book",
                    json={"ticket_quantity": 1},
                    headers=headers,
                )
                return response.status_code

        return await asyncio.gather(*(attempt() for _ in range(attempts)))

    with slow_event_updates():
        statuses = asyncio.run(run_attempts())

    assert statuses.count(201) == 5
    assert statuses.count(409) == attempts - 5
    assert fetch_available_seats(event["id"]) == 0

    rows = booking_rows(event["id"])
    assert len(rows) == 5
    assert all(row.status == "CONFIRMED" for row in rows)
    assert sum(row.ticket_quantity for row in rows) == 5


def test_concurrent_cancellation_restores_seats_exactly_once(client, admin, user) -> None:
    _, headers = user
    event = create_event(client, admin, total_seats=5)
    booking = book_ok(client, event["id"], headers, ticket_quantity=3)
    assert fetch_available_seats(event["id"]) == 2

    attempts = 10

    async def run_attempts() -> list[int]:
        async def attempt() -> int:
            transport = httpx.ASGITransport(
                app=app,
                raise_app_exceptions=False,
            )
            async with httpx.AsyncClient(
                transport=transport,
                base_url="http://testserver",
                timeout=30.0,
            ) as async_client:
                response = await async_client.post(
                    f"{BOOKINGS_URL}/{booking['id']}/cancel",
                    headers=headers,
                )
                return response.status_code

        return await asyncio.gather(*(attempt() for _ in range(attempts)))

    with slow_event_updates():
        statuses = asyncio.run(run_attempts())

    assert statuses.count(200) == 1
    assert statuses.count(409) == attempts - 1
    assert fetch_available_seats(event["id"]) == 5

    row = fetch_booking(booking["id"])
    assert row.status == "CANCELLED"
    assert row.cancelled_at is not None
