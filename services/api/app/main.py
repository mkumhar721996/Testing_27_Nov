from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings
from app.db import ensure_schema
from app.routers import expenses, health, me, organizations


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    overridden = (organizations.get_repository, expenses.get_expense_repository)
    if not any(dependency in app.dependency_overrides for dependency in overridden):
        ensure_schema()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.include_router(health.router)
app.include_router(me.router)
app.include_router(organizations.router)
app.include_router(expenses.router)
