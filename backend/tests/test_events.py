import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import text

from app.db.session import get_engine

EVENTS_URL = "/api/events"
REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"
PASSWORD = "StrongPass123!"


def unique_email(prefix: str = "event-user") -> str:
    return f"{prefix}-{uuid.uuid4().hex}@example.com"


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register(client, email: str) -> dict:
    response = client.post(
        REGISTER_URL,
        json={"name": "Event Tester", "email": email, "password": PASSWORD},
    )
    assert response.status_code == 201, response.text
    return response.json()


def login(client, email: str) -> str:
    response = client.post(LOGIN_URL, json={"email": email, "password": PASSWORD})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def promote_to_admin(email: str) -> None:
    with get_engine().begin() as connection:
        result = connection.execute(
            text("UPDATE users SET role = 'ADMIN' WHERE email = :email"),
            {"email": email},
        )
        assert result.rowcount == 1


def user_headers(client) -> dict[str, str]:
    email = unique_email("attendee")
    register(client, email)
    return auth_header(login(client, email))


def admin_headers(client) -> dict[str, str]:
    email = unique_email("event-admin")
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


def create_event(client, headers: dict[str, str], **overrides):
    return client.post(EVENTS_URL, json=event_payload(**overrides), headers=headers)


def create_ok(client, headers: dict[str, str], **overrides) -> dict:
    response = create_event(client, headers, **overrides)
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def admin(client) -> dict[str, str]:
    return admin_headers(client)


@pytest.fixture
def regular_user(client) -> dict[str, str]:
    return user_headers(client)


