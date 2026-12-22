from typing import Protocol

from app.market.models import HistoryPoint, HistoryRange, Quote


class QuoteProvider(Protocol):
    def get_quote(self, symbol: str) -> Quote:
        """Raise SymbolNotFound for an unknown ticker, ProviderError for any other failure."""
        ...

    def get_history(self, symbol: str, range: HistoryRange) -> list[HistoryPoint]: ...
