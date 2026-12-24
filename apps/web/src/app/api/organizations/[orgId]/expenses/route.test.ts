import { beforeEach, describe, expect, it, vi } from "vitest";

const proxyToApi = vi.fn();
vi.mock("@/lib/api-proxy", () => ({ proxyToApi: (...args: unknown[]) => proxyToApi(...args) }));

import { GET, POST } from "./route";

const params = { params: Promise.resolve({ orgId: "org-1" }) };

beforeEach(() => {
  proxyToApi.mockReset();
  proxyToApi.mockResolvedValue(new Response(null, { status: 200 }));
});

describe("/api/organizations/[orgId]/expenses", () => {
  it("lists through the API for the organization in the URL", async () => {
    await GET(new Request("http://web.test/x"), params);
    expect(proxyToApi).toHaveBeenCalledWith("/organizations/org-1/expenses");
  });

  it("forwards the create body as JSON", async () => {
    const request = new Request("http://web.test/x", { method: "POST", body: '{"merchant":"A"}' });
    await POST(request, params);
    expect(proxyToApi).toHaveBeenCalledWith("/organizations/org-1/expenses", {
      method: "POST",
      body: '{"merchant":"A"}',
      contentType: "application/json",
    });
  });
});
