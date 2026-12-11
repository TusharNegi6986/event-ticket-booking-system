from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.models.event import Event
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.event import (
    AddSeatsRequest,
    EventCreate,
    EventResponse,
    EventUpdate,
)

router = APIRouter(prefix="/events", tags=["events"])


def get_event_or_404(
    db: Session,
    event_id: UUID,
    *,
    for_update: bool = False,
) -> Event:
    event = db.get(Event, event_id, with_for_update=for_update)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )
    return event


def validate_query_range(
    start_from: datetime | None,
    start_to: datetime | None,
    min_price: Decimal | None,
    max_price: Decimal | None,
) -> None:
    for name, value in (("start_from", start_from), ("start_to", start_to)):
        if value is not None and (value.tzinfo is None or value.utcoffset() is None):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"{name} must include a timezone",
            )

    if start_from is not None and start_to is not None and start_from > start_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="start_from must be before or equal to start_to",
        )

    if (
        min_price is not None
        and max_price is not None
        and min_price > max_price
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="min_price must be less than or equal to max_price",
        )


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    payload: EventCreate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Event:
    if db.scalar(select(Event.id).where(Event.code == payload.code)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists",
        )

    event = Event(
        **payload.model_dump(),
        available_seats=payload.total_seats,
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event code already exists",
        )

    db.refresh(event)
    return event


@router.get("", response_model=list[EventResponse])
def list_events(
    name: str | None = Query(default=None, max_length=200),
    venue: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=100),
    start_from: datetime | None = None,
    start_to: datetime | None = None,
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    db: Session = Depends(get_db),
) -> list[Event]:
    validate_query_range(start_from, start_to, min_price, max_price)

    statement = select(Event).where(
        Event.starts_at >= datetime.now(timezone.utc)
    )

    if name and (name_value := name.strip()):
        statement = statement.where(Event.name.ilike(f"%{name_value}%"))
    if venue and (venue_value := venue.strip()):
        statement = statement.where(Event.venue.ilike(f"%{venue_value}%"))
    if category and (category_value := category.strip()):
        statement = statement.where(
            func.lower(Event.category) == category_value.lower()
        )
    if start_from is not None:
        statement = statement.where(Event.starts_at >= start_from)
    if start_to is not None:
        statement = statement.where(Event.starts_at <= start_to)
    if min_price is not None:
        statement = statement.where(Event.price >= min_price)
    if max_price is not None:
        statement = statement.where(Event.price <= max_price)

    statement = statement.order_by(Event.starts_at.asc(), Event.code.asc())
    return list(db.scalars(statement).all())


@router.get("/{event_id}", response_model=EventResponse)
def read_event(event_id: UUID, db: Session = Depends(get_db)) -> Event:
    return get_event_or_404(db, event_id)


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: UUID,
    payload: EventUpdate,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Event:
    event = get_event_or_404(db, event_id, for_update=True)
    updates = payload.model_dump(exclude_unset=True)

    resulting_start = updates.get("starts_at", event.starts_at)
    resulting_end = updates.get("ends_at", event.ends_at)
    if resulting_end <= resulting_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="ends_at must be after starts_at",
        )

    for field, value in updates.items():
        setattr(event, field, value)

    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: UUID,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    event = get_event_or_404(db, event_id)
    db.delete(event)
    db.commit()


@router.post("/{event_id}/seats", response_model=EventResponse)
def add_seats(
    event_id: UUID,
    payload: AddSeatsRequest,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Event:
    event = get_event_or_404(db, event_id, for_update=True)
    event.total_seats += payload.seats
    event.available_seats += payload.seats
    db.commit()
    db.refresh(event)
    return event
