from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import require_admin
from app.db.models.user import User

router = APIRouter(prefix="/admin", tags=["admin"])


class AdminPingResponse(BaseModel):
    message: Literal["pong"]


@router.get("/ping", response_model=AdminPingResponse)
def admin_ping(current_user: User = Depends(require_admin)) -> AdminPingResponse:
    return AdminPingResponse(message="pong")
