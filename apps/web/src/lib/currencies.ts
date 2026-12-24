// Mirrors services/api/app/organizations/currencies.py for the select options only;
// the API stays the authority on which currencies are supported.
export const SUPPORTED_CURRENCIES = ["EUR", "GBP", "USD", "CAD", "AUD", "CHF", "SEK"] as const;
