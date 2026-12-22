from datetime import UTC, datetime
from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.market.cache import RedisCache
from app.market.models import (
    HistoryRange,
    HistoryResponse,
    ProviderError,
    Quote,
    QuoteResponse,
    SymbolNotFound,
)
from app.market.providers.alpha_vantage import AlphaVantageProvider
from app.market.service import StockService

router = APIRouter(prefix="/stocks")

Symbol = Annotated[str, Path(pattern=r"^[A-Za-z.\-]{1,10}$")]


class _UnconfiguredProvider:
    """Used when no provider is selected: every call fails, so pages degrade to unavailable."""

    def get_quote(self, symbol: str) -> Quote:
        raise ProviderError("no market data provider is configured")

    def get_history(self, symbol: str, range: HistoryRange):
        raise ProviderError("no market data provider is configured")


@lru_cache
def get_stock_service() -> StockService:
    if settings.market_data_provider == "alpha_vantage":
        provider = AlphaVantageProvider(settings.market_data_api_key)
    else:
        provider = _UnconfiguredProvider()
    return StockService(
        provider,
        RedisCache.from_settings(),
        lambda: datetime.now(UTC),
        settings.market_data_stale_after_minutes,
    )


@router.get("/{symbol}/quote")
def get_quote(
    symbol: Symbol,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    service: Annotated[StockService, Depends(get_stock_service)],
) -> QuoteResponse:
    try:
        return service.get_quote(symbol)
    except SymbolNotFound:
        raise HTTPException(status_code=404, detail="Unknown symbol") from None


@router.get("/{symbol}/history")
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
