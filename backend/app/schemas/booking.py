from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.db.models.booking import BookingStatus


class BookEventRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ticket_quantity: int = Field(gt=0, le=1_000_000)


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    event_id: UUID
    ticket_quantity: int
    total_price: Decimal
    status: BookingStatus
    created_at: datetime
    cancelled_at: datetime | None
