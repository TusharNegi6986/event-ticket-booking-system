from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.models.booking import Booking, BookingStatus
from app.db.models.event import Event
from app.db.models.user import User
from app.db.session import get_db
from app.schemas.booking import BookEventRequest, BookingResponse

router = APIRouter(tags=["bookings"])


@router.post(
    "/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event(
    event_id: UUID,
    payload: BookEventRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Booking:
    # Lock the event row for the whole transaction so concurrent bookings
    # serialize and cannot oversell the remaining inventory.
    event = db.get(Event, event_id, with_for_update=True)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )

    now = datetime.now(timezone.utc)
    if event.starts_at <= now:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has already started",
        )

    if event.available_seats < payload.ticket_quantity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Not enough seats available",
        )

    event.available_seats -= payload.ticket_quantity
    booking = Booking(
        user_id=current_user.id,
        event_id=event.id,
        ticket_quantity=payload.ticket_quantity,
        total_price=event.price * payload.ticket_quantity,
        status=BookingStatus.CONFIRMED,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return booking


@router.get("/bookings/me", response_model=list[BookingResponse])
def list_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Booking]:
    statement = (
        select(Booking)
        .where(Booking.user_id == current_user.id)
        .order_by(Booking.created_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(statement).all())


@router.post("/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Booking:
    # Lock the booking first, then the event it references. Owning user,
    # cancellation state and event start time are all re-checked under lock.
    booking = db.get(Booking, booking_id, with_for_update=True)
    if booking is None or booking.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    if booking.status == BookingStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Booking is already cancelled",
        )

    event = db.get(Event, booking.event_id, with_for_update=True)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        )

    now = datetime.now(timezone.utc)
    if event.starts_at <= now:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has already started",
        )

    booking.status = BookingStatus.CANCELLED
    booking.cancelled_at = now
    event.available_seats += booking.ticket_quantity
    db.commit()
    db.refresh(booking)
    return booking
