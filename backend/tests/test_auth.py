import uuid
from datetime import datetime, timedelta, timezone

import pytest

REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"
ME_URL = "/api/auth/me"
ADMIN_PING_URL = "/api/admin/ping"
PASSWORD = "StrongPass123!"


def unique_email(prefix: str = "user") -> str:
    return f"{prefix}-{uuid.uuid4().hex}@example.com"


def register(client, *, email: str | None = None, name: str = "Test User", password: str = PASSWORD):
    return client.post(
        REGISTER_URL,
        json={"name": name, "email": email or unique_email(), "password": password},
    )


def login(client, email: str, password: str = PASSWORD):
    return client.post(LOGIN_URL, json={"email": email, "password": password})


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def register_and_login(client, *, email: str | None = None) -> tuple[dict, str]:
    email = email or unique_email()
    response = register(client, email=email)
    assert response.status_code == 201, response.text
    login_response = login(client, email)
    assert login_response.status_code == 200, login_response.text
    return response.json(), login_response.json()["access_token"]


def promote_to_admin(email: str) -> None:
    from sqlalchemy import text

    from app.db.session import get_engine

    with get_engine().begin() as connection:
        result = connection.execute(
            text("UPDATE users SET role = 'ADMIN' WHERE email = :email"),
            {"email": email},
        )
        assert result.rowcount == 1


def test_register_success_returns_user_without_password_hash(client) -> None:
    email = "  New.User@Example.COM "

    response = register(client, email=email, name="Ada Lovelace")

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["name"] == "Ada Lovelace"
    assert body["email"] == "new.user@example.com"
    assert body["role"] == "USER"
    assert uuid.UUID(body["id"])
    assert datetime.fromisoformat(body["created_at"]).tzinfo is not None
    assert "password" not in body
    assert "password_hash" not in body


def test_register_rejects_duplicate_email_case_insensitively(client) -> None:
    email = unique_email("duplicate")
    first = register(client, email=email)
    assert first.status_code == 201, first.text

    duplicate = register(client, email=f"  {email.upper()}  ")

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Email is already registered"


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "Test User", "email": "not-an-email", "password": PASSWORD},
        {"name": "Test User", "email": "valid@example.com", "password": "short"},
        {"name": "   ", "email": "valid@example.com", "password": PASSWORD},
        {"name": "Test User", "email": "valid@example.com"},
    ],
)
def test_register_rejects_invalid_input(client, payload) -> None:
    response = client.post(REGISTER_URL, json=payload)

    assert response.status_code == 422


def test_login_success_returns_usable_bearer_token(client) -> None:
    email = unique_email("login")
    registered = register(client, email=email)
    assert registered.status_code == 201, registered.text

    response = login(client, email.upper())

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]

    me = client.get(ME_URL, headers=auth_header(body["access_token"]))
    assert me.status_code == 200, me.text
    assert me.json()["email"] == email
    assert "password_hash" not in me.json()


def test_login_rejects_incorrect_password(client) -> None:
    email = unique_email("wrong-password")
    assert register(client, email=email).status_code == 201

    response = login(client, email, password="DefinitelyWrong123!")

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"
    assert "access_token" not in response.json()


def test_login_rejects_unknown_email_with_generic_error(client) -> None:
    response = login(client, unique_email("unknown"))

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


def test_protected_endpoint_without_token_returns_401(client) -> None:
    response = client.get(ME_URL)

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_protected_endpoint_with_valid_token_returns_current_user(client) -> None:
    user, token = register_and_login(client)

    response = client.get(ME_URL, headers=auth_header(token))

    assert response.status_code == 200, response.text
    assert response.json()["id"] == user["id"]
    assert response.json()["email"] == user["email"]


def test_protected_endpoint_with_invalid_token_returns_401(client) -> None:
    response = client.get(ME_URL, headers=auth_header("not-a-valid-jwt"))

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_protected_endpoint_with_expired_token_returns_401(client) -> None:
    import jwt

    from app.core.config import get_settings

    user, _ = register_and_login(client)
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expired_token = jwt.encode(
        {
            "sub": user["id"],
            "iat": now - timedelta(hours=2),
            "exp": now - timedelta(hours=1),
        },
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )

    response = client.get(ME_URL, headers=auth_header(expired_token))

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_admin_resource_rejects_regular_user(client) -> None:
    _, token = register_and_login(client)

    response = client.get(ADMIN_PING_URL, headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin privileges required"


def test_admin_resource_allows_admin_user(client) -> None:
    email = unique_email("admin")
    user, _ = register_and_login(client, email=email)
    assert user["role"] == "USER"
    promote_to_admin(email)
    admin_login = login(client, email)
    assert admin_login.status_code == 200, admin_login.text
    admin_token = admin_login.json()["access_token"]

    response = client.get(ADMIN_PING_URL, headers=auth_header(admin_token))

    assert response.status_code == 200, response.text
    assert response.json() == {"message": "pong"}


def test_admin_resource_requires_authentication(client) -> None:
    response = client.get(ADMIN_PING_URL)

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
