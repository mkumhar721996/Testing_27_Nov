from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth import CurrentUser, get_current_user
from app.config import settings
from app.market_data import (
    CoveredSecurities,
    MarketDataProvider,
    MarketDataUnavailable,
    MarketOverview,
    build_overview,
)

router = APIRouter()


def get_provider() -> MarketDataProvider:
    # No adapter exists until a provider is chosen: fail closed rather than invent data.
    if not settings.market_data_provider:
        raise MarketDataUnavailable("No market data provider is configured")
    raise MarketDataUnavailable(f"Unknown market data provider {settings.market_data_provider!r}")


def get_covered_securities() -> CoveredSecurities:
    # The search universe is delivered with stock search; until it is wired, fail closed.
    raise MarketDataUnavailable("The search universe is not available")


@router.get("/market/overview")
def market_overview(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    provider: Annotated[MarketDataProvider, Depends(get_provider)],
    covered: Annotated[CoveredSecurities, Depends(get_covered_securities)],
) -> MarketOverview:
    return build_overview(provider, covered, now=datetime.now(UTC))
