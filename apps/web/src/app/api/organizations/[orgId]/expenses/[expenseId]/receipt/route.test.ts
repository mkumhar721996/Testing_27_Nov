import { beforeEach, describe, expect, it, vi } from "vitest";

const proxyToApi = vi.fn();
vi.mock("@/lib/api-proxy", () => ({ proxyToApi: (...args: unknown[]) => proxyToApi(...args) }));

import { DELETE, GET, POST } from "./route";

const params = { params: Promise.resolve({ orgId: "org-1", expenseId: "e-1" }) };
const base = "/organizations/org-1/expenses/e-1/receipt";

beforeEach(() => {
  proxyToApi.mockReset();
  proxyToApi.mockResolvedValue(new Response(null, { status: 200 }));
});

describe("/api/organizations/[orgId]/expenses/[expenseId]/receipt", () => {
  it("serves the receipt", async () => {
    await GET(new Request("http://web.test/x"), params);
    expect(proxyToApi).toHaveBeenCalledWith(base);
  });

  it("forwards the raw upload with its content type and file name", async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 0, 255]);
    const request = new Request("http://web.test/x?filename=a%20b.pdf", {
      method: "POST",
      body: bytes,
      headers: { "Content-Type": "application/pdf" },
    });
    await POST(request, params);
    const [path, init] = proxyToApi.mock.calls[0];
    expect(path).toBe(`${base}?filename=a%20b.pdf`);
    expect(init.method).toBe("POST");
    expect(init.contentType).toBe("application/pdf");
    expect(new Uint8Array(init.body)).toEqual(bytes);
  });

  it("removes the receipt", async () => {
    await DELETE(new Request("http://web.test/x", { method: "DELETE" }), params);
    expect(proxyToApi).toHaveBeenCalledWith(base, { method: "DELETE" });
  });
});
