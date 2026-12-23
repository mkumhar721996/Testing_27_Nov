from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.config import settings
from app.market_data import MarketDataUnavailable
from app.routers import health, market, me

app = FastAPI(title=settings.app_name)
app.include_router(health.router)
app.include_router(me.router)
app.include_router(market.router)


@app.exception_handler(MarketDataUnavailable)
def market_data_unavailable(request: Request, exc: MarketDataUnavailable) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": "Market data unavailable"})
