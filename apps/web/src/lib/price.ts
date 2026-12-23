/** Strips surrounding space and a leading "$" so the API receives plain digits. */
export function cleanPrice(raw: string): string {
  return raw.trim().replace(/^\$/, "");
}

/** Client twin of the API's parse_price: returns an error message, or null when valid. */
export function validatePrice(raw: string): string | null {
  const price = cleanPrice(raw);
  if (!/^-?\d+(\.\d+)?$|^\.\d+$/.test(price)) {
    return "Enter the price in numbers only, like 90 or 89.50.";
  }
  if (Number(price) <= 0) return "The price must be more than $0.";
  if (/\.\d{3,}$/.test(price)) return "Use up to two decimal places, like 89.50.";
  return null;
}
