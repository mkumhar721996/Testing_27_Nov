from fastapi import FastAPI

from app.config import settings
from app.routers import health, me, operations, provider

app = FastAPI(title=settings.app_name)
app.include_router(health.router)
app.include_router(me.router)
app.include_router(provider.router)
app.include_router(operations.router)
