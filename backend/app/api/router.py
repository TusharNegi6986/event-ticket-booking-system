from fastapi import APIRouter

from app.api.routes import admin, auth, bookings, events, health

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router, prefix="/api")
api_router.include_router(admin.router, prefix="/api")
api_router.include_router(events.router, prefix="/api")
api_router.include_router(bookings.router, prefix="/api")