def test_admin_can_create_event_and_read_it_publicly(client, admin) -> None:
    response = create_event(
        client,
        admin,
        code="evt-001",
        name="  Python Summit  ",
        venue="  Grand Hall  ",
        category="  Technology  ",
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["code"] == "EVT-001"
    assert body["name"] == "Python Summit"
    assert body["venue"] == "Grand Hall"
    assert body["category"] == "Technology"
    assert Decimal(str(body["price"])) == Decimal("100.00")
    assert body["total_seats"] == 100
    assert body["available_seats"] == 100
    assert uuid.UUID(body["id"])
    assert datetime.fromisoformat(body["created_at"]).tzinfo is not None

    with get_engine().connect() as connection:
        row = connection.execute(
            text(
                "SELECT code, total_seats, available_seats "
                "FROM events WHERE id = :event_id"
            ),
            {"event_id": body["id"]},
        ).one()
    assert row.code == "EVT-001"
    assert row.total_seats == 100
    assert row.available_seats == 100

    detail = client.get(f"{EVENTS_URL}/{body['id']}")
    assert detail.status_code == 200, detail.text
    assert detail.json()["code"] == "EVT-001"


def test_duplicate_event_code_is_rejected_case_insensitively(client, admin) -> None:
    first = create_event(client, admin, code="unique-001")
    assert first.status_code == 201, first.text

    duplicate = create_event(client, admin, code="UNIQUE-001")

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Event code already exists"


@pytest.mark.parametrize("price", ["-0.01", "-100", "10.999"])
def test_create_event_rejects_invalid_prices(client, admin, price) -> None:
    response = create_event(client, admin, price=price)

    assert response.status_code == 422


@pytest.mark.parametrize("total_seats", [0, -1, -100])
def test_create_event_rejects_invalid_seat_counts(client, admin, total_seats) -> None:
    response = create_event(client, admin, total_seats=total_seats)

    assert response.status_code == 422


@pytest.mark.parametrize("date_case", ["equal", "reversed", "past", "naive"])
def test_create_event_rejects_invalid_dates(client, admin, date_case) -> None:
    now = datetime.now(timezone.utc)
    starts_at = now + timedelta(days=7)
    ends_at = now + timedelta(days=8)

    if date_case == "equal":
        ends_at = starts_at
    elif date_case == "reversed":
        ends_at = starts_at - timedelta(days=1)
    elif date_case == "past":
        starts_at = now - timedelta(days=1)
        ends_at = now + timedelta(days=1)
    elif date_case == "naive":
        starts_at = (now + timedelta(days=1)).replace(tzinfo=None)
        ends_at = (now + timedelta(days=2)).replace(tzinfo=None)

    response = create_event(
        client,
        admin,
        starts_at=starts_at.isoformat(),
        ends_at=ends_at.isoformat(),
    )

    assert response.status_code == 422


def test_admin_can_update_event(client, admin) -> None:
    event = create_ok(client, admin, code="update-001", total_seats=40)

    response = client.patch(
        f"{EVENTS_URL}/{event['id']}",
        json={
            "name": "Updated Summit",
            "venue": "New Venue",
            "price": "75.50",
        },
        headers=admin,
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["name"] == "Updated Summit"
    assert body["venue"] == "New Venue"
    assert Decimal(str(body["price"])) == Decimal("75.50")
    assert body["code"] == "UPDATE-001"
    assert body["total_seats"] == 40
    assert body["available_seats"] == 40


def test_admin_update_rejects_invalid_resulting_dates(client, admin) -> None:
    starts_at = datetime.now(timezone.utc) + timedelta(days=10)
    event = create_ok(
        client,
        admin,
        starts_at=starts_at.isoformat(),
        ends_at=(starts_at + timedelta(days=1)).isoformat(),
    )

    response = client.patch(
        f"{EVENTS_URL}/{event['id']}",
        json={"ends_at": (starts_at - timedelta(hours=1)).isoformat()},
        headers=admin,
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "payload",
    [
        {"name": None},
        {"venue": None},
        {"category": None},
        {"starts_at": None},
        {"ends_at": None},
        {"price": None},
    ],
)
def test_admin_update_rejects_null_required_fields(client, admin, payload) -> None:
    event = create_ok(client, admin)

    response = client.patch(
        f"{EVENTS_URL}/{event['id']}",
        json=payload,
        headers=admin,
    )

    assert response.status_code == 422


def test_admin_can_delete_event(client, admin) -> None:
    event = create_ok(client, admin)

    response = client.delete(f"{EVENTS_URL}/{event['id']}", headers=admin)

    assert response.status_code == 204
    assert response.content == b""
    assert client.get(f"{EVENTS_URL}/{event['id']}").status_code == 404
    assert client.get(EVENTS_URL).json() == []


def test_admin_can_add_seats(client, admin) -> None:
    event = create_ok(client, admin, total_seats=100)

    response = client.post(
        f"{EVENTS_URL}/{event['id']}/seats",
        json={"seats": 25},
        headers=admin,
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["total_seats"] == 125
    assert body["available_seats"] == 125

    with get_engine().connect() as connection:
        row = connection.execute(
            text("SELECT total_seats, available_seats FROM events WHERE id = :event_id"),
            {"event_id": event["id"]},
        ).one()
    assert row.total_seats == 125
    assert row.available_seats == 125


@pytest.mark.parametrize("seats", [0, -1, -50])
def test_add_seats_rejects_invalid_counts(client, admin, seats) -> None:
    event = create_ok(client, admin)

    response = client.post(
        f"{EVENTS_URL}/{event['id']}/seats",
        json={"seats": seats},
        headers=admin,
    )

    assert response.status_code == 422


def test_regular_user_cannot_create_event(client, regular_user) -> None:
    response = create_event(client, regular_user)

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin privileges required"


def test_regular_user_cannot_update_delete_or_add_seats(client, admin, regular_user) -> None:
    event = create_ok(client, admin)
    event_url = f"{EVENTS_URL}/{event['id']}"

    update = client.patch(event_url, json={"name": "Hacked"}, headers=regular_user)
    delete = client.delete(event_url, headers=regular_user)
    add_seats = client.post(
        f"{event_url}/seats",
        json={"seats": 10},
        headers=regular_user,
    )

    assert update.status_code == 403
    assert delete.status_code == 403
    assert add_seats.status_code == 403
    assert client.get(event_url).json()["name"] == "Python Summit"


def test_unauthenticated_user_cannot_create_event(client) -> None:
    response = create_event(client, {})

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_unauthenticated_user_cannot_update_delete_or_add_seats(client, admin) -> None:
    event = create_ok(client, admin)
    event_url = f"{EVENTS_URL}/{event['id']}"

    update = client.patch(event_url, json={"name": "Hacked"})
    delete = client.delete(event_url)
    add_seats = client.post(f"{event_url}/seats", json={"seats": 10})

    assert update.status_code == 401
    assert delete.status_code == 401
    assert add_seats.status_code == 401


def test_listing_upcoming_events_excludes_past_events_and_is_public(client, admin) -> None:
    upcoming = create_ok(client, admin, name="Upcoming Event")
    past = create_ok(client, admin, name="Past Event")

    with get_engine().begin() as connection:
        connection.execute(
            text(
                "UPDATE events SET starts_at = :starts_at, ends_at = :ends_at "
                "WHERE id = :event_id"
            ),
            {
                "starts_at": datetime.now(timezone.utc) - timedelta(days=2),
                "ends_at": datetime.now(timezone.utc) - timedelta(days=1),
                "event_id": past["id"],
            },
        )

    response = client.get(EVENTS_URL)

    assert response.status_code == 200, response.text
    assert [item["code"] for item in response.json()] == [upcoming["code"]]


def test_search_events_by_name_venue_and_category(client, admin) -> None:
    python_event = create_ok(
        client,
        admin,
        name="Python Summit",
        venue="Grand Hall",
        category="Technology",
    )
    jazz_event = create_ok(
        client,
        admin,
        name="Jazz Night",
        venue="Blue Note",
        category="Music",
    )

    by_name = client.get(EVENTS_URL, params={"name": "python"})
    by_venue = client.get(EVENTS_URL, params={"venue": "GRAND"})
    by_category = client.get(EVENTS_URL, params={"category": "music"})

    assert by_name.status_code == by_venue.status_code == by_category.status_code == 200
    assert [item["code"] for item in by_name.json()] == [python_event["code"]]
    assert [item["code"] for item in by_venue.json()] == [python_event["code"]]
    assert [item["code"] for item in by_category.json()] == [jazz_event["code"]]


def test_search_events_by_start_date_range(client, admin) -> None:
    now = datetime.now(timezone.utc)
    early = create_ok(
        client,
        admin,
        starts_at=(now + timedelta(days=5)).isoformat(),
        ends_at=(now + timedelta(days=6)).isoformat(),
    )
    middle = create_ok(
        client,
        admin,
        starts_at=(now + timedelta(days=15)).isoformat(),
        ends_at=(now + timedelta(days=16)).isoformat(),
    )
    late = create_ok(
        client,
        admin,
        starts_at=(now + timedelta(days=30)).isoformat(),
        ends_at=(now + timedelta(days=31)).isoformat(),
    )

    response = client.get(
        EVENTS_URL,
        params={
            "start_from": (now + timedelta(days=10)).isoformat(),
            "start_to": (now + timedelta(days=20)).isoformat(),
        },
    )

    assert response.status_code == 200, response.text
    assert [item["code"] for item in response.json()] == [middle["code"]]
    assert early["code"] not in [item["code"] for item in response.json()]
    assert late["code"] not in [item["code"] for item in response.json()]


def test_search_events_by_price_range(client, admin) -> None:
    cheap = create_ok(client, admin, name="Cheap", price="25.00")
    middle = create_ok(client, admin, name="Middle", price="100.00")
    expensive = create_ok(client, admin, name="Expensive", price="250.00")

    response = client.get(
        EVENTS_URL,
        params={"min_price": "50.00", "max_price": "150.00"},
    )

    assert response.status_code == 200, response.text
    assert [item["code"] for item in response.json()] == [middle["code"]]
    assert cheap["code"] not in [item["code"] for item in response.json()]
    assert expensive["code"] not in [item["code"] for item in response.json()]


@pytest.mark.parametrize(
    "params",
    [
        {"start_from": future_iso(20), "start_to": future_iso(10)},
        {"min_price": "150.00", "max_price": "50.00"},
    ],
)
def test_search_rejects_invalid_ranges(client, params) -> None:
    response = client.get(EVENTS_URL, params=params)

    assert response.status_code == 422
