from fastapi import APIRouter

from app.api.v1 import (
    admin,
    assistant,
    auth,
    citizen,
    documents,
    gis,
    health,
    notifications,
    officer,
    parcels,
    records,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(citizen.router, prefix="/citizen", tags=["citizen"])
api_router.include_router(records.router, prefix="/records", tags=["records"])
api_router.include_router(officer.router, prefix="/officer", tags=["officer"])
api_router.include_router(admin.router, prefix="/admin", tags=["admin"])
api_router.include_router(documents.router, prefix="/documents", tags=["documents"])
api_router.include_router(gis.router, prefix="/gis", tags=["gis"])
api_router.include_router(assistant.router, prefix="/ai", tags=["ai"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(parcels.router, prefix="/parcels", tags=["parcels"])
