from app.market.provider import QuoteProvider
from app.market.providers.alpha_vantage import AlphaVantageProvider


def build_provider(name: str, api_key: str) -> QuoteProvider:
    """The provider named in settings. Unknown or unset names get no key, so every call
    raises ProviderError and the page shows the unavailable state instead of failing."""
    return AlphaVantageProvider(api_key if name == "alpha_vantage" else "")
