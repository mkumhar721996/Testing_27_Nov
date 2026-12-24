import { beforeEach, describe, expect, it, vi } from "vitest";

const proxyToApi = vi.fn();
vi.mock("@/lib/api-proxy", () => ({ proxyToApi: (...args: unknown[]) => proxyToApi(...args) }));

import { GET, PATCH } from "./route";

const params = { params: Promise.resolve({ orgId: "org-1", expenseId: "e-1" }) };

beforeEach(() => {
  proxyToApi.mockReset();
  proxyToApi.mockResolvedValue(new Response(null, { status: 200 }));
});

describe("/api/organizations/[orgId]/expenses/[expenseId]", () => {
  it("reads one expense", async () => {
    await GET(new Request("http://web.test/x"), params);
    expect(proxyToApi).toHaveBeenCalledWith("/organizations/org-1/expenses/e-1");
  });

  it("forwards the edit body as JSON", async () => {
    await PATCH(new Request("http://web.test/x", { method: "PATCH", body: '{"merchant":"B"}' }), params);
    expect(proxyToApi).toHaveBeenCalledWith("/organizations/org-1/expenses/e-1", {
      method: "PATCH",
      body: '{"merchant":"B"}',
      contentType: "application/json",
    });
  });
});
