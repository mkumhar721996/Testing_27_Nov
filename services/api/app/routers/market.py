from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException

from app.auth import CurrentUser, get_current_user
from app.market_data import (
    CoveredSecurities,
    MarketDataProvider,
    MarketDataUnavailable,
    MarketOverview,
    build_overview,
)

router = APIRouter()

UNAVAILABLE = HTTPException(status_code=503, detail="Market data unavailable")


def get_provider() -> MarketDataProvider:
    # No provider adapter exists yet: fail closed rather than show invented numbers.
    # A provider adapter will be chosen here from the `market_data_provider` setting.
    raise UNAVAILABLE


def get_covered_securities() -> CoveredSecurities:
    # The search universe is delivered by the search story; until then nothing is covered.
    raise UNAVAILABLE


@router.get("/market/overview")
def market_overview(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    provider: Annotated[MarketDataProvider, Depends(get_provider)],
    covered: Annotated[CoveredSecurities, Depends(get_covered_securities)],
) -> MarketOverview:
    try:
        return build_overview(provider, covered, now=datetime.now(UTC))
    except MarketDataUnavailable:
        raise UNAVAILABLE from None
