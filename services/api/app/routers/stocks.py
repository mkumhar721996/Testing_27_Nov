from datetime import UTC, datetime
from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.market.cache import RedisCache
from app.market.models import HistoryRange, HistoryResponse, QuoteResponse, SymbolNotFound
from app.market.providers import build_provider
from app.market.service import StockService

router = APIRouter()

Symbol = Annotated[str, Path(pattern=r"^[A-Za-z.\-]{1,10}$")]


@lru_cache
def get_stock_service() -> StockService:
    return StockService(
        build_provider(settings.market_data_provider, settings.market_data_api_key),
        RedisCache.from_settings(),
        lambda: datetime.now(UTC),
        stale_after_minutes=settings.market_data_stale_after_minutes,
    )


@router.get("/stocks/{symbol}/quote")
def get_quote(
    symbol: Symbol,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[StockService, Depends(get_stock_service)],
) -> QuoteResponse:
    try:
        return service.get_quote(symbol)
    except SymbolNotFound:
        raise HTTPException(status_code=404, detail="Unknown symbol") from None


@router.get("/stocks/{symbol}/history")
def get_history(
    symbol: Symbol,
    range: HistoryRange,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[StockService, Depends(get_stock_service)],
) -> HistoryResponse:
    try:
        return service.get_history(symbol, range)
    except SymbolNotFound:
        raise HTTPException(status_code=404, detail="Unknown symbol") from None
