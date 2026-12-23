from fastapi import FastAPI

from app.config import settings
from app.routers import catalog, health, me

app = FastAPI(title=settings.app_name)
app.include_router(catalog.router)
app.include_router(health.router)
app.include_router(me.router)
