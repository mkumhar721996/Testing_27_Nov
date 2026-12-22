from fastapi import FastAPI

from app.config import settings
from app.routers import health, market, me

app = FastAPI(title=settings.app_name)
app.include_router(health.router)
app.include_router(me.router)
app.include_router(market.router)
