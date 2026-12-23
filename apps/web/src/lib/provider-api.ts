export type Service = { id: string; name: string; price: string; pending: boolean };
export type Postcode = { code: string; pending: boolean };
export type Profile = {
  id: string;
  name: string;
  services: Service[];
  postcodes: Postcode[];
  listed_in_search: boolean;
};

/** Messages to show next to the field that caused them; `form` is for anything else. */
export type FieldErrors = { name?: string; price?: string; code?: string; form?: string };

const FIELDS = ["name", "price", "code"] as const;
const GENERIC = "That didn't save. Check your connection and try again.";

async function errorsFrom(res: Response, fallback: "name" | "code"): Promise<FieldErrors> {
  const body = await res.json().catch(() => null);
  const detail = body?.detail;
  if (typeof detail === "string") return { [fallback]: detail };
  if (Array.isArray(detail)) {
    const errors: FieldErrors = {};
    for (const item of detail) {
      const field = FIELDS.find((f) => item?.loc?.includes(f));
      const message = String(item?.msg ?? "").replace(/^Value error, /, "");
      if (field && message) errors[field] = message;
    }
    if (Object.keys(errors).length > 0) return errors;
  }
  return { form: GENERIC };
}

async function send(
  url: string,
  method: string,
  fallback: "name" | "code",
  body?: unknown,
): Promise<FieldErrors> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return res.ok ? {} : await errorsFrom(res, fallback);
  } catch {
    return { form: GENERIC };
  }
}

export async function fetchProfile(): Promise<Profile> {
  const res = await fetch("/api/provider/profile", { cache: "no-store" });
  if (!res.ok) throw new Error(`Profile request failed with ${res.status}`);
  return res.json();
}

export function saveService(id: string | null, name: string, price: string) {
  const url = id ? `/api/provider/services/${encodeURIComponent(id)}` : "/api/provider/services";
  return send(url, id ? "PUT" : "POST", "name", { name, price });
}

export function removeService(id: string) {
  return send(`/api/provider/services/${encodeURIComponent(id)}`, "DELETE", "name");
}

export function addPostcode(code: string) {
  return send("/api/provider/postcodes", "POST", "code", { code });
}

export function removePostcode(code: string) {
  return send(`/api/provider/postcodes/${encodeURIComponent(code)}`, "DELETE", "code");
}
