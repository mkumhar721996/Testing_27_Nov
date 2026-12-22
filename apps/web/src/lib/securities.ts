export type Security = {
  ticker: string;
  name: string;
  securityType: "common_stock" | "etf";
  exchange: "NYSE" | "Nasdaq";
};

export type RawSecurity = {
  ticker: string;
  name: string;
  security_type: Security["securityType"];
  exchange: Security["exchange"];
};

export const SECURITY_TYPE_LABELS: Record<Security["securityType"], string> = {
  common_stock: "Common stock",
  etf: "ETF",
};

export function toSecurity(raw: RawSecurity): Security {
  return {
    ticker: raw.ticker,
    name: raw.name,
    securityType: raw.security_type,
    exchange: raw.exchange,
  };
}
