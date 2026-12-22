from fastapi import FastAPI

from app.config import settings
from app.routers import customers, health, me, payments, policies

app = FastAPI(title=settings.app_name)
app.include_router(health.router)
app.include_router(me.router)
app.include_router(policies.router)
app.include_router(payments.router)
app.include_router(customers.router)
