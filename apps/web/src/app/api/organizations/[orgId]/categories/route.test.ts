import { beforeEach, describe, expect, it, vi } from "vitest";

const proxyToApi = vi.fn();
vi.mock("@/lib/api-proxy", () => ({ proxyToApi: (...args: unknown[]) => proxyToApi(...args) }));

import { GET } from "./route";

beforeEach(() => {
  proxyToApi.mockReset();
  proxyToApi.mockResolvedValue(new Response(null, { status: 200 }));
});

describe("/api/organizations/[orgId]/categories", () => {
  it("lists the organization's categories through the API", async () => {
    await GET(new Request("http://web.test/x"), { params: Promise.resolve({ orgId: "org-1" }) });
    expect(proxyToApi).toHaveBeenCalledWith("/organizations/org-1/categories");
  });
});
